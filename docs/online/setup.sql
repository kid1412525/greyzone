-- GREYZONE online ranking. Paste the whole file into Supabase → SQL Editor → Run. It can be run again at any time; entries are kept.
-- The tables cannot be read or written directly with the public key: only through the three functions below.

create table if not exists public.gz_player (
  id uuid primary key, secret text not null, name text not null, at timestamptz not null default now());
create table if not exists public.gz_score (
  id uuid not null references public.gz_player(id) on delete cascade, season int not null,
  score bigint not null, raids bigint not null, extracts bigint not null, kills bigint not null, boss bigint not null, best bigint not null,
  at timestamptz not null default now(), primary key (id, season));
create index if not exists gz_score_season on public.gz_score (season, score desc);

alter table public.gz_player enable row level security;
alter table public.gz_score enable row level security;
revoke all on public.gz_player, public.gz_score from anon, authenticated;

create or replace function public.gz_submit(p_id uuid, p_secret text, p_name text, p_season int, p_score bigint, p_raids bigint, p_extracts bigint, p_kills bigint, p_boss bigint, p_best bigint, p_net bigint)
returns void language plpgsql security definer set search_path = '' as $$
declare h text := encode(sha256(convert_to(p_secret, 'UTF8')), 'hex'); s text; last timestamptz;
  cur int := floor(extract(epoch from (now() - timestamptz '2026-01-05 00:00+09')) / 2419200)::int + 1;
begin
  if p_id is null or p_secret is null or length(p_secret) < 32 or length(p_secret) > 128 then raise exception 'gz:owner'; end if;
  if p_name is null or char_length(p_name) not between 2 and 12 or p_name <> btrim(p_name) or p_name ~ '[[:cntrl:]<>&"''`\\/]' then raise exception 'gz:name'; end if;
  if p_season is null or p_season not between cur - 1 and cur + 1 then raise exception 'gz:season'; end if;
  -- the score must be reachable with the numbers that come with it (src/seasons.js scoreBreakdown; 60000 = achievements and mastery)
  if least(p_score, p_raids, p_extracts, p_kills, p_boss, p_best, p_net) is null or least(p_score, p_raids, p_extracts, p_kills, p_boss, p_best, p_net) < 0
    or p_raids > 6000 or p_extracts > p_raids or p_kills > p_raids * 80 or p_boss > p_raids * 20 or p_best > 3000000000 or p_net > p_raids * 3000000000
    or p_score > p_net / 2000 + p_extracts * 120 + p_kills * 35 + p_boss * 400 + 3000 + 60000 then raise exception 'gz:range'; end if;
  insert into public.gz_player (id, secret, name) values (p_id, h, p_name) on conflict (id) do nothing;
  select secret into s from public.gz_player where id = p_id for update;
  if s <> h then raise exception 'gz:owner'; end if;
  select at into last from public.gz_score where id = p_id and season = p_season;
  if last > now() - interval '2 seconds' then raise exception 'gz:soon'; end if;
  update public.gz_player set name = p_name, at = now() where id = p_id;
  insert into public.gz_score (id, season, score, raids, extracts, kills, boss, best) values (p_id, p_season, p_score, p_raids, p_extracts, p_kills, p_boss, p_best)
  on conflict (id, season) do update set score = excluded.score, raids = excluded.raids, extracts = excluded.extracts, kills = excluded.kills, boss = excluded.boss, best = excluded.best, at = now();
end $$;

create or replace function public.gz_top(p_season int, p_kind text, p_id uuid default null)
returns table (rank bigint, name text, value bigint, you boolean) language sql stable security definer set search_path = '' as $$
  with v as (select s.id, p.name, s.at, case p_kind when 'best' then s.best when 'kills' then s.kills when 'boss' then s.boss when 'extracts' then s.extracts else s.score end as value
      from public.gz_score s join public.gz_player p on p.id = s.id where s.season = p_season),
    r as (select row_number() over (order by v.value desc, v.at, v.id) as rank, v.name, v.value, coalesce(v.id = p_id, false) as you from v)
  select r.rank, r.name, r.value, r.you from r where r.rank <= 100 or r.you order by r.rank;
$$;

create or replace function public.gz_leave(p_id uuid, p_secret text) returns void language sql security definer set search_path = '' as $$
  delete from public.gz_player where id = p_id and secret = encode(sha256(convert_to(p_secret, 'UTF8')), 'hex');
$$;

revoke all on function public.gz_submit(uuid, text, text, int, bigint, bigint, bigint, bigint, bigint, bigint, bigint), public.gz_top(int, text, uuid), public.gz_leave(uuid, text) from public;
grant execute on function public.gz_submit(uuid, text, text, int, bigint, bigint, bigint, bigint, bigint, bigint, bigint), public.gz_top(int, text, uuid), public.gz_leave(uuid, text) to anon, authenticated;
