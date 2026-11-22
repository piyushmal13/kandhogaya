-- Public article discussion with mandatory editorial moderation.
-- Clients can submit comments as pending; only approved comments are public.
CREATE TABLE IF NOT EXISTS public.blog_comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_slug TEXT NOT NULL CHECK (char_length(post_slug) BETWEEN 1 AND 180),
  author_name TEXT NOT NULL CHECK (char_length(trim(author_name)) BETWEEN 2 AND 80),
  body TEXT NOT NULL CHECK (char_length(trim(body)) BETWEEN 12 AND 3000),
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'rejected', 'spam')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  moderated_at TIMESTAMPTZ,
  moderated_by UUID
);

ALTER TABLE public.blog_comments ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();
ALTER TABLE public.blog_comments ADD COLUMN IF NOT EXISTS moderated_at TIMESTAMPTZ;
ALTER TABLE public.blog_comments ADD COLUMN IF NOT EXISTS moderated_by UUID;

CREATE INDEX IF NOT EXISTS idx_blog_comments_post_status_created
  ON public.blog_comments (post_slug, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_blog_comments_pending_created
  ON public.blog_comments (created_at DESC) WHERE status = 'pending';

ALTER TABLE public.blog_comments ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.ifx_is_blog_admin()
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.users AS u
    WHERE u.id = auth.uid()
      AND lower(coalesce(u.role, '')) IN ('admin', 'editor', 'superadmin')
  );
$$;

REVOKE ALL ON FUNCTION public.ifx_is_blog_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.ifx_is_blog_admin() TO authenticated;

DROP POLICY IF EXISTS "Public can read approved blog comments" ON public.blog_comments;
CREATE POLICY "Public can read approved blog comments"
  ON public.blog_comments FOR SELECT
  TO anon, authenticated
  USING (status = 'approved');

DROP POLICY IF EXISTS "Blog editors can read all comments" ON public.blog_comments;
CREATE POLICY "Blog editors can read all comments"
  ON public.blog_comments FOR SELECT
  TO authenticated
  USING (public.ifx_is_blog_admin());

DROP POLICY IF EXISTS "Visitors can submit pending blog comments" ON public.blog_comments;
CREATE POLICY "Visitors can submit pending blog comments"
  ON public.blog_comments FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    status = 'pending'
    AND char_length(trim(author_name)) BETWEEN 2 AND 80
    AND char_length(trim(body)) BETWEEN 12 AND 3000
    AND post_slug ~ '^[a-z0-9]+([a-z0-9-]*[a-z0-9])?$'
    AND created_at <= now()
    AND moderated_at IS NULL
    AND moderated_by IS NULL
  );

DROP POLICY IF EXISTS "Blog editors can moderate comments" ON public.blog_comments;
CREATE POLICY "Blog editors can moderate comments"
  ON public.blog_comments FOR UPDATE
  TO authenticated
  USING (public.ifx_is_blog_admin())
  WITH CHECK (public.ifx_is_blog_admin());

GRANT SELECT, INSERT ON public.blog_comments TO anon, authenticated;
GRANT UPDATE ON public.blog_comments TO authenticated;
