#!/usr/bin/env bash
# Duas reservas SIMULTÂNEAS para o mesmo profissional e horário: exatamente uma deve vencer.
DB=beleza_test; Q="select create_booking(e.id, array[s.id], (((now() at time zone 'America/Sao_Paulo')::date + case when extract(dow from (now() at time zone 'America/Sao_Paulo')::date + 9)=0 then 10 else 9 end)::timestamp + time '15:00') at time zone 'America/Sao_Paulo', '%s', '199990000%s') from establishments e join services s on s.establishment_id=e.id where e.slug='vcruz' and s.name='Corte'"
( psql -d $DB -q -t -A -c "begin; $(printf "$Q" 'Cliente A' 1); select pg_sleep(2); commit;" 2>&1 | sed 's/^/A: /' ) &
sleep 0.7
( psql -d $DB -q -t -A -c "$(printf "$Q" 'Cliente B' 2)" 2>&1 | sed 's/^/B: /' ) &
wait
psql -d $DB -q -t -A -c "select 'reservas_no_horario=' || count(*) from bookings where starts_at = (((now() at time zone 'America/Sao_Paulo')::date + case when extract(dow from (now() at time zone 'America/Sao_Paulo')::date + 9)=0 then 10 else 9 end)::timestamp + time '15:00') at time zone 'America/Sao_Paulo' and status <> 'cancelado'"
