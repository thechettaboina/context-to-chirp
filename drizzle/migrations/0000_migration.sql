CREATE TABLE public.app_owner (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  user_id uuid NOT NULL UNIQUE,
  paused_reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.app_owner TO authenticated;
GRANT ALL ON public.app_owner TO service_role;
ALTER TABLE public.app_owner ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Signed-in users can see owner" ON public.app_owner FOR SELECT TO authenticated USING (true);

CREATE TABLE public.categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  name text NOT NULL,
  guidance text NOT NULL DEFAULT '',
  sort int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.reference_prompts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  category_id uuid NOT NULL REFERENCES public.categories(id) ON DELETE CASCADE,
  text text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.daily_briefs (
  user_id uuid NOT NULL,
  day date NOT NULL,
  context text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, day)
);
CREATE TABLE public.drafts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  day date NOT NULL,
  category_id uuid REFERENCES public.categories(id) ON DELETE SET NULL,
  category_name text NOT NULL DEFAULT '',
  slot_at timestamptz NOT NULL,
  text text NOT NULL,
  status text NOT NULL DEFAULT 'draft',
  error text,
  tweet_id text,
  posted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX drafts_due_idx ON public.drafts (status, slot_at);
CREATE INDEX drafts_user_day_idx ON public.drafts (user_id, day, slot_at);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.categories, public.reference_prompts, public.daily_briefs, public.drafts TO authenticated;
GRANT ALL ON public.categories, public.reference_prompts, public.daily_briefs, public.drafts TO service_role;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reference_prompts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_briefs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.drafts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own categories" ON public.categories FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own prompts" ON public.reference_prompts FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own briefs" ON public.daily_briefs FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own drafts" ON public.drafts FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);