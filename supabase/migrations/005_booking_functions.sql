alter table establishments add column if not exists booking_lead_minutes int not null default 30;

-- Horários livres calculados NO SERVIDOR, pela duração real dos serviços escolhidos.
create or replace function get_available_slots(
  p_est uuid, p_service_ids uuid[], p_date date, p_professional uuid default null)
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
    and not exists (select 1 from bookings b where b.professional_id = c.pid
         and b.status not in ('cancelado','nao_compareceu')
         and tstzrange(b.starts_at, b.ends_at) && tstzrange(c.s, c.s + dur * interval '1 minute'))
    and not exists (select 1 from time_blocks t where t.establishment_id = p_est
         and (t.professional_id is null or t.professional_id = c.pid)
         and tstzrange(t.starts_at, t.ends_at) && tstzrange(c.s, c.s + dur * interval '1 minute'))
  order by c.s;
end $$;

-- Cria a reserva de forma atômica. Revalida tudo no servidor.
create or replace function create_booking(
  p_est uuid, p_service_ids uuid[], p_starts_at timestamptz, p_name text, p_phone text,
  p_professional uuid default null, p_notes text default null)
returns uuid language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare e establishments; dur int; cents int; pid uuid; ph text; cust uuid; bid uuid; ids uuid[]; d date;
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

  insert into customers (establishment_id, user_id, full_name, phone) values (p_est, auth.uid(), p_name, ph)
    on conflict (establishment_id, phone) do update set full_name = excluded.full_name
    returning id into cust;

  begin
    insert into bookings (establishment_id, professional_id, customer_id, starts_at, ends_at, total_duration_minutes, total_cents, notes)
    values (p_est, pid, cust, p_starts_at, p_starts_at + dur * interval '1 minute', dur, cents, nullif(trim(coalesce(p_notes,'')), ''))
    returning id into bid;
  exception when exclusion_violation then
    raise exception 'horario_indisponivel';      -- outra pessoa reservou no mesmo instante
  end;

  insert into booking_items (booking_id, service_id, service_name, duration_minutes, price_cents)
    select bid, id, name, duration_minutes, price_cents from services where id = any(ids);
  if e.deposit_cents > 0 then
    insert into payments (booking_id, establishment_id, amount_cents) values (bid, p_est, e.deposit_cents);  -- status 'aguardando'
  end if;
  return bid;
end $$;

-- Consulta de um agendamento pelo código + telefone (sem login, sem expor dados de terceiros)
create or replace function lookup_booking(p_id uuid, p_phone text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', b.id, 'status', b.status, 'starts_at', b.starts_at, 'ends_at', b.ends_at,
    'total_cents', b.total_cents, 'duration', b.total_duration_minutes,
    'establishment', jsonb_build_object('slug', e.slug, 'name', e.name, 'whatsapp', e.phone_whatsapp, 'pix_key', e.pix_key),
    'professional', pr.name,
    'items', (select coalesce(jsonb_agg(jsonb_build_object('name', i.service_name, 'price_cents', i.price_cents)), '[]') from booking_items i where i.booking_id = b.id),
    'deposit', (select jsonb_build_object('amount_cents', p.amount_cents, 'status', p.status) from payments p where p.booking_id = b.id and p.kind = 'deposit' limit 1))
  from bookings b join customers c on c.id = b.customer_id
  join establishments e on e.id = b.establishment_id join professionals pr on pr.id = b.professional_id
  where b.id = p_id and c.phone = regexp_replace(coalesce(p_phone,''), '\D', '', 'g')
$$;

grant execute on function get_available_slots, create_booking, lookup_booking to anon, authenticated;

do $$ begin
  alter publication supabase_realtime add table bookings;
exception when others then null; end $$;
