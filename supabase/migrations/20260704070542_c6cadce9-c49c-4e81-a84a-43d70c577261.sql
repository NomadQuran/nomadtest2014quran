
CREATE TABLE public.mushaf_annotations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  variant text NOT NULL,
  page integer NOT NULL,
  surah integer NOT NULL,
  ayah integer NOT NULL,
  x real NOT NULL,
  y real NOT NULL,
  width real NOT NULL,
  height real NOT NULL,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX mushaf_annotations_variant_page_idx ON public.mushaf_annotations (variant, page);

GRANT SELECT ON public.mushaf_annotations TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.mushaf_annotations TO authenticated;
GRANT ALL ON public.mushaf_annotations TO service_role;

ALTER TABLE public.mushaf_annotations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view annotations"
ON public.mushaf_annotations FOR SELECT
USING (true);

CREATE POLICY "Admins can insert annotations"
ON public.mushaf_annotations FOR INSERT
TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update annotations"
ON public.mushaf_annotations FOR UPDATE
TO authenticated
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete annotations"
ON public.mushaf_annotations FOR DELETE
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER mushaf_annotations_updated_at
BEFORE UPDATE ON public.mushaf_annotations
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
