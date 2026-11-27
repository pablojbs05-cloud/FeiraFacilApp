-- Execute no SQL Editor do Supabase depois de confirmar que as tabelas existem.
-- Este script assume transactions.id e daily_goals já existem e que user_id é UUID.
alter table public.transactions
add column if not exists user_id uuid references auth.users (id) on delete cascade;

alter table public.daily_goals
add column if not exists user_id uuid references auth.users (id) on delete cascade;

-- Impede metas duplicadas para a mesma conta e dia (necessário para upsert).
create unique index if not exists daily_goals_user_date_unique on public.daily_goals (user_id, goal_date);

alter table public.transactions enable row level security;

alter table public.daily_goals enable row level security;

-- Policies transactions
drop policy if exists "ff_transactions_select_own" on public.transactions;

create policy "ff_transactions_select_own" on public.transactions for
select
    to authenticated using (
        (
            select
                auth.uid ()
        ) = user_id
    );

drop policy if exists "ff_transactions_insert_own" on public.transactions;

create policy "ff_transactions_insert_own" on public.transactions for insert to authenticated
with
    check (
        (
            select
                auth.uid ()
        ) = user_id
    );

drop policy if exists "ff_transactions_update_own" on public.transactions;

create policy "ff_transactions_update_own" on public.transactions for
update to authenticated using (
    (
        select
            auth.uid ()
    ) = user_id
)
with
    check (
        (
            select
                auth.uid ()
        ) = user_id
    );

drop policy if exists "ff_transactions_delete_own" on public.transactions;

create policy "ff_transactions_delete_own" on public.transactions for delete to authenticated using (
    (
        select
            auth.uid ()
    ) = user_id
);

-- Policies daily_goals
drop policy if exists "ff_goals_select_own" on public.daily_goals;

create policy "ff_goals_select_own" on public.daily_goals for
select
    to authenticated using (
        (
            select
                auth.uid ()
        ) = user_id
    );

drop policy if exists "ff_goals_insert_own" on public.daily_goals;

create policy "ff_goals_insert_own" on public.daily_goals for insert to authenticated
with
    check (
        (
            select
                auth.uid ()
        ) = user_id
    );

drop policy if exists "ff_goals_update_own" on public.daily_goals;

create policy "ff_goals_update_own" on public.daily_goals for
update to authenticated using (
    (
        select
            auth.uid ()
    ) = user_id
)
with
    check (
        (
            select
                auth.uid ()
        ) = user_id
    );

drop policy if exists "ff_goals_delete_own" on public.daily_goals;

create policy "ff_goals_delete_own" on public.daily_goals for delete to authenticated using (
    (
        select
            auth.uid ()
    ) = user_id
);