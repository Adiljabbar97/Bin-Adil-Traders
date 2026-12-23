-- schema.sql ke BAAD aik dafa run karein
create table parties(id bigint generated always as identity (start with 1001) primary key, name text not null unique, phone text);
create table vouchers(id bigint generated always as identity primary key, date date not null default current_date, type text not null check(type in('CR','DV','JV','OLD')), party_id bigint not null references parties, detail text, dr numeric not null default 0 check(dr>=0), cr numeric not null default 0 check(cr>=0), cancelled boolean not null default false);
create table contracts(id bigint generated always as identity primary key, date date not null default current_date, item text not null, bags numeric not null check(bags>0), kg numeric, supplier_id bigint not null references parties, s_rate numeric not null check(s_rate>0), buyer_id bigint not null references parties, b_rate numeric not null check(b_rate>0), loading text, cancelled boolean not null default false);
do $$declare t text; begin foreach t in array array['parties','vouchers','contracts'] loop
 execute format('alter table %I enable row level security',t);
 execute format('create policy r on %I for select using(my_role() is not null)',t);
 execute format('create policy i on %I for insert with check(my_role() is not null)',t);
 execute format('revoke update,delete on %I from anon,authenticated',t);
end loop;
 foreach t in array array['vouchers','contracts'] loop
 execute format('grant update(cancelled) on %I to authenticated',t);
 execute format('create policy u on %I for update using(my_role()=''admin'')',t);
end loop; end$$;
