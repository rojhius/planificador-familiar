CREATE TABLE public.family_allowed_emails (email text PRIMARY KEY);
INSERT INTO public.family_allowed_emails (email) VALUES ('adulto1@example.com'), ('adulto2@example.com');
GRANT ALL ON public.family_allowed_emails TO service_role;
ALTER TABLE public.family_allowed_emails ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.is_family()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.family_allowed_emails WHERE email = lower(auth.jwt() ->> 'email'));
$$;
GRANT EXECUTE ON FUNCTION public.is_family() TO authenticated;

CREATE OR REPLACE FUNCTION public.block_non_family_signup()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.family_allowed_emails WHERE email = lower(NEW.email)) THEN
    RAISE EXCEPTION 'Este correo no tiene acceso a la app familiar';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER block_non_family_signup BEFORE INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.block_non_family_signup();

CREATE TABLE public.activities (
  id text PRIMARY KEY,
  data jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.activities TO authenticated;
GRANT ALL ON public.activities TO service_role;
ALTER TABLE public.activities ENABLE ROW LEVEL SECURITY;
CREATE POLICY "family read" ON public.activities FOR SELECT TO authenticated USING (public.is_family());
CREATE POLICY "family insert" ON public.activities FOR INSERT TO authenticated WITH CHECK (public.is_family());
CREATE POLICY "family update" ON public.activities FOR UPDATE TO authenticated USING (public.is_family()) WITH CHECK (public.is_family());
CREATE POLICY "family delete" ON public.activities FOR DELETE TO authenticated USING (public.is_family());
ALTER PUBLICATION supabase_realtime ADD TABLE public.activities;