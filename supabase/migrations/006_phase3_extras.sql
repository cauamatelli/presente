-- FASE 3: extras, cupons, lista de espera, avaliações, lembretes, reagendamento, estrutura de gateway
drop function if exists get_available_slots(uuid, uuid[], date, uuid);
drop function if exists create_booking(uuid, uuid[], timestamptz, text, text, uuid, text);

create or replace function get_available_slots(
  p_est uuid, p_service_ids uuid[], p_date date, p_professional uuid default null, p_ignore_booking uuid default null)
returns table (slot_start timestamptz, professional_id uuid)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare e establishments; dur int; nserv int; ids uuid[]; wd int;
begin
  select * into e from establishments where id = p_est and is_active;
  if not found then return; end if;
  ids := array(select distinct unnest(p_service_ids));
  select coalesce(sum(duration_minutes),0), count(*) into dur, nserv
    from services where id = any(ids) and establishment_id = p_est and is_active;
  if nserv = 0 or nserv <> cardinality(ids) or dur <= 0 then return; end if;
  wd := extract(dow from p_date)::int;

  return query
  with pros as (
    select p.id from professionals p
    where p.establishment_id = p_est and p.is_active and (p_professional is null or p.id = p_professional)
      and not exists (            -- se o profissional tem lista de serviços, precisa realizar todos os escolhidos
        select 1 from unnest(ids) sid
        where exists (select 1 from professional_services x where x.professional_id = p.id)
          and not exists (select 1 from professional_services ps where ps.professional_id = p.id and ps.service_id = sid))
  ), work as (
    select pr.id pid,
           greatest(bh.opens, coalesce(ph.starts, bh.opens)) w_start,
           least(bh.closes, coalesce(ph.ends, bh.closes)) w_end,
           bh.break_start, bh.break_end
    from pros pr
    join business_hours bh on bh.establishment_id = p_est and bh.weekday = wd
    left join professional_hours ph on ph.professional_id = pr.id and ph.weekday = wd
    where ph.id is not null or not exists (select 1 from professional_hours z where z.professional_id = pr.id)
  ), cands as (
    select w.pid,
           ((p_date + w.w_start)::timestamp at time zone e.timezone) + (g * e.slot_step_minutes) * interval '1 minute' as s,
           w.break_start, w.break_end
    from work w,
         generate_series(0, greatest(0, ((extract(epoch from (w.w_end - w.w_start)) / 60)::int - dur) / e.slot_step_minutes)) g
    where (extract(epoch from (w.w_end - w.w_start)) / 60)::int >= dur
  )
  select c.s, c.pid from cands c
  where c.s >= now() + (e.booking_lead_minutes * interval '1 minute')
    and (c.break_start is null or not tstzrange(c.s, c.s + dur * interval '1 minute') &&
         tstzrange((p_date + c.break_start)::timestamp at time zone e.timezone, (p_date + c.break_end)::timestamp at time zone e.timezone))
    and not exists (select 1 from bookings b where b.professional_id = c.pid and b.id is distinct from p_ignore_booking
         and b.status not in ('cancelado','nao_compareceu')
         and tstzrange(b.starts_at, b.ends_at) && tstzrange(c.s, c.s + dur * interval '1 minute'))
    and not exists (select 1 from time_blocks t where t.establishment_id = p_est
         and (t.professional_id is null or t.professional_id = c.pid)
         and tstzrange(t.starts_at, t.ends_at) && tstzrange(c.s, c.s + dur * interval '1 minute'))
  order by c.s;
end $$;
grant execute on function get_available_slots(uuid, uuid[], date, uuid, uuid) to anon, authenticated;

-- ===== Tabelas =====
create table coupons (
  id uuid primary key default gen_random_uuid(),
  establishment_id uuid not null references establishments on delete cascade,
  code text not null,
  discount_type text not null check (discount_type in ('percent','fixed')),
  discount_value int not null check (discount_value > 0),     -- % (1-100) ou centavos
  active boolean not null default true,
  valid_until timestamptz, max_uses int, uses int not null default 0,
  created_at timestamptz not null default now(),
  check (discount_type <> 'percent' or discount_value <= 100)
);
create unique index coupons_code_uq on coupons (establishment_id, lower(code));

alter table bookings add column discount_cents int not null default 0;
alter table bookings add column coupon_id uuid references coupons;

