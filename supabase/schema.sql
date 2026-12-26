-- 漁場資訊服務系統試辦版：雲端資料庫
-- 用法：Supabase 專案 > SQL Editor，整份貼上後按 Run。可重複執行，不會清除既有資料。
-- 資料表放在不對外開放的 fishery schema，外部只能呼叫下方 public.fis_ 開頭的函式。

create schema if not exists fishery;
revoke all on schema fishery from public, anon, authenticated;

create table if not exists fishery.staff(user_id uuid primary key references auth.users(id) on delete cascade, added timestamptz not null default now());
create table if not exists fishery.vessels(
  id uuid primary key default gen_random_uuid(),
  name text not null check(char_length(name) between 1 and 20),
  no text not null unique check(char_length(no) between 1 and 20),
  gear text not null check(char_length(gear) between 1 and 10),
  status text not null default 'new' check(status in('new','on','off')),
  code_hash bytea unique, code_exp timestamptz,
  created timestamptz not null default now());
create table if not exists fishery.devices(
  id uuid primary key default gen_random_uuid(),
  vessel_id uuid not null references fishery.vessels(id) on delete cascade,
  token_hash bytea not null unique, active boolean not null default true,
  bound timestamptz not null default now(), seen timestamptz not null default now());
create table if not exists fishery.positions(
  id uuid primary key, vessel_id uuid not null references fishery.vessels(id) on delete cascade,
  t timestamptz not null, lon double precision not null check(lon between -180 and 180), lat double precision not null check(lat between -90 and 90),
  spd real, hdg real, acc real, src text not null check(src in('gps','file')),
  created timestamptz not null default clock_timestamp());
create index if not exists positions_vt on fishery.positions(vessel_id,t desc);
create index if not exists positions_created on fishery.positions(created);
create table if not exists fishery.hauls(
  id uuid primary key, vessel_id uuid not null references fishery.vessels(id) on delete cascade,
  t timestamptz not null, lon double precision not null check(lon between -180 and 180), lat double precision not null check(lat between -90 and 90),
  gear text not null, hours real not null check(hours>0 and hours<=48), sst real, items jsonb not null,
  status text not null default 'wait' check(status in('wait','ok','back')),
  updated timestamptz not null default clock_timestamp());
create index if not exists hauls_updated on fishery.hauls(updated);
create index if not exists hauls_vt on fishery.hauls(vessel_id,t desc);
create table if not exists fishery.log(id bigint generated always as identity primary key, t timestamptz not null default now(), who text not null, what text not null);

-- 已核可的漁場適合度參數，每魚種一筆；漁船端只拿得到這裡的內容
create table if not exists fishery.rules(species text primary key check(char_length(species) between 1 and 10), rule jsonb not null, who text not null, t timestamptz not null default now());

-- 訊息與收件紀錄。發送當下已綁定的漁船各有一筆收件紀錄
create table if not exists fishery.messages(id uuid primary key, vessel_id uuid references fishery.vessels(id) on delete cascade, pri text not null check(pri in('一般','緊急')), body text not null check(char_length(body) between 1 and 1000), who text not null, t timestamptz not null default clock_timestamp());
create table if not exists fishery.receipts(message_id uuid not null references fishery.messages(id) on delete cascade, vessel_id uuid not null references fishery.vessels(id) on delete cascade, got timestamptz, read timestamptz, primary key(message_id,vessel_id));
create index if not exists receipts_v on fishery.receipts(vessel_id);
create index if not exists messages_t on fishery.messages(t desc);

alter table fishery.messages enable row level security;
alter table fishery.receipts enable row level security;
alter table fishery.rules enable row level security;
alter table fishery.staff enable row level security;
alter table fishery.vessels enable row level security;
alter table fishery.devices enable row level security;
alter table fishery.positions enable row level security;
alter table fishery.hauls enable row level security;
alter table fishery.log enable row level security;

create or replace function fishery.ms(t timestamptz) returns bigint language sql immutable set search_path='' as $$ select (extract(epoch from t)*1000)::bigint $$;
create or replace function fishery.need_staff() returns text language plpgsql stable security definer set search_path='' as $$
begin
  if auth.uid() is null or not exists(select 1 from fishery.staff where user_id=auth.uid()) then raise exception 'NOT_STAFF'; end if;
  return coalesce((select email from auth.users where id=auth.uid()),'管理者');
