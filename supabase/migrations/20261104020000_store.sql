-- Store: giá game + quyền sở hữu (entitlements).
-- Người chơi "Get" game miễn phí → có 1 dòng trong entitlements → game hiện trong Library.
-- Game trả phí: chỉ hiển thị giá; mua sẽ làm cùng phần thanh toán (Edge Function ghi entitlement).

-- ---------- Giá ----------
alter table public.games add column if not exists is_free boolean not null default true;
alter table public.games add column if not exists price_cents integer not null default 0 check (price_cents >= 0);
alter table public.games add column if not exists currency text not null default 'USD' check (currency ~ '^[A-Z]{3}$');
comment on column public.games.price_cents is 'Giá theo đơn vị nhỏ nhất của tiền tệ (USD: cent; VND: đồng). Bỏ qua khi is_free = true.';

-- ---------- Quyền sở hữu ----------
create table if not exists public.entitlements (
  user_id     uuid not null references auth.users (id) on delete cascade,
  game_id     text not null references public.games (id) on delete cascade,
  source      text not null default 'free' check (source in ('free', 'purchase', 'grant')),
  acquired_at timestamptz not null default now(),
  primary key (user_id, game_id)
);
create index if not exists entitlements_game_idx on public.entitlements (game_id);
alter table public.entitlements enable row level security;

-- Người chơi chỉ xem được game của chính mình; admin xem được tất cả.
drop policy if exists "Xem game mình sở hữu" on public.entitlements;
create policy "Xem game mình sở hữu" on public.entitlements for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

-- Admin tặng / thu hồi game (source = 'grant') — ví dụ cho tester, KOL.
drop policy if exists "Admin tặng game" on public.entitlements;
create policy "Admin tặng game" on public.entitlements for insert to authenticated
  with check ((select public.is_admin()));
drop policy if exists "Admin thu hồi game" on public.entitlements;
create policy "Admin thu hồi game" on public.entitlements for delete to authenticated
  using ((select public.is_admin()));

grant select, insert, delete on public.entitlements to authenticated;

-- Người chơi KHÔNG insert trực tiếp được (không có policy) → phải qua hàm này,
-- hàm chỉ cho nhận game đang phát hành và miễn phí.
create or replace function public.claim_free_game(p_game_id text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    raise exception 'not_signed_in' using errcode = '28000';
  end if;
  if not exists (
    select 1 from public.games g where g.id = p_game_id and g.published and g.is_free
  ) then
    raise exception 'not_free' using errcode = 'P0001';
  end if;
  insert into public.entitlements (user_id, game_id, source)
  values ((select auth.uid()), p_game_id, 'free')
  on conflict (user_id, game_id) do nothing;
end;
$$;
revoke all on function public.claim_free_game(text) from public, anon;
grant execute on function public.claim_free_game(text) to authenticated;
