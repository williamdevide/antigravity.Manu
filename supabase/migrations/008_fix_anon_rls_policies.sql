-- SIG-Manut v3.1.1 — Hotfix de políticas RLS públicas (anon) após revogação de current_user_role()
-- Problema: em 007_security_hardening.sql, EXECUTE em public.current_user_role() foi revogado de PUBLIC/anon.
-- Políticas com roles {public} ou {anon,authenticated} que referenciavam current_user_role() geravam
-- HTTP 401 (42501 permission denied for function current_user_role) no formulário público de QR Code.
-- Solução: separar políticas anon (sem chamadas a current_user_role) e authenticated (com RBAC).

-- 1. environments
DROP POLICY IF EXISTS env_select_public ON public.environments;
DROP POLICY IF EXISTS env_select_public_active ON public.environments;
DROP POLICY IF EXISTS env_select_staff_all ON public.environments;
DROP POLICY IF EXISTS env_write_admin ON public.environments;

CREATE POLICY env_select_public_active
  ON public.environments
  FOR SELECT
  TO anon, authenticated
  USING (ativo = true);

CREATE POLICY env_select_staff_all
  ON public.environments
  FOR SELECT
  TO authenticated
  USING (public.current_user_role() = ANY (ARRAY['supervisor'::text, 'gestao'::text, 'admin'::text]));

CREATE POLICY env_write_admin
  ON public.environments
  FOR ALL
  TO authenticated
  USING (public.current_user_role() = ANY (ARRAY['supervisor'::text, 'admin'::text]))
  WITH CHECK (public.current_user_role() = ANY (ARRAY['supervisor'::text, 'admin'::text]));

-- 2. urgency_tags
DROP POLICY IF EXISTS tags_write_supervisor ON public.urgency_tags;

CREATE POLICY tags_write_supervisor
  ON public.urgency_tags
  FOR ALL
  TO authenticated
  USING (public.current_user_role() = ANY (ARRAY['supervisor'::text, 'admin'::text]))
  WITH CHECK (public.current_user_role() = ANY (ARRAY['supervisor'::text, 'admin'::text]));

-- 3. service_order_photos
DROP POLICY IF EXISTS photos_insert_public_abertura ON public.service_order_photos;
DROP POLICY IF EXISTS photos_insert_anon_abertura ON public.service_order_photos;
DROP POLICY IF EXISTS photos_insert_auth ON public.service_order_photos;

CREATE POLICY photos_insert_anon_abertura
  ON public.service_order_photos
  FOR INSERT
  TO anon
  WITH CHECK (etapa = 'ABERTURA'::text);

CREATE POLICY photos_insert_auth
  ON public.service_order_photos
  FOR INSERT
  TO authenticated
  WITH CHECK (
    (etapa = 'ABERTURA'::text)
    OR (public.current_user_role() = ANY (ARRAY['auxiliar'::text, 'supervisor'::text, 'admin'::text]))
  );