end $$;
-- 10 碼啟用碼，資料庫只存雜湊值，7 天有效
create or replace function fishery.issue(v uuid) returns text language plpgsql security definer set search_path='' as $$
declare a constant text:='ABCDEFGHJKMNPQRSTUVWXYZ23456789'; b bytea:=sha256(uuid_send(gen_random_uuid())||uuid_send(gen_random_uuid())); c text:='';
begin
  for i in 0..9 loop c:=c||substr(a,get_byte(b,i)%31+1,1); end loop;
  update fishery.vessels set code_hash=sha256(convert_to(c,'UTF8')),code_exp=now()+interval '7 days',status=case when status='off' then 'new' else status end where id=v;
  if not found then raise exception 'NO_VESSEL'; end if;
  return substr(c,1,5)||'-'||substr(c,6);
end $$;

-- ---- 漁船端 ----
create or replace function public.fis_enroll(p_code text) returns jsonb language plpgsql security definer set search_path='' as $$
declare v fishery.vessels; tok text; c text:=upper(regexp_replace(left(coalesce(p_code,''),40),'[^A-Za-z0-9]','','g'));
begin
  select * into v from fishery.vessels where code_hash=sha256(convert_to(c,'UTF8')) for update;
  if v.id is null then raise exception 'BAD_CODE'; end if;
  if v.code_exp<now() then raise exception 'EXPIRED'; end if;
  tok:=encode(sha256(uuid_send(gen_random_uuid())||uuid_send(gen_random_uuid())),'hex');
  update fishery.devices set active=false where vessel_id=v.id;
  insert into fishery.devices(vessel_id,token_hash) values(v.id,sha256(convert_to(tok,'UTF8')));
  update fishery.vessels set status='on',code_hash=null,code_exp=null where id=v.id;
  insert into fishery.log(who,what) values('漁船端',v.name||'完成平板綁定');
  return jsonb_build_object('token',tok,'id',v.id,'name',v.name,'no',v.no,'gear',v.gear);
end $$;

create or replace function fishery.device(p_token text) returns fishery.devices language plpgsql security definer set search_path='' as $$
declare d fishery.devices;
begin
  select x.* into d from fishery.devices x join fishery.vessels v on v.id=x.vessel_id where x.token_hash=sha256(convert_to(coalesce(p_token,''),'UTF8')) and x.active and v.status='on';
  if d.id is null then raise exception 'REVOKED'; end if;
  return d;
end $$;

-- 上傳船位與漁獲。相同編號重傳時不會重複入庫。
create or replace function public.fis_report(p_token text,p_positions jsonb default '[]',p_hauls jsonb default '[]') returns jsonb language plpgsql security definer set search_path='' as $$
declare d fishery.devices:=fishery.device(p_token); h jsonb; v fishery.vessels;
begin
  if jsonb_typeof(p_positions)<>'array' or jsonb_typeof(p_hauls)<>'array' or jsonb_array_length(p_positions)>200 or jsonb_array_length(p_hauls)>50 then raise exception 'TOO_MANY'; end if;
  insert into fishery.positions(id,vessel_id,t,lon,lat,spd,hdg,acc,src)
    select (x->>'id')::uuid,d.vessel_id,to_timestamp((x->>'t')::float8/1000),(x->>'lon')::float8,(x->>'lat')::float8,(x->>'spd')::real,(x->>'hdg')::real,(x->>'acc')::real,coalesce(x->>'src','gps')
    from jsonb_array_elements(p_positions) x
    where to_timestamp((x->>'t')::float8/1000) between now()-interval '60 days' and now()+interval '10 minutes'
    on conflict(id) do nothing;
  for h in select * from jsonb_array_elements(p_hauls) loop
    if jsonb_typeof(h->'it') is distinct from 'object' or (select count(*) from jsonb_object_keys(h->'it')) not between 1 and 20
      or exists(select 1 from jsonb_each(h->'it') e where char_length(e.key)>20 or jsonb_typeof(e.value)<>'number' or (e.value::text)::numeric not between 0 and 1000000) then raise exception 'BAD_HAUL'; end if;
    insert into fishery.hauls(id,vessel_id,t,lon,lat,gear,hours,sst,items) values((h->>'id')::uuid,d.vessel_id,least(to_timestamp((h->>'t')::float8/1000),now()),(h->>'lon')::float8,(h->>'lat')::float8,left(h->>'gear',10),(h->>'hours')::real,(h->>'sst')::real,h->'it') on conflict(id) do nothing;
  end loop;
  update fishery.devices set seen=now() where id=d.id;
  select * into v from fishery.vessels where id=d.vessel_id;
  return jsonb_build_object('now',fishery.ms(now()),'name',v.name,'no',v.no,'gear',v.gear,
    'hauls',coalesce((select jsonb_object_agg(id,status) from fishery.hauls where vessel_id=d.vessel_id and t>now()-interval '30 days'),'{}'),
    'rules',coalesce((select jsonb_object_agg(species,rule) from fishery.rules),'{}'),
    'msgv',coalesce((select fishery.ms(max(m.t)) from fishery.receipts r join fishery.messages m on m.id=r.message_id where r.vessel_id=d.vessel_id and m.t>now()-interval '30 days'),0));