create table waitlist (
  id uuid primary key default gen_random_uuid(),
  establishment_id uuid not null references establishments on delete cascade,
  service_ids uuid[] not null, preferred_date date not null,
  customer_name text not null, phone text not null, notes text,
  status text not null default 'aguardando' check (status in ('aguardando','avisado','atendido','removido')),
  created_at timestamptz not null default now()
);

create table reviews (
  id uuid primary key default gen_random_uuid(),
  establishment_id uuid not null references establishments on delete cascade,
  booking_id uuid not null unique references bookings on delete cascade,
  customer_name text not null, rating smallint not null check (rating between 1 and 5), comment text,
  is_visible boolean not null default true,
  created_at timestamptz not null default now()
);

create table reminders (                    -- fila de lembretes (envio manual pelo admin; sem envio automático)
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null unique references bookings on delete cascade,
  establishment_id uuid not null references establishments on delete cascade,
  send_at timestamptz not null,
  status text not null default 'pendente' check (status in ('pendente','enviado','ignorado')),
  sent_at timestamptz, sent_by uuid references auth.users
);

-- Estrutura para gateway de pagamento futuro (nada é marcado como pago automaticamente)
alter table payments add column provider text not null default 'pix_manual';
alter table payments add column provider_payload jsonb;

-- ===== RLS =====
alter table coupons enable row level security; alter table waitlist enable row level security;
alter table reviews enable row level security; alter table reminders enable row level security;
create policy admin_all on coupons for all using (is_admin_of(establishment_id)) with check (is_admin_of(establishment_id));
create policy admin_all on waitlist for all using (is_admin_of(establishment_id)) with check (is_admin_of(establishment_id));
create policy admin_all on reviews for all using (is_admin_of(establishment_id)) with check (is_admin_of(establishment_id));
create policy admin_all on reminders for all using (is_admin_of(establishment_id)) with check (is_admin_of(establishment_id));
create policy pub_read on reviews for select using (is_visible);

-- ===== Cupons =====
create or replace function validate_coupon(p_est uuid, p_code text, p_total_cents int) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare c coupons; d int;
begin
  select * into c from coupons where establishment_id = p_est and lower(code) = lower(trim(coalesce(p_code,'')))
    and active and (valid_until is null or valid_until > now()) and (max_uses is null or uses < max_uses);
  if not found then return jsonb_build_object('valid', false); end if;
  d := case when c.discount_type = 'percent' then floor(p_total_cents * c.discount_value / 100.0)::int else least(c.discount_value, p_total_cents) end;
  return jsonb_build_object('valid', true, 'discount_cents', d, 'code', c.code);
end $$;

-- ===== Reserva (agora com cupom; não vincula mais o usuário logado ao cliente) =====
create or replace function create_booking(
  p_est uuid, p_service_ids uuid[], p_starts_at timestamptz, p_name text, p_phone text,
  p_professional uuid default null, p_notes text default null, p_coupon text default null)
