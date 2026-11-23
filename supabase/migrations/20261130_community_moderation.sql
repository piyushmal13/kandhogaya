-- IFXTrades — authenticated community posting, deterministic moderation and moderator controls
-- Migration: 20261130_community_moderation.sql
-- Idempotent. Public SELECT is retained; all message writes are server-mediated.

CREATE TABLE IF NOT EXISTS public.community_user_moderation (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  is_banned BOOLEAN NOT NULL DEFAULT false,
  muted_until TIMESTAMPTZ,
  reason TEXT,
  moderated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_community_user_moderation_banned
  ON public.community_user_moderation (is_banned)
  WHERE is_banned = true;

CREATE INDEX IF NOT EXISTS idx_community_user_moderation_muted
  ON public.community_user_moderation (muted_until)
  WHERE muted_until IS NOT NULL;

ALTER TABLE public.community_user_moderation ENABLE ROW LEVEL SECURITY;

-- Sanctions are private. Only the server-side service role may read or write them.
REVOKE ALL ON TABLE public.community_user_moderation FROM anon, authenticated;
GRANT ALL ON TABLE public.community_user_moderation TO service_role;

-- Browser clients can still read the public room preview, but cannot bypass moderation via direct INSERT.
DROP POLICY IF EXISTS "Authenticated users can insert community messages" ON public.community_chat_messages;
REVOKE INSERT, UPDATE, DELETE ON TABLE public.community_chat_messages FROM anon, authenticated;
GRANT ALL ON TABLE public.community_chat_messages TO service_role;

CREATE OR REPLACE FUNCTION public.enforce_community_chat_moderation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_is_banned BOOLEAN := false;
  v_muted_until TIMESTAMPTZ;
  v_normalized TEXT;
BEGIN
  IF NEW.user_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'COMMUNITY_AUTH_REQUIRED';
  END IF;

  -- Serialize each user's insert decision to prevent concurrent rate-limit races.
  PERFORM pg_advisory_xact_lock(hashtextextended(NEW.user_id::TEXT, 0));

  SELECT moderation.is_banned, moderation.muted_until
    INTO v_is_banned, v_muted_until
    FROM public.community_user_moderation AS moderation
    WHERE moderation.user_id = NEW.user_id;

  IF COALESCE(v_is_banned, false) THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'COMMUNITY_BANNED';
  END IF;

  IF v_muted_until IS NOT NULL AND v_muted_until > now() THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'COMMUNITY_MUTED';
  END IF;

  v_normalized := regexp_replace(regexp_replace(lower(trim(NEW.message_text)), '[^[:alnum:]]+', ' ', 'g'), '\s+', ' ', 'g');

  IF EXISTS (
    SELECT 1
      FROM public.community_chat_messages AS existing
      WHERE existing.user_id = NEW.user_id
        AND existing.created_at >= now() - interval '24 hours'
        AND regexp_replace(regexp_replace(lower(trim(existing.message_text)), '[^[:alnum:]]+', ' ', 'g'), '\s+', ' ', 'g') = v_normalized
  ) THEN
    RAISE EXCEPTION USING ERRCODE = '23505', MESSAGE = 'COMMUNITY_DUPLICATE';
  END IF;

  IF EXISTS (
    SELECT 1
      FROM public.community_chat_messages AS existing
      WHERE existing.user_id = NEW.user_id
        AND existing.created_at >= now() - interval '15 seconds'
  ) THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'COMMUNITY_COOLDOWN';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_community_chat_moderation ON public.community_chat_messages;
CREATE TRIGGER trg_enforce_community_chat_moderation
  BEFORE INSERT ON public.community_chat_messages
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_community_chat_moderation();

COMMENT ON TABLE public.community_user_moderation IS
  'Private sanctions for community posting. No browser role can read or mutate this table.';
COMMENT ON FUNCTION public.enforce_community_chat_moderation() IS
  'Serializes per-user chat inserts and enforces active bans, mutes, duplicate detection and 15-second cooldown.';
