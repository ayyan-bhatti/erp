-- Mizan: Supabase schema
-- Run this once in a NEW Supabase project (SQL editor → paste → Run).
--
-- Design: every company is a tenant. People join a company through company_members
-- with a role. Each record collection the app keeps (accounts, parties, items, docs,
-- payments, journals, adjustments, employees, leaves, payroll) is one table with the
-- record itself in a jsonb column, the same shape the browser store uses today
-- (src/lib/types.ts). The ledger is derived from source documents, never stored.
-- Row-level security means a user only ever sees companies they belong to.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Companies and membership
-- ---------------------------------------------------------------------------

create table public.companies (
  id          uuid primary key default gen_random_uuid(),
  profile     jsonb not null,               -- Company: name, legalName, trn, emirate, …
  counters    jsonb not null default '{}',  -- next number per series (INV, BILL, …)
  created_by  uuid not null default auth.uid() references auth.users(id),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create type public.member_role as enum ('owner', 'accountant', 'sales', 'cashier', 'hr', 'viewer');

create table public.company_members (
  company_id  uuid not null references public.companies(id) on delete cascade,
  user_id     uuid not null references auth.users(id) on delete cascade,
  role        public.member_role not null default 'viewer',
  created_at  timestamptz not null default now(),
  primary key (company_id, user_id)
);
create index on public.company_members (user_id);

-- The creator becomes owner automatically.
create function public.add_owner() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.company_members (company_id, user_id, role) values (new.id, new.created_by, 'owner');
  return new;
end $$;
create trigger companies_add_owner after insert on public.companies
  for each row execute function public.add_owner();

-- Helpers used by the policies (security definer avoids recursive RLS on members).
create function public.is_member(cid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from company_members where company_id = cid and user_id = auth.uid());
$$;

create function public.can_write(cid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from company_members where company_id = cid and user_id = auth.uid() and role <> 'viewer');
$$;

create function public.is_owner(cid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from company_members where company_id = cid and user_id = auth.uid() and role = 'owner');
$$;

-- Reserve the next document number atomically (two cashiers never get the same INV-0042).
create function public.next_number(cid uuid, series text) returns integer
language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  if not public.can_write(cid) then raise exception 'not allowed'; end if;
  update companies
     set counters = jsonb_set(counters, array[series], to_jsonb(coalesce((counters->>series)::int, 0) + 1)),
         updated_at = now()
   where id = cid
  returning (counters->>series)::int into n;
  return n;
end $$;

alter table public.companies enable row level security;
alter table public.company_members enable row level security;

create policy "members read company"   on public.companies for select using (public.is_member(id));
create policy "anyone signed in creates" on public.companies for insert with check (auth.uid() = created_by);
create policy "owners update company"  on public.companies for update using (public.is_owner(id));
create policy "owners delete company"  on public.companies for delete using (public.is_owner(id));

create policy "members see team"       on public.company_members for select using (public.is_member(company_id));
create policy "owners manage team"     on public.company_members for all using (public.is_owner(company_id)) with check (public.is_owner(company_id));

-- ---------------------------------------------------------------------------
-- Record collections (one table each, same policies)
-- ---------------------------------------------------------------------------

do $$
declare t text;
begin
  foreach t in array array['accounts','parties','items','docs','payments','journals','adjustments','employees','leaves','payroll'] loop
    execute format($f$
      create table public.%1$I (
        id          uuid primary key,
        company_id  uuid not null references public.companies(id) on delete cascade,
        data        jsonb not null,
        updated_at  timestamptz not null default now(),
        updated_by  uuid default auth.uid() references auth.users(id)
      );
      create index on public.%1$I (company_id);
      alter table public.%1$I enable row level security;
      create policy "members read"  on public.%1$I for select using (public.is_member(company_id));
      create policy "writers add"   on public.%1$I for insert with check (public.can_write(company_id));
      create policy "writers edit"  on public.%1$I for update using (public.can_write(company_id)) with check (public.can_write(company_id));
      create policy "writers remove" on public.%1$I for delete using (public.can_write(company_id));
    $f$, t);
  end loop;
end $$;

-- Handy indexes for the busiest lookups.
create index docs_kind_date on public.docs (company_id, (data->>'kind'), (data->>'date'));
create index payments_date  on public.payments (company_id, (data->>'date'));

-- Live updates across tabs and users.
alter publication supabase_realtime add table
  public.companies, public.accounts, public.parties, public.items, public.docs, public.payments,
  public.journals, public.adjustments, public.employees, public.leaves, public.payroll;