returns uuid language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare e establishments; dur int; cents int; pid uuid; ph text; cust uuid; bid uuid; ids uuid[]; d date; c coupons; disc int := 0;
begin
  select * into e from establishments where id = p_est and is_active;
  if not found then raise exception 'estabelecimento_invalido'; end if;
  p_name := trim(coalesce(p_name,''));
  ph := regexp_replace(coalesce(p_phone,''), '\D', '', 'g');
  if length(p_name) < 3 then raise exception 'nome_invalido'; end if;
  if length(ph) < 10 or length(ph) > 13 then raise exception 'telefone_invalido'; end if;

  ids := array(select distinct unnest(p_service_ids));
  select sum(duration_minutes), sum(price_cents) into dur, cents
    from services where id = any(ids) and establishment_id = p_est and is_active;
  if dur is null or (select count(*) from services where id = any(ids) and establishment_id = p_est and is_active) <> cardinality(ids)
    then raise exception 'servico_invalido'; end if;

  d := (p_starts_at at time zone e.timezone)::date;
  select s.professional_id into pid from get_available_slots(p_est, ids, d, p_professional) s
    where s.slot_start = p_starts_at order by random() limit 1;
  if pid is null then raise exception 'horario_indisponivel'; end if;

  if nullif(trim(coalesce(p_coupon,'')), '') is not null then
    select * into c from coupons where establishment_id = p_est and lower(code) = lower(trim(p_coupon))
      and active and (valid_until is null or valid_until > now()) and (max_uses is null or uses < max_uses) for update;
    if not found then raise exception 'cupom_invalido'; end if;
    disc := case when c.discount_type = 'percent' then floor(cents * c.discount_value / 100.0)::int else least(c.discount_value, cents) end;
  end if;

  insert into customers (establishment_id, user_id, full_name, phone) values (p_est, null, p_name, ph)
    on conflict (establishment_id, phone) do update set full_name = excluded.full_name returning id into cust;

  begin
    insert into bookings (establishment_id, professional_id, customer_id, starts_at, ends_at, total_duration_minutes, total_cents, discount_cents, coupon_id, notes)
    values (p_est, pid, cust, p_starts_at, p_starts_at + dur * interval '1 minute', dur, cents - disc, disc, c.id, nullif(trim(coalesce(p_notes,'')), ''))
    returning id into bid;
  exception when exclusion_violation then raise exception 'horario_indisponivel';
  end;
  if c.id is not null then update coupons set uses = uses + 1 where id = c.id; end if;

  insert into booking_items (booking_id, service_id, service_name, duration_minutes, price_cents)
    select bid, id, name, duration_minutes, price_cents from services where id = any(ids);
  if e.deposit_cents > 0 then
    insert into payments (booking_id, establishment_id, amount_cents) values (bid, p_est, e.deposit_cents);
  end if;
  return bid;
end $$;
grant execute on function create_booking(uuid, uuid[], timestamptz, text, text, uuid, text, text) to anon, authenticated;
grant execute on function validate_coupon(uuid, text, int) to anon, authenticated;

-- ===== Lista de espera =====
create or replace function join_waitlist(p_est uuid, p_service_ids uuid[], p_date date, p_name text, p_phone text, p_notes text default null)
returns void language plpgsql security definer set search_path = public as $$
declare ph text := regexp_replace(coalesce(p_phone,''), '\D', '', 'g');
begin
  if not exists (select 1 from establishments where id = p_est and is_active) then raise exception 'estabelecimento_invalido'; end if;
  if length(trim(coalesce(p_name,''))) < 3 then raise exception 'nome_invalido'; end if;
  if length(ph) < 10 or length(ph) > 13 then raise exception 'telefone_invalido'; end if;
  if p_date < (now() at time zone 'America/Sao_Paulo')::date or p_date > (now() at time zone 'America/Sao_Paulo')::date + 90 then raise exception 'data_invalida'; end if;
  if (select count(*) from services where id = any(p_service_ids) and establishment_id = p_est and is_active) <> cardinality(p_service_ids)
     or cardinality(p_service_ids) = 0 then raise exception 'servico_invalido'; end if;
  if exists (select 1 from waitlist where establishment_id = p_est and phone = ph and preferred_date = p_date and status = 'aguardando') then return; end if;
  insert into waitlist (establishment_id, service_ids, preferred_date, customer_name, phone, notes)
    values (p_est, p_service_ids, p_date, trim(p_name), ph, nullif(trim(coalesce(p_notes,'')), ''));
end $$;
grant execute on function join_waitlist(uuid, uuid[], date, text, text, text) to anon, authenticated;

-- ===== Avaliações (só atendimento concluído, código + telefone, uma vez) =====
create or replace function submit_review(p_booking uuid, p_phone text, p_rating int, p_comment text default null)
returns void language plpgsql security definer set search_path = public as $$
declare b bookings; nm text;
begin
  select bk.* into b from bookings bk join customers c on c.id = bk.customer_id
    where bk.id = p_booking and c.phone = regexp_replace(coalesce(p_phone,''), '\D', '', 'g');
  if not found then raise exception 'agendamento_nao_encontrado'; end if;
  if b.status <> 'concluido' then raise exception 'atendimento_nao_concluido'; end if;
  if p_rating not between 1 and 5 then raise exception 'nota_invalida'; end if;
  select split_part(full_name, ' ', 1) into nm from customers where id = b.customer_id;   -- só o primeiro nome é exibido
  begin
    insert into reviews (establishment_id, booking_id, customer_name, rating, comment)
      values (b.establishment_id, b.id, nm, p_rating, nullif(left(trim(coalesce(p_comment,'')), 500), ''));
  exception when unique_violation then raise exception 'ja_avaliado'; end;
