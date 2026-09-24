CREATE POLICY "Users can upload their own shared recitation audio"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'recitations'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

CREATE POLICY "Signed-in users can read shared recitation audio"
ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'recitations');

CREATE POLICY "Users can delete their own shared recitation audio"
ON storage.objects FOR DELETE TO authenticated
USING (
  bucket_id = 'recitations'
  AND (storage.foldername(name))[1] = auth.uid()::text
);