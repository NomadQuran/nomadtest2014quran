insert into storage.buckets (id, name, public) values ('arabic-audio', 'arabic-audio', true) on conflict (id) do nothing;

create policy "Public read arabic-audio"
on storage.objects for select
using (bucket_id = 'arabic-audio');