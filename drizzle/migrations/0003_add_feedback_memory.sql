CREATE TABLE public.feedback_memories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  text text NOT NULL,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.feedback_memories TO authenticated;
GRANT ALL ON public.feedback_memories TO service_role;
ALTER TABLE public.feedback_memories ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own feedback" ON public.feedback_memories FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE INDEX feedback_memories_user_idx ON public.feedback_memories(user_id, created_at DESC);