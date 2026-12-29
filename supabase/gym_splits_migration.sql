-- Optional migration: Dedicated gym_splits table for syncing custom split
-- templates across devices. Logged split sessions already work immediately
-- using the existing `workouts` table (`notes` JSON envelope).

CREATE TABLE IF NOT EXISTS gym_splits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  schedule_json JSONB NOT NULL,
  days_json JSONB NOT NULL,
  is_active BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE gym_splits ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own gym splits" ON gym_splits
  FOR ALL USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
