-- =============================================================================
-- SIG-Manut — Migration 017
-- RPC para o próprio usuário autenticado alterar sua senha, validando a senha
-- atual e mantendo compatibilidade com a política temporária (mín. 3 chars).
-- =============================================================================

CREATE OR REPLACE FUNCTION public.change_own_password(
  p_current_password text,
  p_new_password text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role text;
  v_nome text;
  v_hash text;
  v_new  text;
BEGIN
  SELECT role, nome
    INTO v_role, v_nome
    FROM public.profiles
   WHERE id = auth.uid()
     AND ativo = true;

  IF v_role IS NULL THEN
    RAISE EXCEPTION 'Usuário não autenticado ou inativo.';
  END IF;

  SELECT encrypted_password
    INTO v_hash
    FROM auth.users
   WHERE id = auth.uid();

  IF v_hash IS NULL THEN
    RAISE EXCEPTION 'Credencial de usuário não encontrada.';
  END IF;

  IF extensions.crypt(COALESCE(p_current_password, ''), v_hash) <> v_hash THEN
    RAISE EXCEPTION 'Senha atual incorreta.';
  END IF;

  v_new := trim(COALESCE(p_new_password, ''));
  IF length(v_new) < 3 THEN
    RAISE EXCEPTION 'A nova senha deve ter pelo menos 3 caracteres.';
  END IF;

  IF extensions.crypt(v_new, v_hash) = v_hash THEN
    RAISE EXCEPTION 'A nova senha deve ser diferente da senha atual.';
  END IF;

  UPDATE auth.users
     SET encrypted_password = extensions.crypt(v_new, extensions.gen_salt('bf')),
         updated_at = now()
   WHERE id = auth.uid();

  INSERT INTO public.audit_logs (actor_id, actor_nome, actor_role, acao, detalhes)
  VALUES (
    auth.uid(),
    COALESCE(v_nome, 'Usuário'),
    v_role,
    'SENHA_ALTERADA_PROPRIA',
    jsonb_build_object('usuario_id', auth.uid())
  );

  RETURN jsonb_build_object('success', true);
END;
$$;

REVOKE ALL ON FUNCTION public.change_own_password(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.change_own_password(text, text) TO authenticated;
