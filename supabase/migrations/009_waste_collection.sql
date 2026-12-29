-- =============================================================================
-- SIG-Manut v3.2.0 — Migration 009
-- Módulo de Coleta de Resíduos (COLETA_RESIDUOS / COLETA)
-- Idempotente, seguro e compatível com o hardening da migration 007 e o hotfix
-- de políticas anon da migration 008.
-- =============================================================================

-- =============================================================================
-- 1. CATÁLOGO DE TIPOS DE RESÍDUO
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.waste_types (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nome text UNIQUE NOT NULL,
  slug text UNIQUE NOT NULL,
  cor_hex text NOT NULL DEFAULT '#059669',
  perigoso boolean NOT NULL DEFAULT false,
  ordem integer NOT NULL DEFAULT 10,
  ativo boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Seed idempotente dos 10 tipos iniciais de resíduo
INSERT INTO public.waste_types (nome, slug, cor_hex, perigoso, ordem, ativo)
VALUES
  ('Cobre', 'cobre', '#b45309', false, 1, true),
  ('Latão', 'latao', '#ca8a04', false, 2, true),
  ('Bronze', 'bronze', '#9a3412', false, 3, true),
  ('Alumínio', 'aluminio', '#64748b', false, 4, true),
  ('Aço carbono', 'aco-carbono', '#334155', false, 5, true),
  ('Fios de cobre', 'fios-de-cobre', '#d97706', false, 6, true),
  ('Resíduos contaminados e perigosos', 'residuos-contaminados-perigosos', '#b01020', true, 7, true),
  ('Ponta de eletrodo', 'ponta-de-eletrodo', '#0284c7', false, 8, true),
  ('Disco de corte', 'disco-de-corte', '#475569', false, 9, true),
  ('Avental e luva de couro', 'avental-luva-couro', '#78350f', false, 10, true)
ON CONFLICT (slug) DO NOTHING;

-- RLS separando anon de authenticated (lição da migration 008):
-- anon NÃO possui EXECUTE em public.current_user_role() desde a migration 007.
ALTER TABLE public.waste_types ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS waste_types_select_public_active ON public.waste_types;
DROP POLICY IF EXISTS waste_types_select_staff_all ON public.waste_types;
DROP POLICY IF EXISTS waste_types_write_supervisor ON public.waste_types;

CREATE POLICY waste_types_select_public_active
  ON public.waste_types
  FOR SELECT
  TO anon, authenticated
  USING (ativo = true);

CREATE POLICY waste_types_select_staff_all
  ON public.waste_types
  FOR SELECT
  TO authenticated
  USING (public.current_user_role() IN ('supervisor', 'gestao', 'admin'));

CREATE POLICY waste_types_write_supervisor
  ON public.waste_types
  FOR ALL
  TO authenticated
  USING (public.current_user_role() IN ('supervisor', 'admin'))
  WITH CHECK (public.current_user_role() IN ('supervisor', 'admin'));

-- Realtime para refletir alterações do catálogo sem recarregar a página
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.waste_types;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END
$$;

-- =============================================================================
-- 2. ALTERAÇÕES EM public.service_orders
-- =============================================================================

ALTER TABLE public.service_orders
  ADD COLUMN IF NOT EXISTS residuos_tipos text[] NOT NULL DEFAULT '{}';

CREATE INDEX IF NOT EXISTS idx_service_orders_residuos_tipos
  ON public.service_orders USING GIN (residuos_tipos);

-- Remove constraints CHECK antigas sobre categoria e finalidade independentemente
-- do nome atribuído pelo PostgreSQL na criação inicial (001_initial_schema.sql).
-- Obs.: em regex POSIX do PostgreSQL, word boundary é \y (não \b, que é backspace).
ALTER TABLE public.service_orders DROP CONSTRAINT IF EXISTS service_orders_categoria_check;
ALTER TABLE public.service_orders DROP CONSTRAINT IF EXISTS service_orders_finalidade_check;

DO $$
DECLARE
  r record;
BEGIN
  FOR r IN
    SELECT c.conname
    FROM pg_constraint c
    JOIN pg_class t ON t.oid = c.conrelid
    JOIN pg_namespace n ON n.oid = t.relnamespace
    WHERE n.nspname = 'public'
      AND t.relname = 'service_orders'
      AND c.contype = 'c'
      AND pg_get_constraintdef(c.oid) ~* '\ycategoria\y'
  LOOP
    EXECUTE format('ALTER TABLE public.service_orders DROP CONSTRAINT IF EXISTS %I', r.conname);
  END LOOP;

  FOR r IN
    SELECT c.conname
    FROM pg_constraint c
    JOIN pg_class t ON t.oid = c.conrelid
    JOIN pg_namespace n ON n.oid = t.relnamespace
    WHERE n.nspname = 'public'
      AND t.relname = 'service_orders'
      AND c.contype = 'c'
      AND pg_get_constraintdef(c.oid) ~* '\yfinalidade\y'
  LOOP
    EXECUTE format('ALTER TABLE public.service_orders DROP CONSTRAINT IF EXISTS %I', r.conname);
  END LOOP;
END
$$;

ALTER TABLE public.service_orders
  ADD CONSTRAINT service_orders_categoria_check
  CHECK (categoria IN ('PREDIAL', 'EQUIPAMENTO', 'UNIDADE_MOVEL', 'COLETA_RESIDUOS'));

ALTER TABLE public.service_orders
  ADD CONSTRAINT service_orders_finalidade_check
  CHECK (finalidade IN ('PREDITIVA', 'PREVENTIVA', 'CORRETIVA', 'MELHORIA', 'COLETA'));

-- Descrição pode ser vazia quando a demanda for COLETA_RESIDUOS
ALTER TABLE public.service_orders
  ALTER COLUMN descricao SET DEFAULT '';

-- Política de abertura pública via QR Code: sem chamadas a current_user_role()
DROP POLICY IF EXISTS os_insert_qr_public ON public.service_orders;
CREATE POLICY os_insert_qr_public
  ON public.service_orders
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    status = 'novo'
    AND length(trim(solicitante_nome)) >= 2
    AND length(trim(solicitante_nif)) >= 2
    AND solicitante_email LIKE '%@%'
    AND (
      (categoria = 'COLETA_RESIDUOS' AND cardinality(residuos_tipos) >= 1)
      OR (categoria <> 'COLETA_RESIDUOS' AND length(trim(descricao)) >= 5)
    )
  );

