create or replace function log_booking_change() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    insert into booking_history (booking_id, establishment_id, changed_by, action, new_data)
    values (new.id, new.establishment_id, auth.uid(), 'criado', to_jsonb(new));
  elsif tg_op = 'UPDATE' then
    if new.status = 'cancelado' and old.status <> 'cancelado' then
      new.cancelled_by := auth.uid(); new.cancelled_at := now();
    end if;
    insert into booking_history (booking_id, establishment_id, changed_by, action, old_data, new_data)
    values (new.id, new.establishment_id, auth.uid(),
            case when new.status is distinct from old.status then 'status:' || new.status else 'editado' end,
            to_jsonb(old), to_jsonb(new));
  end if;
  return new;
end $$;

create trigger trg_booking_audit_ins after insert on bookings for each row execute function log_booking_change();
create trigger trg_booking_audit_upd before update on bookings for each row execute function log_booking_change();
