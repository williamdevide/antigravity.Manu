-- =============================================================================
-- SIG-Manu v2.2 — Hierarquia Admin/Cargos, Realtime Completo e Módulo Limpeza
-- Escola SENAI de Ourinhos (7.94)
-- Conformidade: PSI v.05 & LGPD (Lei nº 13.709/2018)
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. EXPANDIR CHECK CONSTRAINT DE PROFILES.ROLE (INCLUI 'limpeza')
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_role_check;
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_role_check
  CHECK (role IN ('admin', 'gestao', 'supervisor', 'auxiliar', 'limpeza'));

-- 2. TABELA DE DEFINIÇÕES DE CARGOS (CRUD EXCLUSIVO DO ADMIN)
CREATE TABLE IF NOT EXISTS public.role_definitions (
  code text PRIMARY KEY,
  display_name text NOT NULL,
  description text,
  cor_hex text NOT NULL DEFAULT '#475569',
  hierarchy_level integer NOT NULL DEFAULT 10,
  is_system boolean NOT NULL DEFAULT false,
  ativo boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.role_definitions (code, display_name, description, cor_hex, hierarchy_level, is_system, ativo)
VALUES
  ('admin', 'Administrador', 'Acesso total ao sistema, gestão de cargos e todos os usuários.', '#111827', 100, true, true),
  ('gestao', 'Gestão', 'Visão estratégica, indicadores, gestão de gestão, supervisão, auxiliares e limpeza.', '#059669', 80, true, true),
  ('supervisor', 'Supervisor', 'Triagem, urgência, aprovação de O.S., gestão de supervisão, auxiliares e limpeza.', '#b01020', 60, true, true),
  ('auxiliar', 'Auxiliar de Manutenção', 'Execução de O.S. designadas, apontamento manual de HHT e fotos (visão mobile-first).', '#004B8D', 40, true, true),
  ('limpeza', 'Limpeza', 'Registro de início/fim/cancelamento de limpezas via QR Code por ambiente.', '#0891b2', 40, true, true)
ON CONFLICT (code) DO NOTHING;

DROP TRIGGER IF EXISTS trg_role_definitions_updated_at ON public.role_definitions;
CREATE TRIGGER trg_role_definitions_updated_at
  BEFORE UPDATE ON public.role_definitions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.role_definitions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "roles_select_auth" ON public.role_definitions;
CREATE POLICY "roles_select_auth" ON public.role_definitions
  FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "roles_write_admin" ON public.role_definitions;
CREATE POLICY "roles_write_admin" ON public.role_definitions
  FOR ALL TO authenticated
  USING (public.current_user_role() = 'admin')
  WITH CHECK (public.current_user_role() = 'admin');

-- 3. RLS DE PROFILES COM HIERARQUIA ESTRITA
DROP POLICY IF EXISTS "profiles_select_auth" ON public.profiles;
DROP POLICY IF EXISTS "profiles_select_hierarchy" ON public.profiles;
CREATE POLICY "profiles_select_hierarchy" ON public.profiles
  FOR SELECT TO authenticated
  USING (
    id = auth.uid()
    OR public.current_user_role() = 'admin'
    OR (public.current_user_role() = 'gestao' AND role IN ('gestao', 'supervisor', 'auxiliar', 'limpeza'))
    OR (public.current_user_role() = 'supervisor' AND role IN ('supervisor', 'auxiliar', 'limpeza'))
  );

DROP POLICY IF EXISTS "profiles_update_admin" ON public.profiles;
DROP POLICY IF EXISTS "profiles_update_hierarchy" ON public.profiles;
CREATE POLICY "profiles_update_hierarchy" ON public.profiles
  FOR UPDATE TO authenticated
  USING (
    id = auth.uid()
    OR public.current_user_role() = 'admin'
    OR (public.current_user_role() = 'gestao' AND role IN ('gestao', 'supervisor', 'auxiliar', 'limpeza'))
    OR (public.current_user_role() = 'supervisor' AND role IN ('supervisor', 'auxiliar', 'limpeza'))
  )
  WITH CHECK (
    id = auth.uid()
    OR public.current_user_role() = 'admin'
    OR (public.current_user_role() = 'gestao' AND role IN ('gestao', 'supervisor', 'auxiliar', 'limpeza'))
    OR (public.current_user_role() = 'supervisor' AND role IN ('supervisor', 'auxiliar', 'limpeza'))
  );

-- 4. RPCs ADMINISTRATIVAS DE USUÁRIOS (MATRIZ ESTRITA)
CREATE OR REPLACE FUNCTION public.admin_create_user(
  p_nome text,
  p_email text,
  p_nif text,
  p_role text,
  p_setor text DEFAULT NULL,
  p_especialidade text DEFAULT NULL,
  p_password text DEFAULT ''
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller_role text;
  v_caller_name text;
  v_email text;
  v_uid uuid;
BEGIN
  SELECT role, nome INTO v_caller_role, v_caller_name
  FROM public.profiles
  WHERE id = auth.uid() AND ativo = true;

  IF v_caller_role IS NULL OR v_caller_role NOT IN ('admin', 'gestao', 'supervisor') THEN
    RAISE EXCEPTION 'Acesso negado: seu perfil não pode cadastrar usuários.';
  END IF;

  IF p_role NOT IN ('admin', 'gestao', 'supervisor', 'auxiliar', 'limpeza') THEN
    RAISE EXCEPTION 'Perfil inválido.';
  END IF;

  IF v_caller_role = 'gestao' AND p_role = 'admin' THEN
    RAISE EXCEPTION 'Acesso negado: somente Administrador pode cadastrar outro Administrador.';
  END IF;

  IF v_caller_role = 'supervisor' AND p_role IN ('admin', 'gestao') THEN
    RAISE EXCEPTION 'Acesso negado: Supervisão pode cadastrar apenas supervisão, auxiliares e limpeza.';
  END IF;

  v_email := lower(trim(COALESCE(p_email, '')));
  IF length(trim(COALESCE(p_nome, ''))) < 2 THEN
    RAISE EXCEPTION 'Informe o nome completo do usuário.';
  END IF;
  IF v_email = '' OR v_email NOT LIKE '%@%' THEN
    RAISE EXCEPTION 'Informe um e-mail válido.';
  END IF;
  IF length(trim(COALESCE(p_nif, ''))) < 2 THEN
    RAISE EXCEPTION 'Informe o NIF do usuário.';
  END IF;
  IF length(COALESCE(p_password, '')) < 6 THEN
    RAISE EXCEPTION 'A senha inicial deve ter pelo menos 6 caracteres.';
  END IF;

  IF EXISTS (SELECT 1 FROM auth.users WHERE email = v_email) THEN
    RAISE EXCEPTION 'Já existe um usuário cadastrado com este e-mail.';
  END IF;

  v_uid := gen_random_uuid();

  INSERT INTO auth.users (
    instance_id, id, aud, role, email, encrypted_password,
    email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
    created_at, updated_at,
    confirmation_token, email_change, email_change_token_new, recovery_token
  ) VALUES (
    '00000000-0000-0000-0000-000000000000',
    v_uid,
    'authenticated',
    'authenticated',
    v_email,
    extensions.crypt(p_password, extensions.gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    jsonb_build_object('nome', trim(p_nome), 'nif', trim(p_nif), 'role', p_role),
    now(), now(), '', '', '', ''
  );

  INSERT INTO auth.identities (
    id, user_id, identity_data, provider, provider_id,
    last_sign_in_at, created_at, updated_at
  ) VALUES (
    gen_random_uuid(),
    v_uid,
    jsonb_build_object('sub', v_uid::text, 'email', v_email, 'email_verified', true),
    'email',
    v_uid::text,
    now(), now(), now()
  );

  INSERT INTO public.profiles (
    id, nome, email, nif, role, setor, especialidade, ativo
  ) VALUES (
    v_uid,
    trim(p_nome),
    v_email,
    trim(p_nif),
    p_role,
    NULLIF(trim(COALESCE(p_setor, '')), ''),
    NULLIF(trim(COALESCE(p_especialidade, '')), ''),
    true
  );

  INSERT INTO public.audit_logs (
    actor_id, actor_nome, actor_role, acao, detalhes
  ) VALUES (
    auth.uid(),
    COALESCE(v_caller_name, 'Sistema'),
    v_caller_role,
    'USUARIO_CRIADO',
    jsonb_build_object('novo_usuario_id', v_uid, 'email', v_email, 'role', p_role)
  );

  RETURN jsonb_build_object(
    'id', v_uid,
    'nome', trim(p_nome),
    'email', v_email,
    'nif', trim(p_nif),
    'role', p_role,
    'setor', NULLIF(trim(COALESCE(p_setor, '')), ''),
    'especialidade', NULLIF(trim(COALESCE(p_especialidade, '')), ''),
    'ativo', true
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_update_user(
  p_user_id uuid,
  p_nome text,
  p_nif text,
  p_role text,
  p_setor text DEFAULT NULL,
  p_especialidade text DEFAULT NULL,
  p_ativo boolean DEFAULT true,
  p_new_password text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller_role text;
  v_caller_name text;
  v_target_role text;
  v_final_role text;
  v_final_ativo boolean;
BEGIN
  SELECT role, nome INTO v_caller_role, v_caller_name
  FROM public.profiles
  WHERE id = auth.uid() AND ativo = true;

  IF v_caller_role IS NULL THEN
    RAISE EXCEPTION 'Usuário não autenticado ou inativo.';
  END IF;

  SELECT role INTO v_target_role FROM public.profiles WHERE id = p_user_id;
  IF v_target_role IS NULL THEN
    RAISE EXCEPTION 'Usuário não encontrado.';
  END IF;

  -- Auxiliar e Limpeza só podem editar o próprio perfil (sem trocar cargo nem status)
  IF v_caller_role IN ('auxiliar', 'limpeza') THEN
    IF p_user_id <> auth.uid() THEN
      RAISE EXCEPTION 'Acesso negado: você só pode editar suas próprias informações.';
    END IF;
    v_final_role := v_target_role;
    v_final_ativo := true;
  ELSIF v_caller_role = 'supervisor' THEN
    IF v_target_role IN ('admin', 'gestao') OR p_role IN ('admin', 'gestao') THEN
      RAISE EXCEPTION 'Acesso negado: Supervisão gerencia apenas supervisão, auxiliares e limpeza.';
    END IF;
    v_final_role := p_role;
    v_final_ativo := COALESCE(p_ativo, true);
  ELSIF v_caller_role = 'gestao' THEN
    IF v_target_role = 'admin' OR p_role = 'admin' THEN
      RAISE EXCEPTION 'Acesso negado: somente Administrador pode interagir com contas Admin.';
    END IF;
    v_final_role := p_role;
    v_final_ativo := COALESCE(p_ativo, true);
  ELSIF v_caller_role = 'admin' THEN
    v_final_role := p_role;
    v_final_ativo := COALESCE(p_ativo, true);
  ELSE
    RAISE EXCEPTION 'Acesso negado.';
  END IF;

  IF v_final_role NOT IN ('admin', 'gestao', 'supervisor', 'auxiliar', 'limpeza') THEN
    RAISE EXCEPTION 'Perfil inválido.';
  END IF;

  IF length(trim(COALESCE(p_nome, ''))) < 2 THEN
    RAISE EXCEPTION 'Informe o nome completo do usuário.';
  END IF;
  IF length(trim(COALESCE(p_nif, ''))) < 2 THEN
    RAISE EXCEPTION 'Informe o NIF do usuário.';
  END IF;

  UPDATE public.profiles SET
    nome = trim(p_nome),
    nif = trim(p_nif),
    role = v_final_role,
    setor = NULLIF(trim(COALESCE(p_setor, '')), ''),
    especialidade = NULLIF(trim(COALESCE(p_especialidade, '')), ''),
    ativo = v_final_ativo,
    updated_at = now()
  WHERE id = p_user_id;

  IF p_new_password IS NOT NULL AND length(trim(p_new_password)) > 0 THEN
    IF length(trim(p_new_password)) < 6 THEN
      RAISE EXCEPTION 'A nova senha deve ter pelo menos 6 caracteres.';
    END IF;
    UPDATE auth.users
    SET encrypted_password = extensions.crypt(trim(p_new_password), extensions.gen_salt('bf')),
        updated_at = now()
    WHERE id = p_user_id;
  END IF;

  INSERT INTO public.audit_logs (
    actor_id, actor_nome, actor_role, acao, detalhes
  ) VALUES (
    auth.uid(),
    COALESCE(v_caller_name, 'Sistema'),
    v_caller_role,
    'USUARIO_ATUALIZADO',
    jsonb_build_object(
      'usuario_id', p_user_id,
      'role', v_final_role,
      'ativo', v_final_ativo,
      'senha_alterada', (p_new_password IS NOT NULL AND length(trim(p_new_password)) > 0)
    )
  );

  RETURN jsonb_build_object('success', true, 'id', p_user_id, 'role', v_final_role, 'ativo', v_final_ativo);
END;
$$;

-- 5. TABELA DE REGISTRO DE LIMPEZAS (MÓDULO LIMPEZA VIA QR CODE)
CREATE TABLE IF NOT EXISTS public.cleaning_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  environment_id uuid REFERENCES public.environments(id) ON DELETE SET NULL,
  environment_codigo text NOT NULL,
  environment_nome text NOT NULL,
  environment_bloco text NOT NULL,
  environment_setor text NOT NULL,
  profissional_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  profissional_nome text NOT NULL,
  profissional_nif text NOT NULL,
  status text NOT NULL DEFAULT 'em_andamento' CHECK (status IN ('em_andamento', 'concluida', 'cancelada')),
  iniciado_em timestamptz NOT NULL DEFAULT now(),
  finalizado_em timestamptz,
  cancelado_em timestamptz,
  motivo_cancelamento text,
  duracao_minutos numeric(8,2) GENERATED ALWAYS AS (
    CASE
      WHEN finalizado_em IS NOT NULL THEN ROUND((EXTRACT(EPOCH FROM (finalizado_em - iniciado_em)) / 60.0)::numeric, 2)
      ELSE NULL
    END
  ) STORED,
  observacao text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_cleaning_logs_env ON public.cleaning_logs(environment_id);
CREATE INDEX IF NOT EXISTS idx_cleaning_logs_prof ON public.cleaning_logs(profissional_id);
CREATE INDEX IF NOT EXISTS idx_cleaning_logs_status ON public.cleaning_logs(status);
CREATE INDEX IF NOT EXISTS idx_cleaning_logs_iniciado ON public.cleaning_logs(iniciado_em DESC);

ALTER TABLE public.cleaning_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "cleaning_select_policy" ON public.cleaning_logs;
CREATE POLICY "cleaning_select_policy" ON public.cleaning_logs
  FOR SELECT TO authenticated
  USING (
    public.current_user_role() IN ('admin', 'gestao', 'supervisor')
    OR profissional_id = auth.uid()
  );

DROP POLICY IF EXISTS "cleaning_insert_policy" ON public.cleaning_logs;
CREATE POLICY "cleaning_insert_policy" ON public.cleaning_logs
  FOR INSERT TO authenticated
  WITH CHECK (
    public.current_user_role() IN ('limpeza', 'admin')
    AND profissional_id = auth.uid()
  );

DROP POLICY IF EXISTS "cleaning_update_policy" ON public.cleaning_logs;
CREATE POLICY "cleaning_update_policy" ON public.cleaning_logs
  FOR UPDATE TO authenticated
  USING (
    (profissional_id = auth.uid() AND status = 'em_andamento')
    OR public.current_user_role() = 'admin'
  )
  WITH CHECK (
    (profissional_id = auth.uid() AND status IN ('concluida', 'cancelada'))
    OR public.current_user_role() = 'admin'
  );

-- 6. REALTIME COMPLETO EM TODAS AS TABELAS (ATUALIZAÇÃO AUTOMÁTICA SEM F5)
DO $$
DECLARE
  v_table text;
  v_tables text[] := ARRAY[
    'profiles',
    'environments',
    'urgency_tags',
    'service_orders',
    'service_order_assignees',
    'service_order_photos',
    'service_order_materials',
    'work_logs',
    'in_app_notifications',
    'role_definitions',
    'cleaning_logs'
  ];
BEGIN
  FOREACH v_table IN ARRAY v_tables LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = v_table
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', v_table);
    END IF;
  END LOOP;
END $$;
