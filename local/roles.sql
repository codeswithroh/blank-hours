create role anon nologin;
create role authenticated nologin;
create role authenticator login noinherit password 'local';
grant anon, authenticated to authenticator;
grant usage on schema public to anon, authenticated;
alter role anon set statement_timeout = '3s';
