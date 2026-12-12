-- Dashboard uchun yig'ma statistika (faqat admin natija oladi: RLS amal qiladi)
create function public.daily_views(p_days int)
returns table (day date, views bigint) language sql stable security invoker set search_path = '' as $$
  select d::date, count(e.id)
  from generate_series((now() at time zone 'Asia/Tashkent')::date - (least(greatest(p_days,1),366) - 1),
                       (now() at time zone 'Asia/Tashkent')::date, interval '1 day') d
  left join public.analytics_events e
    on e.event = 'page_view' and (e.created_at at time zone 'Asia/Tashkent')::date = d::date
  group by d order by d
$$;
create function public.top_paths(p_days int)
returns table (path text, views bigint) language sql stable security invoker set search_path = '' as $$
  select e.path, count(*) from public.analytics_events e
  where e.event = 'page_view' and e.created_at > now() - make_interval(days => p_days)
  group by e.path order by count(*) desc limit 6
$$;
revoke execute on function public.daily_views(int), public.top_paths(int) from public, anon;
grant execute on function public.daily_views(int), public.top_paths(int) to authenticated;
