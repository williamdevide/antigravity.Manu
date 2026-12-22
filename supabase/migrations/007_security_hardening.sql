-- =============================================================================
-- SIG-Manut v3.1.0 — Migration 007
-- Security Hardening (P0/P1) + Performance Indexes
-- Nota: mantém política temporária de senha mínima de 3 chars conforme fase de validação.
-- =============================================================================

-- 1. Views seguras (security_invoker + bloqueio anon)
ALTER VIEW public.vw_os_indicadores_gerais SET (security_invoker = true);
ALTER VIEW public.vw_hht_por_auxiliar SET (security_invoker = true);
ALTER VIEW public.vw_os_por_ambiente SET (security_invoker = true);
REVOKE ALL ON public.vw_os_indicadores_gerais FROM anon;
REVOKE ALL ON public.vw_hht_por_auxiliar FROM anon;
REVOKE ALL ON public.vw_os_por_ambiente FROM anon;

-- 2. search_path fixo em funções de trigger
ALTER FUNCTION public.generate_numero_os() SET search_path = public;
ALTER FUNCTION public.set_updated_at() SET search_path = public;

-- 3. Trigger: impede escalação de privilégio em profiles
CREATE OR REPLACE FUNCTION public.guard_profile_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor_role text;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT role INTO v_actor_role FROM public.profiles WHERE id = auth.uid() AND ativo = true;
  IF v_actor_role IS NULL THEN
    RAISE EXCEPTION 'Perfil inativo ou não encontrado.';
  END IF;

  IF v_actor_role = 'admin' THEN
    RETURN NEW;
  END IF;

  -- Ninguém (exceto admin) altera o próprio role ou status ativo
  IF NEW.id = auth.uid() THEN
    IF NEW.role IS DISTINCT FROM OLD.role OR NEW.ativo IS DISTINCT FROM OLD.ativo THEN
      RAISE EXCEPTION 'Não é permitido alterar seu próprio nível de acesso ou status.';
    END IF;
    RETURN NEW;
  END IF;

  IF v_actor_role = 'gestao' THEN
    IF OLD.role = 'admin' OR NEW.role = 'admin' THEN
      RAISE EXCEPTION 'Gestão não pode interagir com o nível admin.';
    END IF;
  ELSIF v_actor_role = 'supervisor' THEN
    IF OLD.role IN ('admin', 'gestao') OR NEW.role IN ('admin', 'gestao') THEN
      RAISE EXCEPTION 'Supervisor não pode interagir com admin ou gestão.';
    END IF;
  ELSE
    RAISE EXCEPTION 'Sem permissão para alterar outro usuário.';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_profile_update ON public.profiles;
CREATE TRIGGER trg_guard_profile_update
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_profile_update();

-- 4. Trigger: impede auxiliar de forjar aprovação/campos de supervisão em service_orders
CREATE OR REPLACE FUNCTION public.guard_service_order_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor_role text;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT role INTO v_actor_role FROM public.profiles WHERE id = auth.uid() AND ativo = true;
  IF v_actor_role IN ('admin', 'supervisor') THEN
    RETURN NEW;
  END IF;

  IF v_actor_role = 'auxiliar' THEN
    IF NEW.numero_os IS DISTINCT FROM OLD.numero_os
       OR NEW.avaliacao_status IS DISTINCT FROM OLD.avaliacao_status
       OR NEW.avaliacao_observacoes IS DISTINCT FROM OLD.avaliacao_observacoes
       OR NEW.aprovado_por IS DISTINCT FROM OLD.aprovado_por
       OR NEW.aprovado_por_nome IS DISTINCT FROM OLD.aprovado_por_nome
       OR NEW.aprovado_por_nif IS DISTINCT FROM OLD.aprovado_por_nif
       OR NEW.aprovado_em IS DISTINCT FROM OLD.aprovado_em
       OR NEW.triado_por IS DISTINCT FROM OLD.triado_por
       OR NEW.triado_em IS DISTINCT FROM OLD.triado_em
       OR NEW.email_abertura_enviado IS DISTINCT FROM OLD.email_abertura_enviado
       OR NEW.email_aprovacao_enviado IS DISTINCT FROM OLD.email_aprovacao_enviado THEN
      RAISE EXCEPTION 'Oficial não tem permissão para alterar campos de triagem, aprovação ou auditoria.';
    END IF;

    IF NEW.status IN ('finalizado', 'cancelado') THEN
      RAISE EXCEPTION 'Apenas o Supervisor pode finalizar ou cancelar uma O.S.';
    END IF;
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'Sem permissão para atualizar Ordens de Serviço.';
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_service_order_update ON public.service_orders;
CREATE TRIGGER trg_guard_service_order_update
  BEFORE UPDATE ON public.service_orders
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_service_order_update();

