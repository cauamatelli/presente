\set ON_ERROR_STOP off
-- dados de apoio
insert into auth.users (id,email) values ('aaaaaaaa-0000-0000-0000-000000000001','a@vcruz'),('bbbbbbbb-0000-0000-0000-000000000002','b@clara');
insert into admin_members select 'aaaaaaaa-0000-0000-0000-000000000001', id from establishments where slug='vcruz';
insert into admin_members select 'bbbbbbbb-0000-0000-0000-000000000002', id from establishments where slug='clara';
create temp table t as select
  (select id from establishments where slug='vcruz') v, (select id from establishments where slug='clara') c,
  (select s.id from services s join establishments e on e.id=s.establishment_id where e.slug='vcruz' and s.name='Corte') corte,
  (select s.id from services s join establishments e on e.id=s.establishment_id where e.slug='vcruz' and s.name='Nevou') nevou,
  (select s.id from services s join establishments e on e.id=s.establishment_id where e.slug='clara' and s.name='Natural Beauty') nb;
grant all on t to anon, authenticated;
create temp table d as select (((now() at time zone 'America/Sao_Paulo')::date) + 7) as day;  -- 7 dias à frente
-- garante que o dia testado seja dia útil (seg–sáb)
update d set day = day + 1 where extract(dow from day) = 0;
grant all on d to anon, authenticated;

\echo '--- T1: duração real: corte 30min às 09:00 libera 09:30 ---'
select 'slots_corte_primeiro=' || to_char(min(slot_start) at time zone 'America/Sao_Paulo','HH24:MI') from get_available_slots((select v from t),array[(select corte from t)],(select day from d));
set role anon;
select 'booking1=' || create_booking((select v from t), array[(select corte from t)], ((select day from d)::timestamp + time '09:00') at time zone 'America/Sao_Paulo', 'Cliente Teste','(19) 99999-0001');
reset role;
select 'slot_09:00_ainda_livre=' || exists(select 1 from get_available_slots((select v from t),array[(select corte from t)],(select day from d)) where (slot_start at time zone 'America/Sao_Paulo')::time = '09:00');
select 'slot_09:30_livre=' || exists(select 1 from get_available_slots((select v from t),array[(select corte from t)],(select day from d)) where (slot_start at time zone 'America/Sao_Paulo')::time = '09:30');

\echo '--- T2: serviço de ~1h bloqueia intervalo inteiro (Nevou 62min às 10:00 -> 09:30 não cabe? cabe só até 10:00-> 09:30+62 invade 10:00 ok) ---'
set role anon;
select 'booking2=' || create_booking((select v from t), array[(select nevou from t)], ((select day from d)::timestamp + time '10:00') at time zone 'America/Sao_Paulo', 'Outro Cliente','19988887777');
reset role;
select 'slot_10:30_livre=' || exists(select 1 from get_available_slots((select v from t),array[(select corte from t)],(select day from d)) where (slot_start at time zone 'America/Sao_Paulo')::time = '10:30');
select 'slot_11:00_livre=' || exists(select 1 from get_available_slots((select v from t),array[(select corte from t)],(select day from d)) where (slot_start at time zone 'America/Sao_Paulo')::time = '11:00');

\echo '--- T3: reserva em horário ocupado deve ser recusada ---'
set role anon;
select create_booking((select v from t), array[(select corte from t)], ((select day from d)::timestamp + time '09:00') at time zone 'America/Sao_Paulo', 'Furão','19977776666');
reset role;
\echo '--- T4: horário fora da grade/fora do expediente deve ser recusado ---'
set role anon;
select create_booking((select v from t), array[(select corte from t)], ((select day from d)::timestamp + time '03:00') at time zone 'America/Sao_Paulo', 'Madrugada','19977776666');
reset role;

\echo '--- T5: cliente anônimo NÃO lê bookings/customers/payments ---'
set role anon;
select 'anon_bookings=' || count(*) from bookings;
select 'anon_customers=' || count(*) from customers;
update bookings set status='cancelado';
select 'anon_cancel_afetou=' || (select count(*) from bookings where status='cancelado');
reset role;

\echo '--- T6: admin VCRUZ não vê nem altera dados da Clara ---'
-- cria reserva na Clara
set role anon;
select 'booking_clara=' || create_booking((select c from t), array[(select nb from t)], ((select day from d)::timestamp + time '14:00') at time zone 'America/Sao_Paulo', 'Cliente Clara','19966665555');
reset role;
set role authenticated; set request.jwt.claim.sub = 'aaaaaaaa-0000-0000-0000-000000000001';
select 'adminA_ve_bookings_vcruz=' || count(*) from bookings where establishment_id=(select v from t);
select 'adminA_ve_bookings_clara=' || count(*) from bookings where establishment_id=(select c from t);
update bookings set status='cancelado' where establishment_id=(select c from t);
update services set price_cents = 1 where establishment_id=(select c from t);
reset role; reset request.jwt.claim.sub;
select 'clara_cancelados_pelo_adminA=' || count(*) from bookings where establishment_id=(select c from t) and status='cancelado';
select 'clara_precos_alterados=' || count(*) from services where establishment_id=(select c from t) and price_cents=1;

\echo '--- T7: admin cancela -> horário liberado, auditoria registra quem/quando ---'
set role authenticated; set request.jwt.claim.sub = 'aaaaaaaa-0000-0000-0000-000000000001';
update bookings set status='cancelado' where establishment_id=(select v from t) and starts_at = ((select day from d)::timestamp + time '09:00') at time zone 'America/Sao_Paulo';
reset role; reset request.jwt.claim.sub;
select 'cancelled_by_ok=' || (cancelled_by = 'aaaaaaaa-0000-0000-0000-000000000001' and cancelled_at is not null) from bookings where status='cancelado' and establishment_id=(select v from t);
select 'historico=' || string_agg(action, ',' order by id) from booking_history where establishment_id=(select v from t);
select 'slot_09:00_liberado=' || exists(select 1 from get_available_slots((select v from t),array[(select corte from t)],(select day from d)) where (slot_start at time zone 'America/Sao_Paulo')::time = '09:00');

\echo '--- T8: Clara cobra sinal; pagamento nasce aguardando ---'
select 'pagamento_clara=' || status || '/' || amount_cents from payments;
\echo '--- T9: lookup exige código + telefone corretos ---'
select 'lookup_ok=' || (lookup_booking((select id from bookings where establishment_id=(select c from t)), '(19) 96666-5555') is not null);
select 'lookup_tel_errado=' || (lookup_booking((select id from bookings where establishment_id=(select c from t)), '19900000000') is null);
