-- Tek3D - schéma Supabase complet (tables, RLS, Storage, Realtime).
-- Version idempotente : safe à relancer même si les tables existent déjà.

-- ── Identité de l'utilisateur connecté (RLS) ─────────────────────────────────
-- L'admin est un email unique, à garder identique à ADMIN_LOGIN
-- dans web/src/api/auth.js.

-- Email du compte connecté, ou '' s'il n'est pas en @epitech.eu : toutes les
-- policies d'écriture comparent à cette valeur, donc un compte hors Epitech
-- ne peut rien écrire même s'il a réussi à se créer.
create or replace function qp_current_email()
returns text language sql stable as $$
  select case
    when lower(coalesce(auth.jwt() ->> 'email', '')) like '%@epitech.eu'
      then lower(auth.jwt() ->> 'email')
    else ''
  end;
$$;

create or replace function qp_is_admin()
returns boolean language sql stable as $$
  select qp_current_email() = 'aurelien.loyer@epitech.eu';
$$;

-- ── Réservations ──────────────────────────────────────────────────────────────

create table if not exists qp_reservations (
  id           text primary key,
  printer_id   text not null,
  login        text not null,
  first_name   text not null,
  last_name    text not null,
  start_at     timestamptz not null,
  end_at       timestamptz not null,
  project      text not null,
  created_at   timestamptz default now()
);

alter table qp_reservations enable row level security;

drop policy if exists "read reservations"   on qp_reservations;
drop policy if exists "insert reservations" on qp_reservations;
drop policy if exists "delete reservations" on qp_reservations;

create policy "read reservations"   on qp_reservations for select using (true);
-- Chacun réserve pour soi ; on annule les siennes, l'admin peut tout annuler.
create policy "insert reservations" on qp_reservations for insert to authenticated
  with check (lower(login) = qp_current_email());
create policy "delete reservations" on qp_reservations for delete to authenticated
  using (lower(login) = qp_current_email() or qp_is_admin());

-- ── Télémétrie Bambu Lab (bridge Python) ──────────────────────────────────────

create table if not exists qp_printer_telemetry (
  printer_id    text primary key,
  state         text not null default 'offline',
  progress      int  not null default 0,
  remaining_min int,
  current_file  text,
  layer_current int,
  layer_total   int,
  nozzle_temp   numeric(5,1),
  bed_temp      numeric(5,1),
  chamber_temp  numeric(5,1),
  speed_level   text,
  error_code    int,
  current_stage int,
  ams_colors    text,
  updated_at    timestamptz default now()
);

alter table if exists qp_printer_telemetry
  add column if not exists camera_version bigint,
  add column if not exists thumbnail_version bigint;

-- Mise à jour auto du timestamp
create or replace function qp_touch_telemetry()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end; $$;

drop trigger if exists trg_telemetry_updated_at on qp_printer_telemetry;
create trigger trg_telemetry_updated_at
  before insert or update on qp_printer_telemetry
  for each row execute function qp_touch_telemetry();

alter table qp_printer_telemetry enable row level security;

drop policy if exists "read telemetry"   on qp_printer_telemetry;
drop policy if exists "service telemetry" on qp_printer_telemetry;

create policy "read telemetry" on qp_printer_telemetry for select using (true);
-- Écriture réservée à la clé secrète du bridge (rôle service_role, bypass RLS)

-- ── Notes imprimante ────────────────────────────────────────────────────────

create table if not exists qp_printer_notes (
  id            text primary key,
  printer_id    text not null,
  content       text not null,
  author_login  text not null,
  author_name   text not null,
  created_at    timestamptz default now()
);

alter table qp_printer_notes enable row level security;

drop policy if exists "read printer notes"   on qp_printer_notes;
drop policy if exists "insert printer notes" on qp_printer_notes;
drop policy if exists "delete printer notes" on qp_printer_notes;

create policy "read printer notes"   on qp_printer_notes for select using (true);
create policy "insert printer notes" on qp_printer_notes for insert to authenticated
  with check (lower(author_login) = qp_current_email());
create policy "delete printer notes" on qp_printer_notes for delete to authenticated
  using (lower(author_login) = qp_current_email() or qp_is_admin());

-- ── Fenêtres de maintenance (admin) ───────────────────────────────────────────

create table if not exists qp_maintenance (
  printer_id text primary key,
  message    text not null,
  return_at  timestamptz,
  set_by     text not null,
  created_at timestamptz default now()
);

alter table qp_maintenance enable row level security;

drop policy if exists "read maintenance"   on qp_maintenance;
drop policy if exists "insert maintenance" on qp_maintenance;
drop policy if exists "update maintenance" on qp_maintenance;
drop policy if exists "delete maintenance" on qp_maintenance;

create policy "read maintenance"   on qp_maintenance for select using (true);
-- Maintenance : admin uniquement.
create policy "insert maintenance" on qp_maintenance for insert to authenticated with check (qp_is_admin());
create policy "update maintenance" on qp_maintenance for update to authenticated using (qp_is_admin()) with check (qp_is_admin());
create policy "delete maintenance" on qp_maintenance for delete to authenticated using (qp_is_admin());

-- ── Commandes imprimante (stop/pause/resume, exécutées par le bridge) ────────

create table if not exists qp_printer_commands (
  id         uuid primary key default gen_random_uuid(),
  printer_id text not null,
  command    text not null,
  status     text not null default 'pending',
  created_at timestamptz default now()
);

alter table qp_printer_commands enable row level security;