-- 5. Trigger: sincroniza role real em push_subscriptions (fecha interceptação de pushes admin)
CREATE OR REPLACE FUNCTION public.sync_push_subscription_role()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role text;
BEGIN
  SELECT role INTO v_role FROM public.profiles WHERE id = NEW.profile_id AND ativo = true;
  IF v_role IS NULL THEN
    RAISE EXCEPTION 'Perfil inativo ou inexistente para subscription Web Push.';
  END IF;
  NEW.role := v_role;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_push_subscription_role ON public.push_subscriptions;
CREATE TRIGGER trg_sync_push_subscription_role
  BEFORE INSERT OR UPDATE ON public.push_subscriptions
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_push_subscription_role();

-- 6. Remove overloads legados e revoga EXECUTE de anon/PUBLIC em RPCs sensíveis
DROP FUNCTION IF EXISTS public.admin_create_user(text, text, text, text, text, text, text);
DROP FUNCTION IF EXISTS public.admin_update_user(uuid, text, text, text, text, text, boolean, text);

REVOKE EXECUTE ON FUNCTION public.admin_create_user(text, text, text, text, text, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_create_user(text, text, text, text, text, text, text, text) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.admin_update_user(uuid, text, text, text, text, text, boolean, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_update_user(uuid, text, text, text, text, text, boolean, text, text) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.current_user_role() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.current_user_role() TO authenticated;

REVOKE ALL ON FUNCTION public.get_vapid_public_key() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_vapid_public_key() TO authenticated, anon;

-- 7. Policies mais estritas (sem INSERT anônimo livre + initplan + ativo = true)
-- audit_logs: apenas authenticated
DROP POLICY IF EXISTS "audit_insert_any" ON public.audit_logs;
DROP POLICY IF EXISTS "audit_insert_auth" ON public.audit_logs;
CREATE POLICY "audit_insert_auth" ON public.audit_logs
  FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) IS NOT NULL);

-- in_app_notifications: apenas authenticated (abertura QR usa RPC SECURITY DEFINER)
DROP POLICY IF EXISTS "notif_insert_any" ON public.in_app_notifications;
DROP POLICY IF EXISTS "notif_insert_auth" ON public.in_app_notifications;
CREATE POLICY "notif_insert_auth" ON public.in_app_notifications
  FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) IS NOT NULL);

-- email_dispatch_logs: exige ativo = true
DROP POLICY IF EXISTS "email_logs_staff_read" ON public.email_dispatch_logs;
CREATE POLICY "email_logs_staff_read" ON public.email_dispatch_logs
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (select auth.uid())
        AND p.ativo = true
        AND p.role IN ('admin', 'gestao', 'supervisor')
    )
  );

-- work_logs: escrita restrita a admin/supervisor ou auxiliar designado na O.S.
DROP POLICY IF EXISTS "worklogs_write_exec" ON public.work_logs;
CREATE POLICY "worklogs_insert_exec" ON public.work_logs
  FOR INSERT TO authenticated
  WITH CHECK (
    public.current_user_role() IN ('supervisor', 'admin')
    OR (
      public.current_user_role() = 'auxiliar'
      AND EXISTS (
        SELECT 1 FROM public.service_order_assignees soa
        WHERE soa.service_order_id = work_logs.service_order_id
          AND soa.profile_id = (select auth.uid())
      )
    )
  );
