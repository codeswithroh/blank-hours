create function public.night(p_from timestamptz, p_to timestamptz)
returns jsonb language sql stable set search_path = ''
as $$
  with cells as (
    select s.id, g.hour, r.pm25, r.stuck, b.estimate, b.low, b.high, b.verdict,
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

create function public.instruments(p_station integer, p_from timestamptz, p_to timestamptz)
returns table (hour timestamptz, pm25 real, no real, no2 real, so2 real, co real, o3 real)
language sql stable set search_path = ''
as $$
  select g.hour, r.pm25, r.no, r.no2, r.so2, r.co, r.o3
  from generate_series(p_from, least(p_to, p_from + interval '72 hours'), interval '1 hour') g (hour)
  left join public.readings r on r.station_id = p_station and r.hour = g.hour
  order by g.hour
$$;

create function public.blank_nights(p_limit integer default 12)
returns table (night date, off_scale integer, blank integer, stations integer)
language sql stable set search_path = ''
as $$
  select ((b.hour - interval '12 hours') at time zone 'Asia/Kolkata')::date as night,
    (count(*) filter (where b.verdict = 'off_scale'))::integer,
    count(*)::integer,
    (count(distinct b.station_id) filter (where b.verdict = 'off_scale'))::integer
  from public.rebuilt b
  group by 1
  having count(*) filter (where b.verdict = 'off_scale') > 0
  order by 2 desc, 1 desc
  limit least(p_limit, 60)
$$;

grant execute on function public.night(timestamptz, timestamptz) to anon, authenticated;
grant execute on function public.instruments(integer, timestamptz, timestamptz) to anon, authenticated;
grant execute on function public.blank_nights(integer) to anon, authenticated;
