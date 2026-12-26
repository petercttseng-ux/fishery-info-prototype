-- 把已建立的登入帳號設為管理者。
-- 先在 Authentication > Users 建立帳號，再把下面的電子郵件換成該帳號後執行。
insert into fishery.staff(user_id)
select id from auth.users
where lower(email)=lower('請改成您的電子郵件')
on conflict do nothing;

-- 檢查結果：「是管理者」為 true 即設定成功
select u.email as "帳號",(s.user_id is not null) as "是管理者"
from auth.users u left join fishery.staff s on s.user_id=u.id;
