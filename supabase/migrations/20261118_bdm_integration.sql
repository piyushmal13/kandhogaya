-- Migration: Admins Manage Users
DROP POLICY IF EXISTS "Admins can update all users" ON public.users;
CREATE POLICY "Admins can update all users" ON public.users
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.users AS admin_user
      WHERE admin_user.id = auth.uid() AND admin_user.role = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.users AS admin_user
      WHERE admin_user.id = auth.uid() AND admin_user.role = 'admin'
    )
  );
