-- 把已建立的登入帳號設為管理者。請把下面的電子郵件換成您的帳號，再執行。
insert into fishery.staff(user_id) select id from auth.users where email='請改成您的電子郵件' on conflict do nothing returning user_id;
