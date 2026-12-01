DROP POLICY "Signed-in users can see owner" ON public.app_owner;
CREATE POLICY "Owner can see their own row" ON public.app_owner FOR SELECT TO authenticated USING (user_id = auth.uid());