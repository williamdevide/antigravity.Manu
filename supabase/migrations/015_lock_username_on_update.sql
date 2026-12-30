-- =============================================================================
-- SIG-Manut — Migration 015
-- Trava nome de usuário (username) e e-mail como definitivos após o cadastro.
-- Apenas a senha pode ser alterada como credencial de acesso na edição.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.admin_update_user(
  p_user_id uuid, p_nome text, p_nif text, p_role text, p_setor text DEFAULT NULL, p_especialidade text DEFAULT NULL,
  p_ativo boolean DEFAULT true, p_new_password text DEFAULT NULL, p_cargo text DEFAULT NULL,
  p_pode_aprovar_equipamento boolean DEFAULT false, p_supervisor_reserva boolean DEFAULT false,
  p_avatar_url text DEFAULT NULL, p_username text DEFAULT NULL
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_caller_role text; v_caller_name text; v_target public.profiles%ROWTYPE;
  v_final_role text; v_final_ativo boolean; v_final_pode_aprovar boolean; v_final_sup_reserva boolean;
  v_final_avatar text; v_final_username text; v_req_username text;
BEGIN
  SELECT role, nome INTO v_caller_role, v_caller_name FROM public.profiles WHERE id = auth.uid() AND ativo = true;
  IF v_caller_role IS NULL THEN RAISE EXCEPTION 'Usuário não autenticado ou inativo.'; END IF;
  SELECT * INTO v_target FROM public.profiles WHERE id = p_user_id;
  IF v_target.id IS NULL THEN RAISE EXCEPTION 'Usuário não encontrado.'; END IF;
  v_final_pode_aprovar := v_target.pode_aprovar_equipamento;
  v_final_sup_reserva := v_target.supervisor_reserva;
  IF v_caller_role IN ('auxiliar', 'limpeza') THEN
    IF p_user_id <> auth.uid() THEN RAISE EXCEPTION 'Acesso negado: você só pode editar suas próprias informações.'; END IF;
    v_final_role := v_target.role; v_final_ativo := true;
  ELSIF v_caller_role = 'supervisor' THEN
    IF p_user_id = auth.uid() THEN v_final_role := v_target.role; v_final_ativo := v_target.ativo;
    ELSE
      IF v_target.role IN ('admin', 'gestao') OR p_role IN ('admin', 'gestao') THEN RAISE EXCEPTION 'Acesso negado: Supervisão gerencia apenas supervisão, oficiais e limpeza.'; END IF;
      v_final_role := p_role; v_final_ativo := COALESCE(p_ativo, true);
    END IF;
  ELSIF v_caller_role = 'gestao' THEN
    IF p_user_id = auth.uid() THEN
      v_final_role := v_target.role; v_final_ativo := v_target.ativo;
      v_final_pode_aprovar := v_target.pode_aprovar_equipamento; v_final_sup_reserva := v_target.supervisor_reserva;
    ELSE
      IF v_target.role = 'admin' OR p_role = 'admin' THEN RAISE EXCEPTION 'Acesso negado: somente Administrador pode interagir com contas Admin.'; END IF;
      v_final_role := p_role; v_final_ativo := COALESCE(p_ativo, true);
      IF v_final_role = 'gestao' THEN v_final_pode_aprovar := COALESCE(p_pode_aprovar_equipamento, false); v_final_sup_reserva := COALESCE(p_supervisor_reserva, false);
      ELSE v_final_pode_aprovar := false; v_final_sup_reserva := false; END IF;
    END IF;
  ELSIF v_caller_role = 'admin' THEN
    v_final_role := p_role; v_final_ativo := COALESCE(p_ativo, true);
    v_final_pode_aprovar := COALESCE(p_pode_aprovar_equipamento, false); v_final_sup_reserva := COALESCE(p_supervisor_reserva, false);
  ELSE RAISE EXCEPTION 'Acesso negado.'; END IF;
  IF v_final_role NOT IN ('admin', 'gestao', 'supervisor', 'auxiliar', 'limpeza') THEN RAISE EXCEPTION 'Nível de acesso inválido.'; END IF;
  IF length(trim(COALESCE(p_nome, ''))) < 2 THEN RAISE EXCEPTION 'Informe o nome completo do usuário.'; END IF;
  IF length(trim(COALESCE(p_nif, ''))) < 2 THEN RAISE EXCEPTION 'Informe o NIF do usuário.'; END IF;
  v_final_avatar := CASE WHEN p_avatar_url IS NULL THEN v_target.avatar_url ELSE NULLIF(trim(p_avatar_url), '') END;

  -- Trava definitiva: username não pode ser alterado após definido no cadastro
  IF v_target.username IS NOT NULL AND trim(v_target.username) <> '' THEN
    v_final_username := v_target.username;
    IF p_username IS NOT NULL THEN
      v_req_username := trim(both '.' from regexp_replace(public.normalize_login_key(p_username), '[^a-z0-9._-]+', '.', 'g'));
      IF v_req_username <> lower(v_target.username) THEN
        RAISE EXCEPTION 'Nome de usuário e e-mail são definitivos após o cadastro.';
      END IF;
    END IF;
  ELSIF p_username IS NOT NULL AND trim(p_username) <> '' THEN
    v_final_username := trim(both '.' from regexp_replace(public.normalize_login_key(p_username), '[^a-z0-9._-]+', '.', 'g'));
    IF EXISTS (SELECT 1 FROM public.profiles WHERE id <> p_user_id AND lower(username) = lower(v_final_username)) THEN
      RAISE EXCEPTION 'Já existe outro usuário com este nome de usuário.';
    END IF;
  ELSE
    v_final_username := NULL;
  END IF;

  UPDATE public.profiles SET nome = trim(p_nome), username = v_final_username, cargo = NULLIF(trim(COALESCE(p_cargo, '')), ''), nif = trim(p_nif), role = v_final_role,
    setor = NULLIF(trim(COALESCE(p_setor, '')), ''), especialidade = NULLIF(trim(COALESCE(p_especialidade, '')), ''), ativo = v_final_ativo,
    pode_aprovar_equipamento = v_final_pode_aprovar, supervisor_reserva = v_final_sup_reserva, avatar_url = v_final_avatar, updated_at = now()
  WHERE id = p_user_id;
  IF p_new_password IS NOT NULL AND length(trim(p_new_password)) > 0 THEN
    IF length(trim(p_new_password)) < 3 THEN RAISE EXCEPTION 'A nova senha deve ter pelo menos 3 caracteres.'; END IF;
    UPDATE auth.users SET encrypted_password = extensions.crypt(trim(p_new_password), extensions.gen_salt('bf')), updated_at = now() WHERE id = p_user_id;
  END IF;
  INSERT INTO public.audit_logs (actor_id, actor_nome, actor_role, acao, detalhes)
  VALUES (auth.uid(), COALESCE(v_caller_name, 'Sistema'), v_caller_role, 'USUARIO_ATUALIZADO', jsonb_build_object('usuario_id', p_user_id, 'username', v_final_username, 'role', v_final_role, 'cargo', p_cargo, 'ativo', v_final_ativo, 'pode_aprovar_equipamento', v_final_pode_aprovar, 'supervisor_reserva', v_final_sup_reserva));
  RETURN jsonb_build_object('success', true, 'id', p_user_id, 'username', v_final_username, 'role', v_final_role, 'ativo', v_final_ativo, 'pode_aprovar_equipamento', v_final_pode_aprovar, 'supervisor_reserva', v_final_sup_reserva, 'avatar_url', v_final_avatar);
END;
$$;