-- =============================================================================
-- 3. RPC PÚBLICA ATUALIZADA (18 PARÂMETROS)
-- Remove explicitamente a assinatura antiga (17 params) para evitar overload ambíguo.
-- =============================================================================

DROP FUNCTION IF EXISTS public.create_public_service_order(
  uuid, text, text, text, text, text, text, text, text, text, text, text, text, text, text, text, integer
);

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
  p_fotos_count integer DEFAULT 0,
  p_residuos_tipos text[] DEFAULT '{}'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row public.service_orders%ROWTYPE;
  v_residuos text[] := '{}';
  v_finalidade text;
  v_descricao text;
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

  IF p_categoria = 'COLETA_RESIDUOS' THEN
    -- Higieniza entradas vazias para impedir bypass de cardinality com strings em branco
    SELECT COALESCE(array_agg(DISTINCT btrim(item)), '{}')
      INTO v_residuos
      FROM unnest(COALESCE(p_residuos_tipos, '{}')) AS item
     WHERE btrim(COALESCE(item, '')) <> '';

    IF COALESCE(array_length(v_residuos, 1), 0) < 1 THEN
      RAISE EXCEPTION 'Selecione pelo menos um tipo de resíduo para coleta.';
    END IF;

    IF COALESCE(p_fotos_count, 0) < 1 THEN
      RAISE EXCEPTION 'Anexe pelo menos 1 foto dos resíduos antes de enviar.';
    END IF;

    v_finalidade := 'COLETA';
    v_descricao := COALESCE(trim(p_descricao), '');
  ELSE
    IF length(trim(COALESCE(p_descricao, ''))) < 5 THEN
      RAISE EXCEPTION 'Descreva o problema com pelo menos 5 caracteres.';
    END IF;

    v_residuos := '{}';
    v_finalidade := COALESCE(NULLIF(trim(p_finalidade), ''), 'CORRETIVA');
    v_descricao := trim(p_descricao);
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
    descricao,
    residuos_tipos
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
    v_finalidade,
    COALESCE(p_prioridade, 'MEDIA'),
    'novo',
    trim(p_solicitante_nome),
    trim(p_solicitante_nif),
    trim(p_solicitante_email),
    v_descricao,
    v_residuos
  )
  RETURNING * INTO v_row;

  -- Notificações in-app atômicas para Supervisor e Gestão
  IF v_row.categoria = 'COLETA_RESIDUOS' THEN
    INSERT INTO public.in_app_notifications (
      service_order_id, target_role, titulo, mensagem, tipo
    ) VALUES
      (
        v_row.id,
        'supervisor',
        'Nova Coleta de Resíduos ' || v_row.numero_os,
        v_row.environment_nome || ' — ' || array_to_string(v_row.residuos_tipos, ', ') || ' (aberta por ' || v_row.solicitante_nome || ')',
        'ABERTURA'
      ),
      (
        v_row.id,
        'gestao',
        'Nova Coleta de Resíduos ' || v_row.numero_os,
        v_row.environment_nome || ' — ' || array_to_string(v_row.residuos_tipos, ', ') || ' (aguardando triagem)',
        'ABERTURA'
      );
  ELSE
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
  END IF;

  -- Registro de auditoria (PSI v.05) incluindo os tipos de resíduo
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
      'fotos', GREATEST(COALESCE(p_fotos_count, 0), 0),
      'residuos_tipos', v_row.residuos_tipos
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
  uuid, text, text, text, text, text, text, text, text, text, text, text, text, text, text, text, integer, text[]
) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.create_public_service_order(
  uuid, text, text, text, text, text, text, text, text, text, text, text, text, text, text, text, integer, text[]
) TO anon, authenticated;

-- =============================================================================
-- 4. VIEW ANALÍTICA SEGURA PARA BI DE RESÍDUOS
-- security_invoker = true garante respeito ao RLS de service_orders.
-- =============================================================================

CREATE OR REPLACE VIEW public.vw_residuos_por_tipo
WITH (security_invoker = true) AS
SELECT
  residuo.tipo_residuo,
  COUNT(*) AS total_ocorrencias,
  COUNT(*) FILTER (WHERE so.status NOT IN ('finalizado', 'cancelado')) AS em_aberto,
  COUNT(*) FILTER (WHERE so.status = 'em_execucao') AS em_execucao,
  COUNT(*) FILTER (WHERE so.status = 'aguardando_aprovacao') AS aguardando_aprovacao,
  COUNT(*) FILTER (WHERE so.status = 'finalizado') AS finalizadas
FROM public.service_orders so
CROSS JOIN LATERAL unnest(so.residuos_tipos) AS residuo(tipo_residuo)
WHERE so.categoria = 'COLETA_RESIDUOS'
GROUP BY residuo.tipo_residuo
ORDER BY total_ocorrencias DESC, residuo.tipo_residuo ASC;

REVOKE ALL ON public.vw_residuos_por_tipo FROM PUBLIC, anon;
GRANT SELECT ON public.vw_residuos_por_tipo TO authenticated;
