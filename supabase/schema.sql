-- Chetos Minecraft · esquema de Supabase (REVÍSALO antes de ejecutarlo)
-- Se ejecuta en Supabase > SQL Editor. No contiene secretos.
-- Modelo: un único servidor. Solo los usuarios de "panel_members" pueden usar el panel.

-- 1) Usuarios autorizados -----------------------------------------------------
create table if not exists public.panel_members (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  role       text not null check (role in ('owner', 'admin', 'viewer')),
  created_at timestamptz not null default now()
);
alter table public.panel_members enable row level security;

-- Cada usuario solo puede leer SU fila. Nadie puede insertar/editar/borrar desde el navegador:
-- las altas se hacen a mano desde el SQL Editor (ver abajo).
drop policy if exists "members_read_own" on public.panel_members;
create policy "members_read_own" on public.panel_members
  for select to authenticated using (user_id = (select auth.uid()));

-- Función auxiliar: rol del usuario actual (security definer para no depender de RLS al evaluar políticas).
create or replace function public.panel_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.panel_members where user_id = auth.uid()
$$;
revoke all on function public.panel_role() from public, anon;
grant execute on function public.panel_role() to authenticated;

-- 2) Configuración persistente del servidor (borrador) -----------------------------
create table if not exists public.server_settings (
  id         int primary key default 1 check (id = 1),  -- una sola fila: un único servidor
  draft      jsonb not null,
  updated_by uuid references auth.users (id),
  updated_at timestamptz not null default now()
);
alter table public.server_settings enable row level security;

drop policy if exists "settings_read" on public.server_settings;
create policy "settings_read" on public.server_settings
  for select to authenticated using (public.panel_role() is not null);

drop policy if exists "settings_insert" on public.server_settings;
create policy "settings_insert" on public.server_settings
  for insert to authenticated with check (public.panel_role() in ('owner', 'admin'));

drop policy if exists "settings_update" on public.server_settings;
create policy "settings_update" on public.server_settings
  for update to authenticated
  using (public.panel_role() in ('owner', 'admin'))
  with check (public.panel_role() in ('owner', 'admin'));

-- 3) Historial de acciones (solo se añade, nunca se edita ni se borra desde el panel) ---
create table if not exists public.audit_log (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references auth.users (id),
  action     text not null check (char_length(action) <= 80),
  detail     jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
alter table public.audit_log enable row level security;
create index if not exists audit_log_created_idx on public.audit_log (created_at desc);

drop policy if exists "audit_read" on public.audit_log;
create policy "audit_read" on public.audit_log
  for select to authenticated using (public.panel_role() in ('owner', 'admin'));

drop policy if exists "audit_insert" on public.audit_log;
create policy "audit_insert" on public.audit_log
  for insert to authenticated
  with check (public.panel_role() in ('owner', 'admin') and user_id = (select auth.uid()));

-- 4) Alta del primer propietario (EDITA el correo y ejecuta SOLO esta sentencia después de crear el usuario) ---
-- insert into public.panel_members (user_id, role)
-- select id, 'owner' from auth.users where email = 'TU_CORREO@ejemplo.com';
