-- =============================================================================
-- SIG-Manut — Migration 014
-- Login por Nome de Usuário, Nome Cadastrado ou E-mail (com senha).
-- Mantém o formulário público de QR Code inalterado.
-- =============================================================================

-- 1. Coluna username em public.profiles + índice único case-insensitive
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS username text;

CREATE UNIQUE INDEX IF NOT EXISTS idx_profiles_username_lower
  ON public.profiles (lower(username))
  WHERE username IS NOT NULL AND trim(username) <> '';

-- 2. Função auxiliar de normalização (minúsculas + sem acentos PT-BR)
CREATE OR REPLACE FUNCTION public.normalize_login_key(p_text text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT regexp_replace(
    trim(
      translate(
        lower(COALESCE(p_text, '')),
        'áàâãäéèêëíìîïóòôõöúùûüçñ',
        'aaaaaeeeeiiiiooooouuuucn'
      )
    ),
    '\s+',
    ' ',
    'g'
  );
$$;

-- 3. Backfill idempotente de username para usuários existentes (ex.: Luis André -> luis.andre)
DO $$
DECLARE
  r record;
  v_base text;
  v_candidate text;
  v_n integer;
BEGIN
  FOR r IN
    SELECT id, nome
      FROM public.profiles
     WHERE username IS NULL OR trim(username) = ''
     ORDER BY created_at NULLS LAST, nome, id
  LOOP
    v_base := regexp_replace(public.normalize_login_key(r.nome), '[^a-z0-9]+', '.', 'g');
    v_base := trim(both '.' from v_base);
    IF v_base = '' THEN
      v_base := 'usuario';
    END IF;

    v_candidate := v_base;
    v_n := 2;
    WHILE EXISTS (
      SELECT 1 FROM public.profiles
       WHERE id <> r.id AND lower(username) = lower(v_candidate)
    ) LOOP
      v_candidate := v_base || v_n::text;
      v_n := v_n + 1;
    END LOOP;

    UPDATE public.profiles SET username = v_candidate WHERE id = r.id;
  END LOOP;
END;
$$;

-- 4. RPC pública resolve_login_email(p_identifier) — match EXATO apenas em perfis ativos
CREATE OR REPLACE FUNCTION public.resolve_login_email(p_identifier text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_raw text;
  v_key text;
  v_matches text[];
  v_count integer;
BEGIN
  v_raw := trim(COALESCE(p_identifier, ''));
  IF v_raw = '' THEN
    RETURN jsonb_build_object('status', 'not_found');
  END IF;

  -- Se já informou e-mail, devolve normalizado sem consultar existência
  IF position('@' in v_raw) > 0 THEN
    RETURN jsonb_build_object('status', 'ok', 'email', lower(v_raw));
  END IF;

  IF length(v_raw) < 2 THEN
    RETURN jsonb_build_object('status', 'not_found');
  END IF;

  v_key := public.normalize_login_key(v_raw);

  -- Prioridade 1: username exato (aceita ponto ou espaço)
  SELECT array_agg(DISTINCT lower(email))
    INTO v_matches
    FROM public.profiles
   WHERE ativo = true
     AND username IS NOT NULL
     AND (
       lower(username) = v_key
       OR replace(lower(username), '.', ' ') = v_key
       OR replace(lower(username), '.', '') = replace(v_key, ' ', '')
     );

  v_count := COALESCE(array_length(v_matches, 1), 0);
  IF v_count = 1 THEN
    RETURN jsonb_build_object('status', 'ok', 'email', v_matches[1]);
  ELSIF v_count > 1 THEN
    RETURN jsonb_build_object('status', 'ambiguous');
  END IF;

  -- Prioridade 2: nome completo normalizado exato
  SELECT array_agg(DISTINCT lower(email))
    INTO v_matches
    FROM public.profiles
   WHERE ativo = true
     AND public.normalize_login_key(nome) = v_key;

  v_count := COALESCE(array_length(v_matches, 1), 0);
  IF v_count = 1 THEN
    RETURN jsonb_build_object('status', 'ok', 'email', v_matches[1]);
  ELSIF v_count > 1 THEN
    RETURN jsonb_build_object('status', 'ambiguous');
  END IF;

  -- Prioridade 3: prefixo antes do @ do e-mail institucional
  SELECT array_agg(DISTINCT lower(email))
    INTO v_matches
    FROM public.profiles
   WHERE ativo = true
     AND lower(split_part(email, '@', 1)) = v_key;

  v_count := COALESCE(array_length(v_matches, 1), 0);
  IF v_count = 1 THEN
    RETURN jsonb_build_object('status', 'ok', 'email', v_matches[1]);
  ELSIF v_count > 1 THEN
    RETURN jsonb_build_object('status', 'ambiguous');
  END IF;

  RETURN jsonb_build_object('status', 'not_found');
END;
$$;

REVOKE ALL ON FUNCTION public.resolve_login_email(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.resolve_login_email(text) TO anon, authenticated;

-- 5. Atualizar admin_create_user e admin_update_user com p_username (sem overloads)
DROP FUNCTION IF EXISTS public.admin_create_user(text, text, text, text, text, text, text, text, boolean, boolean, text);
DROP FUNCTION IF EXISTS public.admin_update_user(uuid, text, text, text, text, text, boolean, text, text, boolean, boolean, text);

CREATE OR REPLACE FUNCTION public.admin_create_user(
  p_nome text,
  p_email text,
  p_nif text,
  p_role text,
  p_setor text DEFAULT NULL,
  p_especialidade text DEFAULT NULL,
  p_password text DEFAULT '',
  p_cargo text DEFAULT NULL,
  p_pode_aprovar_equipamento boolean DEFAULT false,
  p_supervisor_reserva boolean DEFAULT false,
  p_avatar_url text DEFAULT NULL,
  p_username text DEFAULT NULL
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
  v_username text;
  v_base text;
  v_n integer := 2;
  v_uid uuid;
  v_pode_aprovar boolean := false;
  v_sup_reserva boolean := false;
  v_avatar text;
BEGIN
  SELECT role, nome INTO v_caller_role, v_caller_name
  FROM public.profiles
  WHERE id = auth.uid() AND ativo = true;

  IF v_caller_role IS NULL OR (v_caller_role NOT IN ('admin', 'gestao') AND NOT public.is_effective_supervisor()) THEN
    RAISE EXCEPTION 'Acesso negado: seu nível não pode cadastrar usuários.';
  END IF;

  IF p_role NOT IN ('admin', 'gestao', 'supervisor', 'auxiliar', 'limpeza') THEN
    RAISE EXCEPTION 'Nível de acesso inválido.';
  END IF;

  IF v_caller_role = 'gestao' AND p_role = 'admin' THEN
    RAISE EXCEPTION 'Acesso negado: somente Administrador pode cadastrar outro Administrador.';
  END IF;

  IF v_caller_role = 'supervisor' AND p_role IN ('admin', 'gestao') THEN
    RAISE EXCEPTION 'Acesso negado: Supervisão pode cadastrar apenas supervisão, oficiais e limpeza.';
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
  IF length(COALESCE(p_password, '')) < 3 THEN
    RAISE EXCEPTION 'A senha inicial deve ter pelo menos 3 caracteres.';
  END IF;

  IF EXISTS (SELECT 1 FROM auth.users WHERE email = v_email) THEN
    RAISE EXCEPTION 'Já existe um usuário cadastrado com este e-mail.';
  END IF;

  IF p_username IS NOT NULL AND trim(p_username) <> '' THEN
    v_username := trim(both '.' from regexp_replace(public.normalize_login_key(p_username), '[^a-z0-9._-]+', '.', 'g'));
    IF EXISTS (SELECT 1 FROM public.profiles WHERE lower(username) = lower(v_username)) THEN
      RAISE EXCEPTION 'Já existe um usuário cadastrado com este nome de usuário.';
    END IF;
  ELSE
    v_base := trim(both '.' from regexp_replace(public.normalize_login_key(p_nome), '[^a-z0-9]+', '.', 'g'));
    IF v_base = '' THEN v_base := 'usuario'; END IF;
    v_username := v_base;
    WHILE EXISTS (SELECT 1 FROM public.profiles WHERE lower(username) = lower(v_username)) LOOP
      v_username := v_base || v_n::text;
      v_n := v_n + 1;
    END LOOP;
  END IF;

  IF p_role = 'gestao' AND v_caller_role IN ('admin', 'gestao') THEN
    v_pode_aprovar := COALESCE(p_pode_aprovar_equipamento, false);
    v_sup_reserva := COALESCE(p_supervisor_reserva, false);
  END IF;

  v_avatar := NULLIF(trim(COALESCE(p_avatar_url, '')), '');
  v_uid := gen_random_uuid();

  INSERT INTO auth.users (
    instance_id, id, aud, role, email, encrypted_password,
    email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
    created_at, updated_at,
    confirmation_token, email_change, email_change_token_new, recovery_token
  ) VALUES (
    '00000000-0000-0000-0000-000000000000',
    v_uid, 'authenticated', 'authenticated', v_email,
    extensions.crypt(p_password, extensions.gen_salt('bf')),
    now(), '{"provider":"email","providers":["email"]}'::jsonb,
    jsonb_build_object('nome', trim(p_nome), 'nif', trim(p_nif), 'role', p_role, 'cargo', NULLIF(trim(COALESCE(p_cargo, '')), ''), 'username', v_username),
    now(), now(), '', '', '', ''
  );

  INSERT INTO auth.identities (
    id, user_id, identity_data, provider, provider_id,
    last_sign_in_at, created_at, updated_at
  ) VALUES (
    gen_random_uuid(), v_uid,
    jsonb_build_object('sub', v_uid::text, 'email', v_email, 'email_verified', true),
    'email', v_uid::text, now(), now(), now()
  );

  INSERT INTO public.profiles (
    id, nome, username, cargo, email, nif, role, setor, especialidade, ativo,
    pode_aprovar_equipamento, supervisor_reserva, avatar_url
  ) VALUES (
    v_uid, trim(p_nome), v_username, NULLIF(trim(COALESCE(p_cargo, '')), ''), v_email, trim(p_nif), p_role,
    NULLIF(trim(COALESCE(p_setor, '')), ''),
    NULLIF(trim(COALESCE(p_especialidade, '')), ''), true,
    v_pode_aprovar, v_sup_reserva, v_avatar
  );

  INSERT INTO public.audit_logs (actor_id, actor_nome, actor_role, acao, detalhes)
  VALUES (
    auth.uid(),
    COALESCE(v_caller_name, 'Sistema'),
    v_caller_role,
    'USUARIO_CRIADO',
    jsonb_build_object(
      'novo_usuario_id', v_uid,
      'email', v_email,
      'username', v_username,
      'role', p_role,
      'cargo', p_cargo,
      'pode_aprovar_equipamento', v_pode_aprovar,
      'supervisor_reserva', v_sup_reserva
    )
  );

  RETURN jsonb_build_object(
    'id', v_uid,
    'nome', trim(p_nome),
    'username', v_username,
    'cargo', NULLIF(trim(COALESCE(p_cargo, '')), ''),
    'email', v_email,
    'nif', trim(p_nif),
    'role', p_role,
    'ativo', true,
    'pode_aprovar_equipamento', v_pode_aprovar,
    'supervisor_reserva', v_sup_reserva,
    'avatar_url', v_avatar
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
  p_new_password text DEFAULT NULL,
  p_cargo text DEFAULT NULL,
  p_pode_aprovar_equipamento boolean DEFAULT false,
  p_supervisor_reserva boolean DEFAULT false,
  p_avatar_url text DEFAULT NULL,
  p_username text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller_role text;
  v_caller_name text;
  v_target public.profiles%ROWTYPE;
  v_final_role text;
  v_final_ativo boolean;
  v_final_pode_aprovar boolean;
  v_final_sup_reserva boolean;
  v_final_avatar text;
  v_final_username text;
BEGIN
  SELECT role, nome INTO v_caller_role, v_caller_name
  FROM public.profiles
  WHERE id = auth.uid() AND ativo = true;

  IF v_caller_role IS NULL THEN
    RAISE EXCEPTION 'Usuário não autenticado ou inativo.';
  END IF;

  SELECT * INTO v_target FROM public.profiles WHERE id = p_user_id;
  IF v_target.id IS NULL THEN
    RAISE EXCEPTION 'Usuário não encontrado.';
  END IF;

  v_final_pode_aprovar := v_target.pode_aprovar_equipamento;
  v_final_sup_reserva := v_target.supervisor_reserva;

  IF v_caller_role IN ('auxiliar', 'limpeza') THEN
    IF p_user_id <> auth.uid() THEN
      RAISE EXCEPTION 'Acesso negado: você só pode editar suas próprias informações.';
    END IF;
    v_final_role := v_target.role;
    v_final_ativo := true;
  ELSIF v_caller_role = 'supervisor' THEN
    IF p_user_id = auth.uid() THEN
      v_final_role := v_target.role;
      v_final_ativo := v_target.ativo;
    ELSE
      IF v_target.role IN ('admin', 'gestao') OR p_role IN ('admin', 'gestao') THEN
        RAISE EXCEPTION 'Acesso negado: Supervisão gerencia apenas supervisão, oficiais e limpeza.';
      END IF;
      v_final_role := p_role;
      v_final_ativo := COALESCE(p_ativo, true);
    END IF;
  ELSIF v_caller_role = 'gestao' THEN
    IF p_user_id = auth.uid() THEN
      v_final_role := v_target.role;
      v_final_ativo := v_target.ativo;
      v_final_pode_aprovar := v_target.pode_aprovar_equipamento;
      v_final_sup_reserva := v_target.supervisor_reserva;
    ELSE
      IF v_target.role = 'admin' OR p_role = 'admin' THEN
        RAISE EXCEPTION 'Acesso negado: somente Administrador pode interagir com contas Admin.';
      END IF;
      v_final_role := p_role;
      v_final_ativo := COALESCE(p_ativo, true);
      IF v_final_role = 'gestao' THEN
        v_final_pode_aprovar := COALESCE(p_pode_aprovar_equipamento, false);
        v_final_sup_reserva := COALESCE(p_supervisor_reserva, false);
      ELSE
        v_final_pode_aprovar := false;
        v_final_sup_reserva := false;
      END IF;
    END IF;
  ELSIF v_caller_role = 'admin' THEN
    v_final_role := p_role;
    v_final_ativo := COALESCE(p_ativo, true);
    v_final_pode_aprovar := COALESCE(p_pode_aprovar_equipamento, false);
    v_final_sup_reserva := COALESCE(p_supervisor_reserva, false);
  ELSE
    RAISE EXCEPTION 'Acesso negado.';
  END IF;

  IF v_final_role NOT IN ('admin', 'gestao', 'supervisor', 'auxiliar', 'limpeza') THEN
    RAISE EXCEPTION 'Nível de acesso inválido.';
  END IF;
  IF length(trim(COALESCE(p_nome, ''))) < 2 THEN
    RAISE EXCEPTION 'Informe o nome completo do usuário.';
  END IF;
  IF length(trim(COALESCE(p_nif, ''))) < 2 THEN
    RAISE EXCEPTION 'Informe o NIF do usuário.';
  END IF;

  v_final_avatar := CASE
    WHEN p_avatar_url IS NULL THEN v_target.avatar_url
    ELSE NULLIF(trim(p_avatar_url), '')
  END;

  IF p_username IS NULL THEN
    v_final_username := v_target.username;
  ELSIF trim(p_username) = '' THEN
    v_final_username := NULL;
  ELSE
    v_final_username := trim(both '.' from regexp_replace(public.normalize_login_key(p_username), '[^a-z0-9._-]+', '.', 'g'));
    IF EXISTS (
      SELECT 1 FROM public.profiles
       WHERE id <> p_user_id AND lower(username) = lower(v_final_username)
    ) THEN
      RAISE EXCEPTION 'Já existe outro usuário com este nome de usuário.';
    END IF;
  END IF;

  UPDATE public.profiles SET
    nome = trim(p_nome),
    username = v_final_username,
    cargo = NULLIF(trim(COALESCE(p_cargo, '')), ''),
    nif = trim(p_nif),
    role = v_final_role,
    setor = NULLIF(trim(COALESCE(p_setor, '')), ''),
    especialidade = NULLIF(trim(COALESCE(p_especialidade, '')), ''),
    ativo = v_final_ativo,
    pode_aprovar_equipamento = v_final_pode_aprovar,
    supervisor_reserva = v_final_sup_reserva,
    avatar_url = v_final_avatar,
    updated_at = now()
  WHERE id = p_user_id;

  IF p_new_password IS NOT NULL AND length(trim(p_new_password)) > 0 THEN
    IF length(trim(p_new_password)) < 3 THEN
      RAISE EXCEPTION 'A nova senha deve ter pelo menos 3 caracteres.';
    END IF;
    UPDATE auth.users
    SET encrypted_password = extensions.crypt(trim(p_new_password), extensions.gen_salt('bf')),
        updated_at = now()
    WHERE id = p_user_id;
  END IF;

  INSERT INTO public.audit_logs (actor_id, actor_nome, actor_role, acao, detalhes)
  VALUES (
    auth.uid(),
    COALESCE(v_caller_name, 'Sistema'),
    v_caller_role,
    'USUARIO_ATUALIZADO',
    jsonb_build_object(
      'usuario_id', p_user_id,
      'username', v_final_username,
      'role', v_final_role,
      'cargo', p_cargo,
      'ativo', v_final_ativo,
      'pode_aprovar_equipamento', v_final_pode_aprovar,
      'supervisor_reserva', v_final_sup_reserva
    )
  );

  RETURN jsonb_build_object(
    'success', true,
    'id', p_user_id,
    'username', v_final_username,
    'role', v_final_role,
    'ativo', v_final_ativo,
    'pode_aprovar_equipamento', v_final_pode_aprovar,
    'supervisor_reserva', v_final_sup_reserva,
    'avatar_url', v_final_avatar
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.admin_create_user(text, text, text, text, text, text, text, text, boolean, boolean, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_create_user(text, text, text, text, text, text, text, text, boolean, boolean, text, text) TO authenticated;

REVOKE EXECUTE ON FUNCTION public.admin_update_user(uuid, text, text, text, text, text, boolean, text, text, boolean, boolean, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_update_user(uuid, text, text, text, text, text, boolean, text, text, boolean, boolean, text, text) TO authenticated;
