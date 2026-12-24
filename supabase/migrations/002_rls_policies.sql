-- Funções auxiliares (security definer evita recursão de RLS)
create or replace function is_admin_of(est uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from admin_members where user_id = auth.uid() and establishment_id = est)
$$;

do $$
declare t text;
begin
  foreach t in array array['establishments','profiles','admin_members','professionals','service_categories',
    'services','professional_services','business_hours','professional_hours','time_blocks','customers',
    'bookings','booking_items','payments','booking_history','gallery_items']
  loop execute format('alter table %I enable row level security', t); end loop;
end $$;

-- ===== Leitura pública: apenas catálogo =====
create policy pub_read on establishments for select using (is_active);
create policy pub_read on professionals for select using (is_active);
create policy pub_read on service_categories for select using (true);
create policy pub_read on services for select using (is_active);
create policy pub_read on professional_services for select using (true);
create policy pub_read on business_hours for select using (true);
create policy pub_read on professional_hours for select using (true);
create policy pub_read on gallery_items for select using (true);

-- ===== Admin: somente o estabelecimento ao qual está vinculado =====
do $$
declare t text;
begin
  foreach t in array array['establishments','professionals','service_categories','services','business_hours',
    'time_blocks','customers','bookings','payments','gallery_items']
  loop
    execute format($f$create policy admin_all on %I for all
      using (is_admin_of(%s)) with check (is_admin_of(%s))$f$,
      t, case when t='establishments' then 'id' else 'establishment_id' end,
         case when t='establishments' then 'id' else 'establishment_id' end);
  end loop;
end $$;

create policy admin_all on professional_services for all
  using (exists (select 1 from professionals p where p.id = professional_id and is_admin_of(p.establishment_id)))
  with check (exists (select 1 from professionals p where p.id = professional_id and is_admin_of(p.establishment_id)));
create policy admin_all on professional_hours for all
  using (exists (select 1 from professionals p where p.id = professional_id and is_admin_of(p.establishment_id)))
  with check (exists (select 1 from professionals p where p.id = professional_id and is_admin_of(p.establishment_id)));
create policy admin_all on booking_items for all
  using (exists (select 1 from bookings b where b.id = booking_id and is_admin_of(b.establishment_id)))
  with check (exists (select 1 from bookings b where b.id = booking_id and is_admin_of(b.establishment_id)));
create policy admin_read on booking_history for select using (is_admin_of(establishment_id));
create policy own_members on admin_members for select using (user_id = auth.uid());

-- ===== Perfil: cada usuário só vê/edita o próprio =====
create policy own_profile on profiles for all using (id = auth.uid()) with check (id = auth.uid());

-- ===== Cliente logado: só leitura dos próprios dados (NUNCA update/delete) =====
create policy own_customer on customers for select using (user_id = auth.uid());
create policy own_bookings on bookings for select
  using (exists (select 1 from customers c where c.id = customer_id and c.user_id = auth.uid()));
create policy own_items on booking_items for select
  using (exists (select 1 from bookings b join customers c on c.id = b.customer_id
                 where b.id = booking_id and c.user_id = auth.uid()));

-- Não há policy de INSERT para o público em bookings/customers: reservas serão criadas
-- somente pela função create_booking() (security definer), na Fase 2.
-- Cancelamento: só admin (policy admin_all). Cliente não tem UPDATE/DELETE.