end $$;

-- 收訊息：回傳近 30 天最新 50 則並記為送達；p_read 為已讀的訊息編號
create or replace function public.fis_inbox(p_token text,p_read jsonb default '[]') returns jsonb language plpgsql security definer set search_path='' as $$
declare d fishery.devices:=fishery.device(p_token);
begin
  if jsonb_typeof(p_read) is distinct from 'array' or jsonb_array_length(p_read)>200 then raise exception 'TOO_MANY'; end if;
  update fishery.receipts set read=now(),got=coalesce(got,now()) where vessel_id=d.vessel_id and read is null and message_id in(select x::uuid from jsonb_array_elements_text(p_read) x);
  update fishery.receipts r set got=now() from fishery.messages m where m.id=r.message_id and r.vessel_id=d.vessel_id and r.got is null and m.t>now()-interval '30 days';
  return coalesce((select jsonb_agg(jsonb_build_object('id',q.id,'t',fishery.ms(q.t),'pri',q.pri,'text',q.body,'read',q.read is not null) order by q.t) from
    (select m.*,r.read from fishery.receipts r join fishery.messages m on m.id=r.message_id where r.vessel_id=d.vessel_id and m.t>now()-interval '30 days' order by m.t desc limit 50) q),'[]');
end $$;

create or replace function public.fis_release(p_token text) returns void language plpgsql security definer set search_path='' as $$
declare d fishery.devices:=fishery.device(p_token);
begin
  update fishery.devices set active=false where id=d.id;
  update fishery.vessels set status='new' where id=d.vessel_id;
  insert into fishery.log(who,what) select '漁船端',name||'解除平板綁定' from fishery.vessels where id=d.vessel_id;
end $$;

-- ---- 管理端（須登入，且帳號列在 fishery.staff）----
-- p_since 為上次回傳的 now；重疊 30 秒，由前端以編號去重
create or replace function public.fis_sync(p_since bigint default 0) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare s timestamptz:=to_timestamp(greatest(coalesce(p_since,0)-30000,0)/1000.0); q timestamptz:=clock_timestamp();
begin
  perform fishery.need_staff();
  return jsonb_build_object('now',fishery.ms(q),
   'rules',coalesce((select jsonb_object_agg(species,rule) from fishery.rules),'{}'),
   'msgv',(select count(*)||'-'||count(r.got)||'-'||count(r.read)||'-'||coalesce(fishery.ms(max(m.t)),0) from fishery.messages m left join fishery.receipts r on r.message_id=m.id where m.t>now()-interval '30 days'),
   'vessels',coalesce((select jsonb_agg(jsonb_build_object('id',v.id,'name',v.name,'no',v.no,'gear',v.gear,'st',v.status,'exp',case when v.code_hash is not null then fishery.ms(v.code_exp) end,
      'dev',upper(left(d.id::text,6)),'bt',fishery.ms(d.bound),'last',(select jsonb_build_object('t',fishery.ms(p.t),'lon',p.lon,'lat',p.lat,'spd',p.spd,'hdg',p.hdg,'src',p.src) from fishery.positions p where p.vessel_id=v.id order by p.t desc limit 1)) order by v.created desc)
      from fishery.vessels v left join lateral(select * from fishery.devices x where x.vessel_id=v.id order by x.bound desc limit 1) d on true),'[]'),
   'positions',coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'vid',p.vessel_id,'t',fishery.ms(p.t),'lon',p.lon,'lat',p.lat,'spd',p.spd,'hdg',p.hdg,'src',p.src)) from (select * from fishery.positions where created>s and t>now()-interval '25 hours' order by t desc limit 20000) p),'[]'),
   'hauls',coalesce((select jsonb_agg(jsonb_build_object('id',h.id,'vid',h.vessel_id,'t',fishery.ms(h.t),'lon',h.lon,'lat',h.lat,'gear',h.gear,'hours',h.hours,'sst',h.sst,'it',h.items,'st',h.status)) from (select * from fishery.hauls where updated>s order by t desc limit 5000) h),'[]'),
   'log',coalesce((select jsonb_agg(jsonb_build_object('t',fishery.ms(l.t),'who',l.who,'what',l.what)) from (select * from fishery.log order by id desc limit 60) l),'[]'));
