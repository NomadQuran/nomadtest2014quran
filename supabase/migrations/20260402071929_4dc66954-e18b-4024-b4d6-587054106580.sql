
INSERT INTO storage.buckets (id, name, public) VALUES ('shared-ayahs', 'shared-ayahs', true)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Anyone can view shared ayahs" ON storage.objects FOR SELECT USING (bucket_id = 'shared-ayahs');
CREATE POLICY "Authenticated users can upload shared ayahs" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'shared-ayahs' AND auth.role() = 'authenticated');