drop policy if exists "insert printer commands" on qp_printer_commands;
-- Commandes (stop / pause / resume) : admin uniquement, valeurs connues.
create policy "insert printer commands" on qp_printer_commands for insert to authenticated
  with check (qp_is_admin() and command in ('stop', 'pause', 'resume') and status = 'pending');
-- Lecture/mise à jour réservées à la clé secrète du bridge (rôle service_role) - pas de policy select/update publique

-- ── Accès réseau des imprimantes (IP, code d'accès LAN, numéro de série) ──────
-- Écrit par le bridge (clé secrète), lisible uniquement par l'admin : le code
-- d'accès donne le contrôle de l'imprimante sur le réseau local.

create table if not exists qp_printer_network (
  printer_id  text primary key,
  serial      text,
  ip          text,
  access_code text,
  updated_at  timestamptz default now()
);

alter table qp_printer_network enable row level security;

drop policy if exists "admin read printer network" on qp_printer_network;
create policy "admin read printer network" on qp_printer_network for select to authenticated
  using (qp_is_admin());
-- Pas de policy d'écriture : seul le bridge (service_role) écrit.

-- ── Notifications push (abonnements Web Push de la PWA) ─────────────────────
-- Un abonnement par appareil (endpoint). Le bridge les lit avec la clé secrète
-- et envoie les notifications (début, fin, échec d'impression, rappel de créneau).

create table if not exists qp_push_subscriptions (
  endpoint     text primary key,
  login        text not null,
  p256dh       text not null,
  auth         text not null,
  user_agent   text,
  created_at   timestamptz default now(),
  updated_at   timestamptz default now()
);

alter table qp_push_subscriptions enable row level security;

drop policy if exists "read own push"   on qp_push_subscriptions;
drop policy if exists "insert own push" on qp_push_subscriptions;
drop policy if exists "update own push" on qp_push_subscriptions;
drop policy if exists "delete own push" on qp_push_subscriptions;

-- Chacun ne voit et ne gère que les abonnements de son compte.
create policy "read own push"   on qp_push_subscriptions for select to authenticated
  using (lower(login) = qp_current_email());
create policy "insert own push" on qp_push_subscriptions for insert to authenticated
  with check (lower(login) = qp_current_email());
create policy "update own push" on qp_push_subscriptions for update to authenticated
  using (lower(login) = qp_current_email()) with check (lower(login) = qp_current_email());
create policy "delete own push" on qp_push_subscriptions for delete to authenticated
  using (lower(login) = qp_current_email());

-- ── Storage - snapshots caméra + miniatures d'impression ──────────────────────

insert into storage.buckets (id, name, public)
values ('qp-cameras', 'qp-cameras', true)
on conflict (id) do nothing;

-- ── Realtime ──────────────────────────────────────────────────────────────────
-- Requis pour que subscribeToReservations/Maintenance/PrinterTelemetry
-- reçoivent les événements postgres_changes.

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and tablename = 'qp_reservations'
  ) then
    alter publication supabase_realtime add table qp_reservations;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and tablename = 'qp_printer_telemetry'
  ) then
    alter publication supabase_realtime add table qp_printer_telemetry;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and tablename = 'qp_maintenance'
  ) then
    alter publication supabase_realtime add table qp_maintenance;
  end if;
end $$;

-- ── Hook Auth « Before User Created » ────────────────────────────────────────
-- Refuse côté serveur toute création de compte :
--   - dont l'email ne finit pas par @epitech.eu ;
--   - qui ne passe pas par GitHub (plus d'inscription email + mot de passe).
-- Les comptes existants ne sont pas concernés (le hook ne tourne qu'à la création).
-- À activer : Authentication > Auth Hooks > Before User Created >
--   Postgres > public.hook_before_user_created
create or replace function public.hook_before_user_created(event jsonb)
returns jsonb language plpgsql as $$
declare
  email    text := lower(coalesce(event -> 'user' ->> 'email', ''));
  provider text := coalesce(event -> 'user' -> 'app_metadata' ->> 'provider', '');
begin
  if email not like '%@epitech.eu' then
    return jsonb_build_object('error', jsonb_build_object(
      'http_code', 403,
      'message', 'Seules les adresses @epitech.eu sont acceptées. Mets ton adresse Epitech en email principal sur GitHub.'
    ));
  end if;
  if provider <> 'github' then
    return jsonb_build_object('error', jsonb_build_object(
      'http_code', 403,
      'message', 'Inscription uniquement via GitHub.'
    ));
  end if;
  return '{}'::jsonb;
end;
$$;

grant execute on function public.hook_before_user_created(jsonb) to supabase_auth_admin;
revoke execute on function public.hook_before_user_created(jsonb) from authenticated, anon, public;

-- ── Garde-fou sur auth.users (marche même sans le hook) ──────────────────────
-- Bloque l'insertion de tout compte hors @epitech.eu : la création échoue
-- (« Database error saving new user ») et aucune ligne ne reste dans auth.users.
create or replace function public.qp_block_non_epitech_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if lower(coalesce(new.email, '')) not like '%@epitech.eu' then
    raise exception 'Seules les adresses @epitech.eu sont acceptées';
  end if;
  return new;
end;
$$;

drop trigger if exists qp_block_non_epitech_user on auth.users;
create trigger qp_block_non_epitech_user
  before insert or update of email on auth.users
  for each row execute function public.qp_block_non_epitech_user();

-- Nettoyage : supprime les comptes hors @epitech.eu déjà créés.
delete from auth.users where lower(coalesce(email, '')) not like '%@epitech.eu';