end $$;
grant execute on function submit_review(uuid, text, int, text) to anon, authenticated;

-- ===== Lembretes: criados ao confirmar; envio é manual pelo admin =====
create or replace function sync_reminder() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'confirmado' then
    insert into reminders (booking_id, establishment_id, send_at) values (new.id, new.establishment_id, new.starts_at - interval '24 hours')
    on conflict (booking_id) do update set send_at = excluded.send_at, status = case when reminders.status = 'enviado' then 'enviado' else 'pendente' end;
  elsif new.status in ('cancelado','nao_compareceu','concluido') then
    update reminders set status = 'ignorado' where booking_id = new.id and status = 'pendente';
  end if;
  return new;
end $$;
create trigger trg_reminder after insert or update of status, starts_at on bookings for each row execute function sync_reminder();

-- ===== Ações do admin =====
create or replace function admin_reschedule(p_booking uuid, p_starts_at timestamptz, p_professional uuid default null)
returns void language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare b bookings; e establishments; ids uuid[]; pid uuid; nitems int;
begin
  select * into b from bookings where id = p_booking;
  if not found or not is_admin_of(b.establishment_id) then raise exception 'sem_permissao'; end if;
  if b.status in ('cancelado','concluido','nao_compareceu') then raise exception 'status_invalido'; end if;
  select * into e from establishments where id = b.establishment_id;
  select count(*), array_agg(service_id) filter (where service_id is not null) into nitems, ids from booking_items where booking_id = b.id;
  if ids is null or cardinality(ids) <> nitems then raise exception 'servico_invalido'; end if;   -- serviço excluído: cancele e crie outro
  select s.professional_id into pid from get_available_slots(b.establishment_id, ids, (p_starts_at at time zone e.timezone)::date, coalesce(p_professional, b.professional_id), b.id) s
    where s.slot_start = p_starts_at limit 1;
  if pid is null then raise exception 'horario_indisponivel'; end if;
  begin
    update bookings set starts_at = p_starts_at, ends_at = p_starts_at + total_duration_minutes * interval '1 minute', professional_id = pid where id = b.id;
  exception when exclusion_violation then raise exception 'horario_indisponivel'; end;
end $$;
grant execute on function admin_reschedule(uuid, timestamptz, uuid) to authenticated;

create or replace function admin_create_booking(p_est uuid, p_service_ids uuid[], p_starts_at timestamptz, p_name text, p_phone text, p_professional uuid default null, p_notes text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare bid uuid;
begin
  if not is_admin_of(p_est) then raise exception 'sem_permissao'; end if;
  bid := create_booking(p_est, p_service_ids, p_starts_at, p_name, p_phone, p_professional, p_notes, null);
  update bookings set status = 'confirmado' where id = bid;
  return bid;
end $$;
grant execute on function admin_create_booking(uuid, uuid[], timestamptz, text, text, uuid, text) to authenticated;

-- lookup_booking agora informa se já foi avaliado
create or replace function lookup_booking(p_id uuid, p_phone text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', b.id, 'status', b.status, 'starts_at', b.starts_at, 'ends_at', b.ends_at,
    'total_cents', b.total_cents, 'discount_cents', b.discount_cents, 'duration', b.total_duration_minutes,
    'establishment', jsonb_build_object('slug', e.slug, 'name', e.name, 'whatsapp', e.phone_whatsapp, 'pix_key', e.pix_key),
    'professional', pr.name,
    'items', (select coalesce(jsonb_agg(jsonb_build_object('name', i.service_name, 'price_cents', i.price_cents)), '[]') from booking_items i where i.booking_id = b.id),
    'deposit', (select jsonb_build_object('amount_cents', p.amount_cents, 'status', p.status) from payments p where p.booking_id = b.id and p.kind = 'deposit' limit 1),
    'reviewed', exists (select 1 from reviews r where r.booking_id = b.id))
  from bookings b join customers c on c.id = b.customer_id
  join establishments e on e.id = b.establishment_id join professionals pr on pr.id = b.professional_id
  where b.id = p_id and c.phone = regexp_replace(coalesce(p_phone,''), '\D', '', 'g')
$$;
