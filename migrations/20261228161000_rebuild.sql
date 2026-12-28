create function public.distance_km(a_lat double precision, a_lon double precision, b_lat double precision, b_lon double precision)
returns double precision language sql immutable parallel safe set search_path = ''
return 6371 * 2 * asin(sqrt(
  sin(radians(b_lat - a_lat) / 2) ^ 2
  + cos(radians(a_lat)) * cos(radians(b_lat)) * sin(radians(b_lon - a_lon) / 2) ^ 2
));

create function public.rebuild(p_station integer, p_from timestamptz, p_to timestamptz, p_hidden timestamptz[] default '{}')
returns table (
  hour timestamptz,
  line real,
  estimate real,
  low real,
  high real,
  neighbours integer,
  gap_hours integer,
  others_reporting integer,
  stuck boolean,
  was_hidden boolean
)
language sql stable parallel safe set search_path = ''
as $$
  with known as (
    select r.hour, ln(r.pm25) as level
    from public.readings r
    where r.station_id = p_station
      and r.hour between p_from - interval '25 hours' and p_to + interval '25 hours'
      and r.pm25 > 1 and not r.stuck
      and r.hour <> all (p_hidden)
  ),
  target as (
    select t.hour, before.hour as start_hour, before.level as start_level, after.hour as end_hour, after.level as end_level,
      extract(epoch from t.hour - before.hour) / extract(epoch from after.hour - before.hour) as share
    from generate_series(p_from, p_to, interval '1 hour') t (hour)
    cross join lateral (select k.hour, k.level from known k where k.hour < t.hour order by k.hour desc limit 1) before
    cross join lateral (select k.hour, k.level from known k where k.hour > t.hour order by k.hour limit 1) after
    where not exists (select 1 from known k where k.hour = t.hour)
      and after.hour - before.hour <= interval '25 hours'
  ),
  nearby as (
    select o.id, exp(-public.distance_km(s.lat, s.lon, o.lat, o.lon) / 8) as weight
    from public.stations s join public.stations o on o.id <> s.id
    where s.id = p_station
  ),
  moved as (
    select t.hour,
      count(*)::integer as neighbours,
      sum(n.weight * m.shift) / sum(n.weight) as shift,
      coalesce(stddev_pop(m.shift), 0) as spread
    from target t
    cross join nearby n
    join public.readings at_hour on at_hour.station_id = n.id and at_hour.hour = t.hour and at_hour.pm25 > 1 and not at_hour.stuck
    join public.readings at_start on at_start.station_id = n.id and at_start.hour = t.start_hour and at_start.pm25 > 1 and not at_start.stuck
    join public.readings at_end on at_end.station_id = n.id and at_end.hour = t.end_hour and at_end.pm25 > 1 and not at_end.stuck
    cross join lateral (
      select ln(at_hour.pm25) - ln(at_start.pm25) * (1 - t.share) - ln(at_end.pm25) * t.share as shift
    ) m
    group by t.hour
    having count(*) >= 5
  ),
  sized as (
    select t.hour, m.neighbours,
      t.start_level * (1 - t.share) + t.end_level * t.share as line_level,
      1.073 * m.shift + 0.033 as correction,
      (extract(epoch from t.end_hour - t.start_hour) / 3600)::integer - 1 as gap_hours,
      m.shift, m.spread
    from target t join moved m using (hour)
  ),
  scaled as (
    select s.*, 0.07 + 0.02 * sqrt(s.gap_hours) + 0.25 * s.spread + 0.15 * abs(s.shift) as width from sized s
  )
  select s.hour,
    exp(s.line_level)::real,
    exp(s.line_level + s.correction)::real,
    exp(s.line_level + s.correction - 1.62 * s.width)::real,
    exp(s.line_level + s.correction + 2.27 * s.width)::real,
    s.neighbours,
    s.gap_hours,
    num_nonnulls(r.no, r.no2, r.so2, r.co, r.o3),
    coalesce(r.stuck, false),
    s.hour = any (p_hidden)
  from scaled s
  left join public.readings r on r.station_id = p_station and r.hour = s.hour
  order by s.hour
$$;

create function public.box_running(p_reporting integer, p_gas_sensors integer)
returns boolean language sql immutable parallel safe set search_path = ''
return coalesce(p_reporting, 0) >= greatest(2, ceil(p_gas_sensors * 0.6));

create function public.verdict_for(p_stuck boolean, p_running boolean, p_run_high real)
returns text language sql immutable parallel safe set search_path = ''
return case
  when p_stuck then 'stuck'
  when not p_running then 'station_dark'
  when p_run_high >= 1000 then 'off_scale'
  else 'dust_silent'
end;

create schema private;

create function private.mark_stuck()
returns void language sql set search_path = ''
as $$
  with runs as (
    select station_id, hour, pm25,
      hour - row_number() over (partition by station_id, pm25 order by hour) * interval '1 hour' as run
    from public.readings where pm25 is not null
  ),
  long_runs as (
    select station_id, pm25, run from runs group by station_id, pm25, run having count(*) >= 4
  )
  update public.readings r set stuck = true
  from runs join long_runs using (station_id, pm25, run)
  where r.station_id = runs.station_id and r.hour = runs.hour and not r.stuck
$$;

create function private.count_gas_sensors()
returns void language sql set search_path = ''
as $$
  update public.stations s set gas_sensors = usual.sensors
  from (
    select station_id, percentile_disc(0.5) within group (order by num_nonnulls(no, no2, so2, co, o3)) as sensors
    from public.readings where pm25 is not null group by station_id
  ) usual
  where usual.station_id = s.id
$$;

create function private.refresh_rebuilt(p_from timestamptz, p_to timestamptz)
returns integer language sql set search_path = ''
as $$
  with fresh as (
    select s.id as station_id, s.gas_sensors, b.*,
      max(b.high) over (partition by s.id, b.run) as run_high
    from public.stations s
    cross join lateral (
      select x.*, x.hour - row_number() over (order by x.hour) * interval '1 hour' as run
      from public.rebuild(s.id, p_from, p_to) x
    ) b
  ),
  cleared as (
    delete from public.rebuilt where hour between p_from and p_to
      and not exists (select 1 from fresh f where f.station_id = rebuilt.station_id and f.hour = rebuilt.hour)
  ),
  saved as (
    insert into public.rebuilt (station_id, hour, estimate, low, high, neighbours, verdict)
    select station_id, hour, estimate, low, high, neighbours, public.verdict_for(stuck, public.box_running(others_reporting, gas_sensors), run_high) from fresh
    on conflict (station_id, hour) do update
      set estimate = excluded.estimate, low = excluded.low, high = excluded.high,
          neighbours = excluded.neighbours, verdict = excluded.verdict
    returning 1
  )
  select count(*)::integer from saved
$$;

revoke execute on all functions in schema private from public;
grant execute on function public.distance_km(double precision, double precision, double precision, double precision) to anon, authenticated;
grant execute on function public.rebuild(integer, timestamptz, timestamptz, timestamptz[]) to anon, authenticated;
grant execute on function public.box_running(integer, integer) to anon, authenticated;
grant execute on function public.verdict_for(boolean, boolean, real) to anon, authenticated;
