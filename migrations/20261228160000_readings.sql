create table public.stations (
  id integer primary key,
  name text not null,
  city text not null,
  agency text not null,
  gas_sensors integer not null default 5,
  lat double precision not null,
  lon double precision not null
);

create table public.readings (
  station_id integer not null references public.stations (id),
  hour timestamptz not null,
  pm25 real check (pm25 > 0 and pm25 <= 1000),
  pm10 real check (pm10 > 0 and pm10 <= 1000),
  no real,
  no2 real,
  so2 real,
  co real,
  o3 real,
  stuck boolean not null default false,
  primary key (station_id, hour)
);

create index readings_hour_idx on public.readings (hour);

create table public.rebuilt (
  station_id integer not null references public.stations (id),
  hour timestamptz not null,
  estimate real not null,
  low real not null,
  high real not null,
  neighbours integer not null,
  verdict text not null check (verdict in ('off_scale', 'dust_silent', 'station_dark', 'stuck')),
  primary key (station_id, hour)
);

create index rebuilt_hour_idx on public.rebuilt (hour);

create table public.released (
  station_id integer not null references public.stations (id),
  hour timestamptz not null,
  pm25 real not null,
  source text not null,
  primary key (station_id, hour)
);

create table public.scores (
  test text primary key,
  result jsonb not null,
  measured_at timestamptz not null default now()
);

alter table public.stations enable row level security;
alter table public.readings enable row level security;
alter table public.rebuilt enable row level security;
alter table public.released enable row level security;
alter table public.scores enable row level security;

create policy stations_read on public.stations for select to anon, authenticated using (true);
create policy readings_read on public.readings for select to anon, authenticated using (true);
create policy rebuilt_read on public.rebuilt for select to anon, authenticated using (true);
create policy released_read on public.released for select to anon, authenticated using (true);
create policy scores_read on public.scores for select to anon, authenticated using (true);

grant select on public.stations, public.readings, public.rebuilt, public.released, public.scores to anon, authenticated;
