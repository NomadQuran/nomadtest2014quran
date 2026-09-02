CREATE TABLE public.qaida_cell_maps (
  page integer PRIMARY KEY,
  cells jsonb NOT NULL DEFAULT '[]'::jsonb,
  updated_by uuid REFERENCES auth.users(id),
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

GRANT SELECT ON public.qaida_cell_maps TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.qaida_cell_maps TO authenticated;
GRANT ALL ON public.qaida_cell_maps TO service_role;

ALTER TABLE public.qaida_cell_maps ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view qaida cell maps"
  ON public.qaida_cell_maps FOR SELECT
  USING (true);

CREATE POLICY "Admins can manage qaida cell maps"
  ON public.qaida_cell_maps FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER update_qaida_cell_maps_updated_at
  BEFORE UPDATE ON public.qaida_cell_maps
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.qaida_page_audio (
  page integer PRIMARY KEY,
  track jsonb,
  slices jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_by uuid REFERENCES auth.users(id),
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

GRANT SELECT ON public.qaida_page_audio TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.qaida_page_audio TO authenticated;
GRANT ALL ON public.qaida_page_audio TO service_role;

ALTER TABLE public.qaida_page_audio ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view qaida page audio"
  ON public.qaida_page_audio FOR SELECT
  USING (true);

CREATE POLICY "Admins can manage qaida page audio"
  ON public.qaida_page_audio FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER update_qaida_page_audio_updated_at
  BEFORE UPDATE ON public.qaida_page_audio
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();