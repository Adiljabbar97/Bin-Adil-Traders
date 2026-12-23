create table staff(user_id uuid primary key references auth.users on delete cascade, email text, role text not null check(role in('admin','staff')));
create table settings(id int primary key default 1 check(id=1), shop text, address text, phone text);
insert into settings values(1,'Bin Adil Traders','Ghalla Mandi Yazman','0302-3812712');
create table packages(id bigint generated always as identity primary key, name text not null, price numeric not null check(price>=0), days int not null check(days>0));
create table customers(mobile text primary key check(mobile ~ '^03[0-9]{9}$'), name text not null, business text, address text, referred_by text, expires_on date, created_at timestamptz default now());
create table entries(id bigint generated always as identity primary key, mobile text not null references customers, at timestamptz default now(), detail text, dr numeric not null default 0 check(dr>=0), cr numeric not null default 0 check(cr>=0), method text, days int not null default 0, prev_exp date, new_exp date, cancelled text);
create view balances with(security_invoker=true) as select mobile, sum(dr-cr) bal from entries where cancelled is null group by mobile;

create function my_role() returns text language sql stable security definer set search_path=public as $$select role from staff where user_id=auth.uid()$$;

alter table staff enable row level security; alter table settings enable row level security; alter table packages enable row level security; alter table customers enable row level security; alter table entries enable row level security;
create policy a on staff for select using(user_id=auth.uid() or my_role()='admin');
create policy a on settings for select using(my_role() is not null);
create policy b on settings for update using(my_role()='admin');
create policy a on packages for select using(my_role() is not null);
create policy b on packages for all using(my_role()='admin') with check(my_role()='admin');
create policy a on customers for select using(my_role() is not null);
create policy b on customers for update using(my_role() is not null);
create policy a on entries for select using(my_role() is not null);
revoke insert,update,delete on customers,entries from anon,authenticated;
grant update(name,business,address,referred_by) on customers to authenticated;

create function add_customer(m text,n text,b text,a text,r text,opening numeric) returns void language plpgsql security definer set search_path=public as $$
begin
 if my_role() is null then raise exception 'Not allowed'; end if;
 insert into customers(mobile,name,business,address,referred_by) values(m,n,b,a,r);
 if coalesce(opening,0)>0 then insert into entries(mobile,detail,dr) values(m,'Opening balance',opening); end if;
end$$;

create function add_entry(m text,price numeric,received numeric,d int,meth text,note text) returns void language plpgsql security definer set search_path=public as $$
declare old date; nw date; today date:=(now() at time zone 'Asia/Karachi')::date;
begin
 if my_role() is null then raise exception 'Not allowed'; end if;
 select expires_on into old from customers where mobile=m for update;
 if not found then raise exception 'Customer not found'; end if;
 if d>0 then nw:=case when old>=today then old else today end + d; update customers set expires_on=nw where mobile=m; end if;
 insert into entries(mobile,detail,dr,cr,method,days,prev_exp,new_exp) values(m,note,price,received,meth,d,old,nw);
end$$;

create function cancel_entry(eid bigint,reason text) returns void language plpgsql security definer set search_path=public as $$
declare e entries;
begin
 if my_role() is distinct from 'admin' then raise exception 'Only admin'; end if;
 select * into e from entries where id=eid and cancelled is null for update;
 if not found then raise exception 'Entry not found'; end if;
 if e.days>0 then
  update customers set expires_on=e.prev_exp where mobile=e.mobile and expires_on=e.new_exp;
  if not found then raise exception 'Cancel the newer package first'; end if;
 end if;
 update entries set cancelled=coalesce(nullif(reason,''),'cancelled') where id=eid;
end$$;

create function add_staff(mail text) returns void language plpgsql security definer set search_path=public as $$
begin
 if my_role() is distinct from 'admin' then raise exception 'Only admin'; end if;
 insert into staff select id,email,'staff' from auth.users where lower(email)=lower(mail) on conflict do nothing;
 if not found then raise exception 'User not found, or already added'; end if;
end$$;
create function remove_staff(uid uuid) returns void language sql security definer set search_path=public as $$delete from staff where user_id=uid and role='staff' and my_role()='admin'$$;
