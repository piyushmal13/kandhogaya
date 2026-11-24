CREATE TABLE IF NOT EXISTS public.broker_research_profiles (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(), brand_name TEXT NOT NULL, legal_entity_name TEXT, website_url TEXT,
 jurisdictions TEXT[] NOT NULL DEFAULT '{}', entity_type TEXT,
 verification_status TEXT NOT NULL DEFAULT 'unverified' CHECK (verification_status IN ('verified','unverified','review_required','not_found','warning')),
 visibility TEXT NOT NULL DEFAULT 'draft' CHECK (visibility IN ('draft','published','withdrawn')),
 source_name TEXT, source_url TEXT, source_checked_at TIMESTAMPTZ, summary TEXT,
 created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.broker_regulatory_records (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(), broker_profile_id UUID NOT NULL REFERENCES public.broker_research_profiles(id) ON DELETE CASCADE,
 regulator_name TEXT NOT NULL, jurisdiction TEXT NOT NULL, licence_reference TEXT, licence_type TEXT,
 verification_status TEXT NOT NULL DEFAULT 'unknown' CHECK (verification_status IN ('verified','pending','not_found','expired','suspended','revoked','unknown')),
 official_register_url TEXT, evidence_url TEXT, checked_at TIMESTAMPTZ, notes TEXT,
 created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS broker_research_profiles_visibility_name_idx ON public.broker_research_profiles (visibility,brand_name);
CREATE INDEX IF NOT EXISTS broker_regulatory_records_profile_idx ON public.broker_regulatory_records (broker_profile_id);
ALTER TABLE public.broker_research_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.broker_regulatory_records ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read published broker research profiles" ON public.broker_research_profiles FOR SELECT TO anon,authenticated USING (visibility='published');
CREATE POLICY "Admins manage broker research profiles" ON public.broker_research_profiles FOR ALL TO authenticated USING (EXISTS(SELECT 1 FROM public.users WHERE id=auth.uid() AND role='admin')) WITH CHECK (EXISTS(SELECT 1 FROM public.users WHERE id=auth.uid() AND role='admin'));
CREATE POLICY "Public read regulatory records for published profiles" ON public.broker_regulatory_records FOR SELECT TO anon,authenticated USING (EXISTS(SELECT 1 FROM public.broker_research_profiles p WHERE p.id=broker_profile_id AND p.visibility='published'));
CREATE POLICY "Admins manage broker regulatory records" ON public.broker_regulatory_records FOR ALL TO authenticated USING (EXISTS(SELECT 1 FROM public.users WHERE id=auth.uid() AND role='admin')) WITH CHECK (EXISTS(SELECT 1 FROM public.users WHERE id=auth.uid() AND role='admin'));
