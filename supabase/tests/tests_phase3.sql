\set ON_ERROR_STOP off
create temp table t as select
  (select id from establishments where slug='vcruz') v, (select id from establishments where slug='clara') c,
  (select s.id from services s join establishments e on e.id=s.establishment_id where e.slug='vcruz' and s.name='Corte') corte;
grant all on t to anon, authenticated;
create temp table d as select (((now() at time zone 'America/Sao_Paulo')::date) + 8) as day;
update d set day = day + 1 where extract(dow from day) = 0;
grant all on d to anon, authenticated;
\set A '\'aaaaaaaa-0000-0000-0000-000000000001\''
\set B '\'bbbbbbbb-0000-0000-0000-000000000002\''

\echo '--- P3-1: cupom (10%, 1 uso) ---'
set role authenticated; set request.jwt.claim.sub = :A;
insert into coupons (establishment_id, code, discount_type, discount_value, max_uses) select v, 'PROMO10', 'percent', 10, 1 from t;
reset role; reset request.jwt.claim.sub;
set role anon;
select 'validate=' || validate_coupon((select v from t), 'promo10', 3500)::text;
select 'cupom_lido_por_anon=' || count(*) from coupons;
select 'booking_cupom=' || create_booking((select v from t), array[(select corte from t)], ((select day from d)::timestamp + time '14:00') at time zone 'America/Sao_Paulo', 'Cliente Cupom','19955550001', null, null, 'PROMO10');
reset role;
select 'total_com_desconto=' || total_cents || ' desconto=' || discount_cents from bookings where starts_at = ((select day from d)::timestamp + time '14:00') at time zone 'America/Sao_Paulo' and establishment_id = (select v from t);
set role anon;
select create_booking((select v from t), array[(select corte from t)], ((select day from d)::timestamp + time '15:00') at time zone 'America/Sao_Paulo', 'Cliente Dois','19955550002', null, null, 'PROMO10');   -- esgotado
select create_booking((select v from t), array[(select corte from t)], ((select day from d)::timestamp + time '15:00') at time zone 'America/Sao_Paulo', 'Cliente Dois','19955550002', null, null, 'INEXISTENTE');
reset role;
select 'cupom_usos=' || uses from coupons where code='PROMO10';
select 'reserva_15h_nao_criada=' || not exists(select 1 from bookings where starts_at = ((select day from d)::timestamp + time '15:00') at time zone 'America/Sao_Paulo' and establishment_id=(select v from t));

\echo '--- P3-2: lista de espera ---'
set role anon;
select join_waitlist((select v from t), array[(select corte from t)], (select day from d), 'Espera Teste', '(19) 97777-1111');
select 'anon_le_waitlist=' || count(*) from waitlist;
reset role;
set role authenticated; set request.jwt.claim.sub = :A; select 'adminA_waitlist=' || count(*) from waitlist; reset role; reset request.jwt.claim.sub;
set role authenticated; set request.jwt.claim.sub = :B; select 'adminB_waitlist=' || count(*) from waitlist; reset role; reset request.jwt.claim.sub;

\echo '--- P3-3: avaliações ---'
create temp table bk as select id from bookings where starts_at = ((select day from d)::timestamp + time '14:00') at time zone 'America/Sao_Paulo' and establishment_id=(select v from t);
grant all on bk to anon, authenticated;
set role anon; select submit_review((select id from bk), '19955550001', 5, 'ótimo'); reset role;   -- ainda não concluído
set role authenticated; set request.jwt.claim.sub = :A; update bookings set status='concluido' where id=(select id from bk); reset role; reset request.jwt.claim.sub;
set role anon; select submit_review((select id from bk), '19900000000', 5, 'x'); reset role;           -- telefone errado
set role anon; select submit_review((select id from bk), '19955550001', 5, 'ótimo atendimento'); reset role;
set role anon; select submit_review((select id from bk), '19955550001', 4, 'de novo'); reset role;      -- duplicada
set role anon; select 'anon_ve_avaliacoes=' || count(*) || ' nome=' || min(customer_name) from reviews; reset role;

\echo '--- P3-4: lembretes ---'
create temp table bk2 as select create_booking((select v from t), array[(select corte from t)], ((select day from d)::timestamp + time '16:00') at time zone 'America/Sao_Paulo', 'Cliente Lembrete','19955550003') id;
grant all on bk2 to authenticated;
set role authenticated; set request.jwt.claim.sub = :A; update bookings set status='confirmado' where id=(select id from bk2); reset role; reset request.jwt.claim.sub;
select 'lembrete=' || status || ' 24h_antes=' || (send_at = (select starts_at - interval '24 hours' from bookings where id=(select id from bk2))) from reminders where booking_id=(select id from bk2);
set role authenticated; set request.jwt.claim.sub = :A; update bookings set status='cancelado' where id=(select id from bk2); reset role; reset request.jwt.claim.sub;
select 'lembrete_apos_cancelar=' || status from reminders where booking_id=(select id from bk2);

\echo '--- P3-5: reserva manual e reagendamento (somente admin do próprio estabelecimento) ---'
set role anon; select admin_create_booking((select v from t), array[(select corte from t)], ((select day from d)::timestamp + time '17:00') at time zone 'America/Sao_Paulo', 'Manual','19955550004'); reset role;
set role authenticated; set request.jwt.claim.sub = :B; select admin_create_booking((select v from t), array[(select corte from t)], ((select day from d)::timestamp + time '17:00') at time zone 'America/Sao_Paulo', 'Manual','19955550004'); reset role; reset request.jwt.claim.sub;
set role authenticated; set request.jwt.claim.sub = :A;
select 'admin_manual=' || admin_create_booking((select v from t), array[(select corte from t)], ((select day from d)::timestamp + time '17:00') at time zone 'America/Sao_Paulo', 'Manual','19955550004');
reset role; reset request.jwt.claim.sub;
select 'manual_status=' || status from bookings where starts_at = ((select day from d)::timestamp + time '17:00') at time zone 'America/Sao_Paulo' and establishment_id=(select v from t) and status <> 'cancelado';
create temp table bk3 as select id from bookings where starts_at = ((select day from d)::timestamp + time '17:00') at time zone 'America/Sao_Paulo' and establishment_id=(select v from t) and status <> 'cancelado';
grant all on bk3 to authenticated;
set role authenticated; set request.jwt.claim.sub = :B; select admin_reschedule((select id from bk3), ((select day from d)::timestamp + time '17:30') at time zone 'America/Sao_Paulo'); reset role; reset request.jwt.claim.sub;
set role authenticated; set request.jwt.claim.sub = :A;
select admin_reschedule((select id from bk3), ((select day from d)::timestamp + time '14:00') at time zone 'America/Sao_Paulo');   -- ocupado (cliente do cupom)
select 'reagendar_ok'; select admin_reschedule((select id from bk3), ((select day from d)::timestamp + time '17:30') at time zone 'America/Sao_Paulo');
reset role; reset request.jwt.claim.sub;
select 'novo_horario=' || to_char(starts_at at time zone 'America/Sao_Paulo','HH24:MI') || '-' || to_char(ends_at at time zone 'America/Sao_Paulo','HH24:MI') from bookings where id=(select id from bk3);
select 'historico_reagendamento=' || string_agg(action, ',' order by id) from booking_history where booking_id=(select id from bk3);
