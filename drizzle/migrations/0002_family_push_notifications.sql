CREATE TABLE public.push_devices (token text PRIMARY KEY CHECK (length(token) BETWEEN 20 AND 4096), user_id uuid NOT NULL, updated_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT, INSERT, UPDATE, DELETE ON public.push_devices TO authenticated;
GRANT ALL ON public.push_devices TO service_role;
ALTER TABLE public.push_devices ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_family_devices ON public.push_devices FOR ALL TO authenticated USING (user_id = auth.uid() AND public.is_family()) WITH CHECK (user_id = auth.uid() AND public.is_family());
CREATE TABLE public.push_deliveries (delivery_key text PRIMARY KEY, token text NOT NULL REFERENCES public.push_devices(token) ON DELETE CASCADE, status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','sent','failed')), attempts integer NOT NULL DEFAULT 0, claimed_at timestamptz NOT NULL DEFAULT now(), sent_at timestamptz);
GRANT ALL ON public.push_deliveries TO service_role;
ALTER TABLE public.push_deliveries ENABLE ROW LEVEL SECURITY;
CREATE INDEX push_deliveries_claimed_idx ON public.push_deliveries(claimed_at);