end $$;

create or replace function public.fis_vessel_save(p_id uuid,p_name text,p_no text,p_gear text) returns text language plpgsql security definer set search_path='' as $$
declare w text:=fishery.need_staff(); v uuid; c text;
begin
  if p_id is null then
    insert into fishery.vessels(name,no,gear) values(trim(p_name),upper(trim(p_no)),p_gear) returning id into v;
    c:=fishery.issue(v); insert into fishery.log(who,what) values(w,'新增漁船'||trim(p_name)||'並產生啟用碼');
  else
    update fishery.vessels set name=trim(p_name),no=upper(trim(p_no)),gear=p_gear where id=p_id; if not found then raise exception 'NO_VESSEL'; end if;
    insert into fishery.log(who,what) values(w,'修改'||trim(p_name)||'漁船資料');
  end if;
  return c;
exception when unique_violation then raise exception 'DUPLICATE';
end $$;

create or replace function public.fis_vessel_code(p_id uuid) returns text language plpgsql security definer set search_path='' as $$
declare w text:=fishery.need_staff(); c text:=fishery.issue(p_id);
begin insert into fishery.log(who,what) select w,'產生'||name||'啟用碼' from fishery.vessels where id=p_id; return c; end $$;

create or replace function public.fis_vessel_off(p_id uuid) returns void language plpgsql security definer set search_path='' as $$
declare w text:=fishery.need_staff();
begin
  update fishery.vessels set status='off',code_hash=null,code_exp=null where id=p_id; if not found then raise exception 'NO_VESSEL'; end if;
  update fishery.devices set active=false where vessel_id=p_id;
  insert into fishery.log(who,what) select w,'停用'||name||'的平板' from fishery.vessels where id=p_id;
end $$;

-- 只能刪除從未綁定過的漁船，避免誤刪紀錄
create or replace function public.fis_vessel_del(p_id uuid) returns void language plpgsql security definer set search_path='' as $$
declare w text:=fishery.need_staff(); n text;
begin
  delete from fishery.vessels v where v.id=p_id and not exists(select 1 from fishery.devices d where d.vessel_id=v.id) returning name into n;
  if n is null then raise exception 'IN_USE'; end if;
  insert into fishery.log(who,what) values(w,'刪除漁船'||n);
end $$;

create or replace function public.fis_haul_review(p_id uuid,p_status text) returns void language plpgsql security definer set search_path='' as $$
declare w text:=fishery.need_staff();
begin
  if p_status not in('ok','back') then raise exception 'BAD_STATUS'; end if;
  update fishery.hauls set status=p_status,updated=clock_timestamp() where id=p_id; if not found then raise exception 'NO_HAUL'; end if;
  insert into fishery.log(who,what) select w,case p_status when 'ok' then '核可' else '退回' end||v.name||'漁獲回報' from fishery.hauls h join fishery.vessels v on v.id=h.vessel_id where h.id=p_id;
end $$;

