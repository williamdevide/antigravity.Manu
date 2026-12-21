-- =============================================================================
-- SIG-Manu v2.0 — RPC Segura para Abertura Pública de O.S. via QR Code
-- Resolve erro RLS 42501 no INSERT ... RETURNING * para usuários anônimos (anon)
-- mantendo a leitura de service_orders restrita a usuários autenticados (LGPD).
-- =============================================================================

CREATE OR REPLACE FUNCTION public.create_public_service_order(
  p_environment_id uuid,
  p_environment_codigo text,
  p_environment_nome text,
  p_environment_bloco text,
  p_environment_setor text,
  p_categoria text,
  p_equipamento_nome text DEFAULT NULL,
  p_equipamento_patrimonio text DEFAULT NULL,
  p_equipamento_serie text DEFAULT NULL,
  p_tipo_atendimento text DEFAULT 'INTERNO',
  p_finalidade text DEFAULT 'CORRETIVA',
  p_prioridade text DEFAULT 'MEDIA',
  p_solicitante_nome text DEFAULT '',
  p_solicitante_nif text DEFAULT '',
  p_solicitante_email text DEFAULT '',
  p_descricao text DEFAULT '',
  p_fotos_count integer DEFAULT 0
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row public.service_orders%ROWTYPE;
BEGIN
  IF length(trim(COALESCE(p_solicitante_nome, ''))) < 2 THEN
    RAISE EXCEPTION 'Informe o nome completo do solicitante.';
  END IF;

  IF length(trim(COALESCE(p_solicitante_nif, ''))) < 2 THEN
    RAISE EXCEPTION 'Informe o NIF do solicitante.';
  END IF;

  IF COALESCE(p_solicitante_email, '') NOT LIKE '%@%' THEN
    RAISE EXCEPTION 'Informe um e-mail institucional válido.';
  END IF;

  IF length(trim(COALESCE(p_descricao, ''))) < 5 THEN
    RAISE EXCEPTION 'Descreva o problema com pelo menos 5 caracteres.';
  END IF;

  INSERT INTO public.service_orders (
    environment_id,
    environment_codigo,
    environment_nome,
    environment_bloco,
    environment_setor,
    categoria,
    equipamento_nome,
    equipamento_patrimonio,
    equipamento_serie,
    tipo_atendimento,
    finalidade,
    prioridade,
    status,
    solicitante_nome,
    solicitante_nif,
    solicitante_email,
    descricao
  ) VALUES (
    p_environment_id,
    trim(p_environment_codigo),
    trim(p_environment_nome),
    trim(p_environment_bloco),
    trim(p_environment_setor),
    p_categoria,
    NULLIF(trim(COALESCE(p_equipamento_nome, '')), ''),
    NULLIF(trim(COALESCE(p_equipamento_patrimonio, '')), ''),
    NULLIF(trim(COALESCE(p_equipamento_serie, '')), ''),
    COALESCE(p_tipo_atendimento, 'INTERNO'),
    COALESCE(p_finalidade, 'CORRETIVA'),
    COALESCE(p_prioridade, 'MEDIA'),
    'novo',
    trim(p_solicitante_nome),
    trim(p_solicitante_nif),
    trim(p_solicitante_email),
    trim(p_descricao)
  )
  RETURNING * INTO v_row;

  -- Notificações in-app atômicas para Supervisor e Gestão
  INSERT INTO public.in_app_notifications (
    service_order_id, target_role, titulo, mensagem, tipo
  ) VALUES
    (
      v_row.id,
      'supervisor',
      'Nova O.S. ' || v_row.numero_os,
      v_row.environment_nome || ' (' || v_row.categoria || ') — aberta por ' || v_row.solicitante_nome,
      'ABERTURA'
    ),
    (
      v_row.id,
      'gestao',
      'Nova O.S. ' || v_row.numero_os,
      v_row.environment_nome || ' (' || v_row.categoria || ') — aguardando triagem',
      'ABERTURA'
    );

  -- Registro de auditoria (PSI v.05)
  INSERT INTO public.audit_logs (
    service_order_id, actor_nome, actor_role, acao, detalhes
  ) VALUES (
    v_row.id,
    v_row.solicitante_nome,
    'solicitante',
    'OS_ABERTA_QR',
    jsonb_build_object(
      'categoria', v_row.categoria,
      'ambiente', v_row.environment_codigo,
      'fotos', GREATEST(COALESCE(p_fotos_count, 0), 0)
    )
  );

  RETURN jsonb_build_object(
    'id', v_row.id,
    'numero_os', v_row.numero_os,
    'created_at', v_row.created_at,
    'updated_at', v_row.updated_at
  );
END;
$$;

REVOKE ALL ON FUNCTION public.create_public_service_order(
  uuid, text, text, text, text, text, text, text, text, text, text, text, text, text, text, text, integer
) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.create_public_service_order(
  uuid, text, text, text, text, text, text, text, text, text, text, text, text, text, text, text, integer
) TO anon, authenticated;
