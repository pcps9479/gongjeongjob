drop policy if exists images_owner_delete on storage.objects;
create policy images_owner_delete on storage.objects for delete to authenticated using (bucket_id = 'images' and owner = auth.uid());