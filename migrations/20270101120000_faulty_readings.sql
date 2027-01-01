create function public.reason_for(p_verdict text, p_recorded real)
returns text language sql immutable parallel safe set search_path = ''
return case when p_verdict is not null and p_recorded is not null then 'stuck' else p_verdict end;

grant execute on function public.reason_for(text, real) to anon, authenticated;

create or replace function public.night(p_from timestamptz, p_to timestamptz)
returns jsonb language sql stable set search_path = ''
as $$
  with cells as (
    select s.id, g.hour, r.pm25, b.estimate, b.low, b.high, public.reason_for(b.verdict, r.pm25) as verdict,
      public.box_running(num_nonnulls(r.no, r.no2, r.so2, r.co, r.o3), s.gas_sensors) as running
    from public.stations s
    cross join generate_series(p_from, least(p_to, p_from + interval '72 hours'), interval '1 hour') g (hour)
    left join public.readings r on r.station_id = s.id and r.hour = g.hour
    left join public.rebuilt b on b.station_id = s.id and b.hour = g.hour
  )
  select jsonb_build_object(
    'from', p_from,
    'hours', (select count(distinct hour) from cells),
    'stations', (
      select jsonb_agg(station order by station ->> 'name') from (
        select jsonb_build_object(
          'id', s.id, 'name', s.name, 'city', s.city, 'agency', s.agency, 'lat', s.lat, 'lon', s.lon,
          'pm25', jsonb_agg(round(c.pm25::numeric, 1) order by c.hour),
          'estimate', jsonb_agg(round(c.estimate) order by c.hour),
          'low', jsonb_agg(round(c.low) order by c.hour),
          'high', jsonb_agg(round(c.high) order by c.hour),
          'running', jsonb_agg(c.running order by c.hour),
          'verdict', jsonb_agg(c.verdict order by c.hour)
        ) as station
        from public.stations s join cells c on c.id = s.id group by s.id
      ) packed
    )
  )
$$;

create or replace function public.blank_nights(p_limit integer default 12)
returns table (night date, off_scale integer, blank integer, stations integer)
language sql stable set search_path = ''
as $$
  select ((b.hour - interval '12 hours') at time zone 'Asia/Kolkata')::date as night,
    (count(*) filter (where b.verdict = 'off_scale'))::integer,
    count(*)::integer,
    (count(distinct b.station_id) filter (where b.verdict = 'off_scale'))::integer
  from (
    select r.station_id, r.hour, public.reason_for(r.verdict, m.pm25) as verdict
    from public.rebuilt r left join public.readings m using (station_id, hour)
  ) b
  group by 1
  having count(*) filter (where b.verdict = 'off_scale') > 0
  order by 2 desc, 1 desc
  limit least(p_limit, 60)
$$;
