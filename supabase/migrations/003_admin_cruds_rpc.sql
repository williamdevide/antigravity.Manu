-- =============================================================================
-- SIG-Manu v2.1 — RPCs Administrativas para CRUD de Usuários (Auth + Profiles)
-- Acesso restrito a usuários autenticados com perfil supervisor/admin.
-- Conformidade: PSI v.05 & LGPD (Lei nº 13.709/2018)
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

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

  IF v_caller_role IS NULL OR v_caller_role NOT IN ('supervisor', 'admin') THEN
    RAISE EXCEPTION 'Acesso negado: apenas supervisores podem cadastrar usuários.';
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
  IF p_role NOT IN ('supervisor', 'auxiliar', 'gestao', 'admin') THEN
    RAISE EXCEPTION 'Perfil inválido.';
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
    now(),
    now(),
    '', '', '', ''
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
    COALESCE(v_caller_name, 'Supervisor'),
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
BEGIN
  SELECT role, nome INTO v_caller_role, v_caller_name
  FROM public.profiles
  WHERE id = auth.uid() AND ativo = true;

  IF v_caller_role IS NULL OR v_caller_role NOT IN ('supervisor', 'admin') THEN
    RAISE EXCEPTION 'Acesso negado: apenas supervisores podem editar usuários.';
  END IF;

  IF length(trim(COALESCE(p_nome, ''))) < 2 THEN
    RAISE EXCEPTION 'Informe o nome completo do usuário.';
  END IF;
  IF length(trim(COALESCE(p_nif, ''))) < 2 THEN
    RAISE EXCEPTION 'Informe o NIF do usuário.';
  END IF;
  IF p_role NOT IN ('supervisor', 'auxiliar', 'gestao', 'admin') THEN
    RAISE EXCEPTION 'Perfil inválido.';
  END IF;

  UPDATE public.profiles SET
    nome = trim(p_nome),
    nif = trim(p_nif),
    role = p_role,
    setor = NULLIF(trim(COALESCE(p_setor, '')), ''),
    especialidade = NULLIF(trim(COALESCE(p_especialidade, '')), ''),
    ativo = COALESCE(p_ativo, true),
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
    COALESCE(v_caller_name, 'Supervisor'),
    v_caller_role,
    'USUARIO_ATUALIZADO',
    jsonb_build_object(
      'usuario_id', p_user_id,
      'role', p_role,
      'ativo', COALESCE(p_ativo, true),
      'senha_alterada', (p_new_password IS NOT NULL AND length(trim(p_new_password)) > 0)
    )
  );

  RETURN jsonb_build_object('success', true, 'id', p_user_id);
END;
$$;

REVOKE ALL ON FUNCTION public.admin_create_user(text, text, text, text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_create_user(text, text, text, text, text, text, text) TO authenticated;

REVOKE ALL ON FUNCTION public.admin_update_user(uuid, text, text, text, text, text, boolean, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_update_user(uuid, text, text, text, text, text, boolean, text) TO authenticated;
