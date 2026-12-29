-- =============================================================================
-- PROPOSED (NOT APPLIED) SUPABASE RLS HARDENING SCRIPT FOR SUPPSYNC
-- Review every statement before running manually in the Supabase SQL Editor.
-- DO NOT run blindly without verifying your live table policies in Dashboard.
-- =============================================================================

-- 0. Inspect current RLS status across all public tables (read-only)
SELECT schemaname, tablename, rowsecurity
FROM pg_tables
WHERE schemaname = 'public'
ORDER BY tablename;

-- Inspect existing policies across public tables (read-only)
SELECT tablename, policyname, cmd, roles, qual, with_check
FROM pg_policies
WHERE schemaname = 'public'
ORDER BY tablename, policyname;

-- =============================================================================
-- 1. CRITICAL: push_subscriptions (currently `for select using (true)` in SQL)
-- Server cron/push route uses SUPABASE_SERVICE_ROLE_KEY, so users only need
-- access to their own rows.
-- =============================================================================
ALTER TABLE IF EXISTS public.push_subscriptions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Push subscriptions readable for reminders" ON public.push_subscriptions;
DROP POLICY IF EXISTS "Users can view own push subscriptions" ON public.push_subscriptions;
CREATE POLICY "Users can view own push subscriptions"
    ON public.push_subscriptions
    FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

-- =============================================================================
-- 2. CONFIRMED LIVE ANON EXPOSURES (returned rows to unauthenticated anon key)
-- =============================================================================

-- 2a. leaderboard_cache (live anon returned 1 row)
ALTER TABLE IF EXISTS public.leaderboard_cache ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can view leaderboard" ON public.leaderboard_cache;
DROP POLICY IF EXISTS "Anyone can view leaderboard" ON public.leaderboard_cache;
DROP POLICY IF EXISTS "Leaderboard is viewable by everyone" ON public.leaderboard_cache;
DROP POLICY IF EXISTS "Authenticated users can view leaderboard" ON public.leaderboard_cache;
CREATE POLICY "Authenticated users can view leaderboard"
    ON public.leaderboard_cache
    FOR SELECT
    TO authenticated
    USING (auth.uid() IS NOT NULL);

-- 2b. challenges (live anon returned 4 rows)
ALTER TABLE IF EXISTS public.challenges ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Challenges are viewable by everyone" ON public.challenges;
DROP POLICY IF EXISTS "Anyone can view challenges" ON public.challenges;
DROP POLICY IF EXISTS "Authenticated users can view challenges" ON public.challenges;
CREATE POLICY "Authenticated users can view challenges"
    ON public.challenges
    FOR SELECT
    TO authenticated
    USING (auth.uid() IS NOT NULL);

-- 2c. challenge_participants (live anon returned 5 rows)
ALTER TABLE IF EXISTS public.challenge_participants ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Participants are viewable by everyone" ON public.challenge_participants;
DROP POLICY IF EXISTS "Anyone can view participants" ON public.challenge_participants;
DROP POLICY IF EXISTS "Authenticated users can view challenge participants" ON public.challenge_participants;
CREATE POLICY "Authenticated users can view challenge participants"
    ON public.challenge_participants
    FOR SELECT
    TO authenticated
    USING (auth.uid() IS NOT NULL);

-- =============================================================================
-- 3. MEDIUM: Social tables with `FOR SELECT USING (true)` in checked-in SQL
-- =============================================================================
ALTER TABLE IF EXISTS public.activities ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Activities are viewable by everyone" ON public.activities;
DROP POLICY IF EXISTS "Anyone can view activities" ON public.activities;
CREATE POLICY "Authenticated users can view activities"
    ON public.activities
    FOR SELECT
    TO authenticated
    USING (auth.uid() IS NOT NULL);

ALTER TABLE IF EXISTS public.follows ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Follows are viewable by everyone" ON public.follows;
DROP POLICY IF EXISTS "Anyone can view follows" ON public.follows;
CREATE POLICY "Authenticated users can view follows"
    ON public.follows
    FOR SELECT
    TO authenticated
    USING (auth.uid() IS NOT NULL);

ALTER TABLE IF EXISTS public.feed_reactions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Reactions are viewable by everyone" ON public.feed_reactions;
CREATE POLICY "Authenticated users can view reactions"
    ON public.feed_reactions
    FOR SELECT
    TO authenticated
    USING (auth.uid() IS NOT NULL);

ALTER TABLE IF EXISTS public.feed_comments ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Comments are viewable by everyone" ON public.feed_comments;
CREATE POLICY "Authenticated users can view comments"
    ON public.feed_comments
    FOR SELECT
    TO authenticated
    USING (auth.uid() IS NOT NULL);

-- =============================================================================
-- 4. HIGH: Squads & squad_members (prevent any signed-in user reading invite codes)
-- Uses a SECURITY DEFINER helper to avoid RLS recursion.
-- =============================================================================
CREATE OR REPLACE FUNCTION public.is_squad_member(target_squad_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.squad_members sm
        WHERE sm.squad_id = target_squad_id
          AND sm.user_id = auth.uid()
    );
$$;

REVOKE ALL ON FUNCTION public.is_squad_member(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_squad_member(uuid) TO authenticated;

ALTER TABLE IF EXISTS public.squads ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.squad_members ENABLE ROW LEVEL SECURITY;

-- Review existing policy names from Section 0 output before dropping them.
-- Example replacement once old broad policies are dropped:
-- DROP POLICY IF EXISTS "squads_select_authenticated" ON public.squads;
-- CREATE POLICY "Squad members can view their squads"
--     ON public.squads FOR SELECT TO authenticated
--     USING (created_by = auth.uid() OR public.is_squad_member(id));
--
-- DROP POLICY IF EXISTS "squad_members_select_authenticated" ON public.squad_members;
-- CREATE POLICY "Squad members can view squad roster"
--     ON public.squad_members FOR SELECT TO authenticated
--     USING (user_id = auth.uid() OR public.is_squad_member(squad_id));

-- NOTE: Join-by-invite-code should be moved to a server-side RPC function
-- (SECURITY DEFINER) that looks up a single squad by exact invite_code and
-- inserts the caller into squad_members without exposing all invite codes.
