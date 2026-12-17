DROP POLICY IF EXISTS "user_roles_insert_own" ON public.user_roles;
REVOKE ALL PRIVILEGES ON FUNCTION public.mark_order_purchase_event(text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.mark_order_purchase_event(text, text) TO service_role;