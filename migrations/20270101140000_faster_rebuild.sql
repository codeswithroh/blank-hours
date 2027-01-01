alter function public.rebuild(integer, timestamptz, timestamptz, timestamptz[]) set enable_seqscan = off;
alter function public.rebuild(integer, timestamptz, timestamptz, timestamptz[]) set enable_hashjoin = off;
alter function public.rebuild(integer, timestamptz, timestamptz, timestamptz[]) set enable_mergejoin = off;
alter function public.rebuild(integer, timestamptz, timestamptz, timestamptz[]) set jit = off;
