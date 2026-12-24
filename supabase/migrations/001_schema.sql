create extension if not exists btree_gist;

create table establishments (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  tagline text,
  phone_whatsapp text,            -- somente dígitos com DDI, ex: 5519981178104
  address text,                   -- PREENCHER no painel
  maps_url text,
  instagram text,
  pix_key text,                   -- editável pelo admin
  deposit_cents int not null default 0,
  slot_step_minutes int not null default 10,
  timezone text not null default 'America/Sao_Paulo',
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table profiles (
  id uuid primary key references auth.users on delete cascade,
  full_name text, phone text,
  created_at timestamptz not null default now()
);

-- Quem administra qual estabelecimento (base de todo o RLS)
create table admin_members (
  user_id uuid not null references auth.users on delete cascade,
  establishment_id uuid not null references establishments on delete cascade,
  role text not null default 'admin' check (role in ('admin','staff')),
  primary key (user_id, establishment_id)
);

create table professionals (
  id uuid primary key default gen_random_uuid(),
  establishment_id uuid not null references establishments on delete cascade,
  user_id uuid references auth.users,
  name text not null, bio text, photo_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table service_categories (
  id uuid primary key default gen_random_uuid(),
  establishment_id uuid not null references establishments on delete cascade,
  name text not null, sort_order int not null default 0
);

create table services (
  id uuid primary key default gen_random_uuid(),
  establishment_id uuid not null references establishments on delete cascade,
  category_id uuid references service_categories on delete set null,
  name text not null, description text, image_url text,
  duration_minutes int not null check (duration_minutes > 0),
  price_cents int not null check (price_cents >= 0),
  price_is_from boolean not null default false,
  is_combo boolean not null default false,
  duration_is_sum boolean not null default false,
  is_active boolean not null default true,
  sort_order int not null default 0
);

create table professional_services (
  professional_id uuid references professionals on delete cascade,
  service_id uuid references services on delete cascade,
  primary key (professional_id, service_id)
);

create table business_hours (            -- funcionamento do estabelecimento
  id uuid primary key default gen_random_uuid(),
  establishment_id uuid not null references establishments on delete cascade,
  weekday smallint not null check (weekday between 0 and 6),   -- 0 = domingo
  opens time not null, closes time not null,
  break_start time, break_end time,
  check (closes > opens)
);

create table professional_hours (        -- disponibilidade individual
  id uuid primary key default gen_random_uuid(),
  professional_id uuid not null references professionals on delete cascade,
  weekday smallint not null check (weekday between 0 and 6),
  starts time not null, ends time not null,
  check (ends > starts)
);

create table time_blocks (               -- folgas e bloqueios
  id uuid primary key default gen_random_uuid(),
  establishment_id uuid not null references establishments on delete cascade,
  professional_id uuid references professionals on delete cascade,  -- null = todos
  starts_at timestamptz not null, ends_at timestamptz not null,
  reason text, created_by uuid references auth.users,
  check (ends_at > starts_at)
);

create table customers (
  id uuid primary key default gen_random_uuid(),
  establishment_id uuid not null references establishments on delete cascade,
  user_id uuid references auth.users,
  full_name text not null, phone text not null,
  created_at timestamptz not null default now(),
  unique (establishment_id, phone)
);

create type booking_status as enum
  ('pendente','confirmado','em_atendimento','concluido','cancelado','nao_compareceu');

create table bookings (
  id uuid primary key default gen_random_uuid(),
  establishment_id uuid not null references establishments on delete cascade,
  professional_id uuid not null references professionals,
  customer_id uuid not null references customers,
  starts_at timestamptz not null, ends_at timestamptz not null,
  total_duration_minutes int not null, total_cents int not null,
  status booking_status not null default 'pendente',
  notes text,
  cancelled_by uuid references auth.users, cancelled_at timestamptz,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at),
  -- Impede sobreposição para o mesmo profissional, mesmo com cliques simultâneos
  constraint no_overlap exclude using gist (
    professional_id with =,
    tstzrange(starts_at, ends_at) with &&
  ) where (status not in ('cancelado','nao_compareceu'))
);
create index on bookings (establishment_id, starts_at);

create table booking_items (             -- preço e duração "congelados" no momento da reserva
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references bookings on delete cascade,
  service_id uuid references services on delete set null,
  service_name text not null, duration_minutes int not null, price_cents int not null
);

create table payments (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references bookings on delete cascade,
  establishment_id uuid not null references establishments on delete cascade,
  kind text not null default 'deposit' check (kind in ('deposit','balance')),
  amount_cents int not null,
  method text not null default 'pix_manual',
  status text not null default 'aguardando' check (status in ('aguardando','confirmado','recusado','estornado')),
  confirmed_by uuid references auth.users, confirmed_at timestamptz,
  gateway_ref text,                      -- reservado para gateway futuro
  created_at timestamptz not null default now()
);

create table booking_history (
  id bigint generated always as identity primary key,
  booking_id uuid not null,
  establishment_id uuid not null,
  changed_by uuid, changed_at timestamptz not null default now(),
  action text not null, old_data jsonb, new_data jsonb
);

create table gallery_items (
  id uuid primary key default gen_random_uuid(),
  establishment_id uuid not null references establishments on delete cascade,
  image_url text not null, caption text, sort_order int not null default 0
);