-- 核可並發布適合度參數；p_rule 為 null 時停止發布
create or replace function public.fis_rule_save(p_species text,p_rule jsonb) returns void language plpgsql security definer set search_path='' as $$
declare w text:=fishery.need_staff(); k text; r jsonb:='{}';
begin
  if p_rule is null or p_rule='null'::jsonb then
    delete from fishery.rules where species=p_species; if not found then return; end if;
    insert into fishery.log(who,what) values(w,'停止發布'||p_species||'適合度圖'); return;
  end if;
  if p_species is null or p_species not in('鯖魚','白帶魚','烏魚','鰹魚','鎖管') then raise exception 'BAD_RULE'; end if;
  foreach k in array array['lo','hi','wf','km','cl','ch','wc'] loop
    if jsonb_typeof(p_rule->k) is distinct from 'number' or (p_rule->>k)::numeric not between 0 and 1000 then raise exception 'BAD_RULE'; end if;
    r:=r||jsonb_build_object(k,p_rule->k);
  end loop;
  if (r->>'lo')::numeric>(r->>'hi')::numeric or (r->>'cl')::numeric>(r->>'ch')::numeric or (r->>'cl')::numeric<=0 or (r->>'km')::numeric<=0 or (r->>'wf')::numeric>100 or (r->>'wc')::numeric>100 then raise exception 'BAD_RULE'; end if;
  insert into fishery.rules(species,rule,who) values(p_species,r,w) on conflict(species) do update set rule=excluded.rule,who=excluded.who,t=now();
  insert into fishery.log(who,what) values(w,'核可並發布'||p_species||'適合度圖');
end $$;

-- 發送訊息；p_vessel 為 null 時發給全部已綁定的漁船。同一編號重送不會重複發送
create or replace function public.fis_msg_send(p_id uuid,p_vessel uuid,p_pri text,p_text text) returns int language plpgsql security definer set search_path='' as $$
declare w text:=fishery.need_staff(); b text:=trim(coalesce(p_text,'')); n int;
begin
  if p_id is null or char_length(b) not between 1 and 1000 or p_pri is null or p_pri not in('一般','緊急') then raise exception 'BAD_MSG'; end if;
  insert into fishery.messages(id,vessel_id,pri,body,who) values(p_id,p_vessel,p_pri,b,w) on conflict(id) do nothing;
  if not found then return (select count(*)::int from fishery.receipts where message_id=p_id); end if;
  insert into fishery.receipts(message_id,vessel_id) select p_id,v.id from fishery.vessels v where v.status='on' and (p_vessel is null or v.id=p_vessel);
  get diagnostics n=row_count;
  if n=0 then raise exception 'NO_TARGET'; end if;
  insert into fishery.log(who,what) values(w,'發送'||case p_pri when '緊急' then '緊急' else '' end||'訊息給'||coalesce((select name from fishery.vessels where id=p_vessel),'全體漁船'));
  return n;
exception when foreign_key_violation then raise exception 'NO_TARGET';
end $$;

create or replace function public.fis_messages() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  perform fishery.need_staff();
  return coalesce((select jsonb_agg(jsonb_build_object('id',m.id,'to',coalesce(m.vessel_id::text,'all'),'name',(select name from fishery.vessels where id=m.vessel_id),'pri',m.pri,'text',m.body,'who',m.who,'t',fishery.ms(m.t),
      'r',coalesce((select jsonb_agg(jsonb_build_object('name',v.name,'got',fishery.ms(r.got),'read',fishery.ms(r.read)) order by v.name) from fishery.receipts r join fishery.vessels v on v.id=r.vessel_id where r.message_id=m.id),'[]')) order by m.t)
    from (select * from fishery.messages where t>now()-interval '30 days' order by t desc limit 100) m),'[]');
end $$;

-- ---- 權限：先全部收回，再個別開放 ----
revoke all on all tables in schema fishery from public,anon,authenticated;
revoke execute on all functions in schema fishery from public,anon,authenticated;
revoke execute on function public.fis_enroll(text),public.fis_report(text,jsonb,jsonb),public.fis_release(text),public.fis_sync(bigint),public.fis_vessel_save(uuid,text,text,text),public.fis_vessel_code(uuid),public.fis_vessel_off(uuid),public.fis_vessel_del(uuid),public.fis_haul_review(uuid,text),public.fis_rule_save(text,jsonb),public.fis_inbox(text,jsonb),public.fis_msg_send(uuid,uuid,text,text),public.fis_messages() from public,anon,authenticated;
grant execute on function public.fis_enroll(text),public.fis_report(text,jsonb,jsonb),public.fis_release(text),public.fis_inbox(text,jsonb) to anon,authenticated;
grant execute on function public.fis_sync(bigint),public.fis_vessel_save(uuid,text,text,text),public.fis_vessel_code(uuid),public.fis_vessel_off(uuid),public.fis_vessel_del(uuid),public.fis_haul_review(uuid,text),public.fis_rule_save(text,jsonb),public.fis_msg_send(uuid,uuid,text,text),public.fis_messages() to authenticated;
notify pgrst,'reload schema';
