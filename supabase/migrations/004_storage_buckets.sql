insert into storage.buckets (id, name, public) values ('media', 'media', true) on conflict do nothing;
-- Leitura pública; escrita somente por admin, na pasta do próprio estabelecimento: media/<establishment_id>/arquivo
create policy media_read on storage.objects for select using (bucket_id = 'media');
create policy media_write on storage.objects for insert with check (
  bucket_id = 'media' and is_admin_of(((storage.foldername(name))[1])::uuid));
create policy media_update on storage.objects for update using (
  bucket_id = 'media' and is_admin_of(((storage.foldername(name))[1])::uuid));
create policy media_delete on storage.objects for delete using (
  bucket_id = 'media' and is_admin_of(((storage.foldername(name))[1])::uuid));