CREATE POLICY "worklogs_update_exec" ON public.work_logs
  FOR UPDATE TO authenticated
  USING (
    public.current_user_role() IN ('supervisor', 'admin')
    OR (
      public.current_user_role() = 'auxiliar'
      AND EXISTS (
        SELECT 1 FROM public.service_order_assignees soa
        WHERE soa.service_order_id = work_logs.service_order_id
          AND soa.profile_id = (select auth.uid())
      )
    )
  )
  WITH CHECK (
    public.current_user_role() IN ('supervisor', 'admin')
    OR (
      public.current_user_role() = 'auxiliar'
      AND EXISTS (
        SELECT 1 FROM public.service_order_assignees soa
        WHERE soa.service_order_id = work_logs.service_order_id
          AND soa.profile_id = (select auth.uid())
      )
    )
  );
CREATE POLICY "worklogs_delete_exec" ON public.work_logs
  FOR DELETE TO authenticated
  USING (
    public.current_user_role() IN ('supervisor', 'admin')
    OR (
      public.current_user_role() = 'auxiliar'
      AND EXISTS (
        SELECT 1 FROM public.service_order_assignees soa
        WHERE soa.service_order_id = work_logs.service_order_id
          AND soa.profile_id = (select auth.uid())
      )
    )
  );

-- service_order_materials: escrita restrita a admin/supervisor ou auxiliar designado
DROP POLICY IF EXISTS "materials_write_exec" ON public.service_order_materials;
CREATE POLICY "materials_insert_exec" ON public.service_order_materials
  FOR INSERT TO authenticated
  WITH CHECK (
    public.current_user_role() IN ('supervisor', 'admin')
    OR (
      public.current_user_role() = 'auxiliar'
      AND EXISTS (
        SELECT 1 FROM public.service_order_assignees soa
        WHERE soa.service_order_id = service_order_materials.service_order_id
          AND soa.profile_id = (select auth.uid())
      )
    )
  );
CREATE POLICY "materials_update_exec" ON public.service_order_materials
  FOR UPDATE TO authenticated
  USING (
    public.current_user_role() IN ('supervisor', 'admin')
    OR (
      public.current_user_role() = 'auxiliar'
      AND EXISTS (
        SELECT 1 FROM public.service_order_assignees soa
        WHERE soa.service_order_id = service_order_materials.service_order_id
          AND soa.profile_id = (select auth.uid())
      )
    )
  );
CREATE POLICY "materials_delete_exec" ON public.service_order_materials
  FOR DELETE TO authenticated
  USING (
    public.current_user_role() IN ('supervisor', 'admin')
  );

-- 8. Índices nas 10 FKs não indexadas (Performance Advisor)
CREATE INDEX IF NOT EXISTS idx_audit_logs_actor_id ON public.audit_logs(actor_id);
CREATE INDEX IF NOT EXISTS idx_email_logs_service_order_id ON public.email_dispatch_logs(service_order_id);
CREATE INDEX IF NOT EXISTS idx_in_app_notif_so_id ON public.in_app_notifications(service_order_id);
CREATE INDEX IF NOT EXISTS idx_in_app_notif_target_profile ON public.in_app_notifications(target_profile_id);
CREATE INDEX IF NOT EXISTS idx_so_assignees_assigned_by ON public.service_order_assignees(assigned_by);
CREATE INDEX IF NOT EXISTS idx_so_assignees_profile_id ON public.service_order_assignees(profile_id);
CREATE INDEX IF NOT EXISTS idx_so_materials_service_order_id ON public.service_order_materials(service_order_id);
CREATE INDEX IF NOT EXISTS idx_so_aprovado_por ON public.service_orders(aprovado_por);
CREATE INDEX IF NOT EXISTS idx_so_execucao_iniciada_por ON public.service_orders(execucao_iniciada_por);
CREATE INDEX IF NOT EXISTS idx_so_triado_por ON public.service_orders(triado_por);
