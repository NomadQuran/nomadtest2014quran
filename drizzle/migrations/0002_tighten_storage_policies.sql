DROP POLICY IF EXISTS "Signed-in users can read shared recitation audio" ON storage.objects;
CREATE POLICY "Owners and recipients can read recitation audio" ON storage.objects
FOR SELECT TO authenticated
USING (
  bucket_id = 'recitations' AND (
    (storage.foldername(name))[1] = (auth.uid())::text
    OR EXISTS (
      SELECT 1 FROM public.shared_recitations sr
      WHERE sr.audio_path = storage.objects.name
        AND (
          (sr.target_type = 'friend' AND sr.target_id = auth.uid())
          OR (sr.target_type = 'league' AND public.is_league_member(auth.uid(), sr.target_id))
        )
    )
  )
);
DROP POLICY IF EXISTS "Authenticated users can upload shared ayahs" ON storage.objects;
CREATE POLICY "Users can upload shared ayahs to own folder" ON storage.objects
FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'shared-ayahs' AND (storage.foldername(name))[1] = (auth.uid())::text);