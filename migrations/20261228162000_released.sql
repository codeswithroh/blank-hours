create function private.load_released()
returns void language sql set search_path = ''
as $$
  insert into public.released (station_id, hour, pm25, source) values
    (10486, '2026-11-09 02:00+05:30', 3744, 'https://www.businesstoday.in/india/story/delhis-diwali-air-hit-3744-as-125-pollution-readings-went-missing-from-cpcb-records-heres-what-the-data-shows-566582-2026-11-10'),
    (6358, '2026-11-09 03:00+05:30', 2908, 'https://www.businesstoday.in/india/story/delhis-diwali-air-hit-3744-as-125-pollution-readings-went-missing-from-cpcb-records-heres-what-the-data-shows-566582-2026-11-10'),
    (8365, '2026-11-09 03:00+05:30', 2808, 'https://www.businesstoday.in/india/story/delhis-diwali-air-hit-3744-as-125-pollution-readings-went-missing-from-cpcb-records-heres-what-the-data-shows-566582-2026-11-10'),
    (8915, '2026-11-09 01:00+05:30', 2721, 'https://www.businesstoday.in/india/story/delhis-diwali-air-hit-3744-as-125-pollution-readings-went-missing-from-cpcb-records-heres-what-the-data-shows-566582-2026-11-10'),
    (8917, '2026-11-09 02:00+05:30', 2589, 'https://dailypioneer.com/india/missing-diwali-night-pollution-data-updated-reveals-pm25-levels-40-times-above-limit'),
    (17, '2026-11-09 00:00+05:30', 2389, 'https://dailypioneer.com/india/missing-diwali-night-pollution-data-updated-reveals-pm25-levels-40-times-above-limit'),
    (6931, '2026-11-09 06:00+05:30', 1996, 'https://dailypioneer.com/india/missing-diwali-night-pollution-data-updated-reveals-pm25-levels-40-times-above-limit'),
    (235, '2026-11-09 02:00+05:30', 1670, 'https://dailypioneer.com/india/missing-diwali-night-pollution-data-updated-reveals-pm25-levels-40-times-above-limit')
  on conflict (station_id, hour) do update set pm25 = excluded.pm25, source = excluded.source
$$;
revoke execute on function private.load_released() from public;
