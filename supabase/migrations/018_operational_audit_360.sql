-- =============================================================================
-- SIG-Manut v4.2.0 — Migration 018
-- Auditoria Operacional 360° (WORM + Hash Chain SHA-256 + Triggers + RPCs)
-- Escola SENAI de Ourinhos (7.94)
-- Conformidade: PSI v.05 & LGPD (Lei nº 13.709/2018)
-- 100% idempotente e compatível com migrations 007..017.
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- =============================================================================
-- 1. EVOLUÇÃO DA TABELA public.audit_logs (PRESERVA COLUNAS LEGADAS)
-- =============================================================================

ALTER TABLE public.audit_logs
  ADD COLUMN IF NOT EXISTS seq_num bigint GENERATED ALWAYS AS IDENTITY,
  ADD COLUMN IF NOT EXISTS modulo text NOT NULL DEFAULT 'SISTEMA',
  ADD COLUMN IF NOT EXISTS entidade text NOT NULL DEFAULT 'system',
  ADD COLUMN IF NOT EXISTS entidade_id text,
  ADD COLUMN IF NOT EXISTS entidade_label text,
  ADD COLUMN IF NOT EXISTS operacao text NOT NULL DEFAULT 'ACTION',
  ADD COLUMN IF NOT EXISTS severidade text NOT NULL DEFAULT 'INFO',
  ADD COLUMN IF NOT EXISTS dados_anteriores jsonb,
  ADD COLUMN IF NOT EXISTS dados_novos jsonb,
  ADD COLUMN IF NOT EXISTS campos_alterados text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS origem text NOT NULL DEFAULT 'app',
  ADD COLUMN IF NOT EXISTS prev_hash text,
  ADD COLUMN IF NOT EXISTS event_hash text;

ALTER TABLE public.audit_logs
  DROP CONSTRAINT IF EXISTS audit_logs_modulo_check,
  DROP CONSTRAINT IF EXISTS audit_logs_operacao_check,
  DROP CONSTRAINT IF EXISTS audit_logs_severidade_check,
  DROP CONSTRAINT IF EXISTS audit_logs_origem_check;

ALTER TABLE public.audit_logs
  ADD CONSTRAINT audit_logs_modulo_check
  CHECK (modulo IN (
    'OS', 'LIMPEZA', 'RESIDUOS', 'USUARIOS', 'AMBIENTES',
    'CADASTROS', 'SEGURANCA', 'DOCUMENTOS', 'SISTEMA'
  ));

ALTER TABLE public.audit_logs
  ADD CONSTRAINT audit_logs_operacao_check
  CHECK (operacao IN ('INSERT', 'UPDATE', 'DELETE', 'ACTION'));

ALTER TABLE public.audit_logs
  ADD CONSTRAINT audit_logs_severidade_check
  CHECK (severidade IN ('INFO', 'WARN', 'CRITICAL'));

ALTER TABLE public.audit_logs
  ADD CONSTRAINT audit_logs_origem_check
  CHECK (origem IN ('db_trigger', 'rpc', 'app', 'auth'));

-- Índices para filtros, ordenação e trilha por entidade
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_seq
  ON public.audit_logs(created_at DESC, seq_num DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_modulo_created
  ON public.audit_logs(modulo, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_entidade_created
  ON public.audit_logs(entidade, entidade_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_severidade_created
  ON public.audit_logs(severidade, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_acao_created
  ON public.audit_logs(acao, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_seq_desc
  ON public.audit_logs(seq_num DESC);

-- =============================================================================
-- 2. SANITIZAÇÃO RECURSIVA DE PAYLOAD (LGPD / PSI v.05)
-- =============================================================================

CREATE OR REPLACE FUNCTION public.sanitize_audit_payload(p_data jsonb)
RETURNS jsonb
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public
AS $$
DECLARE
  v_type text;
  v_text text;
  v_result jsonb;
BEGIN
  IF p_data IS NULL THEN
    RETURN NULL;
  END IF;

  v_type := jsonb_typeof(p_data);

  IF v_type = 'object' THEN
    SELECT COALESCE(
      jsonb_object_agg(
        k,
        CASE
          WHEN lower(k) ~ '(password|senha|token|secret|p256dh|auth_key|jwt|api_key)'
            THEN to_jsonb('[REDACTED]'::text)
          ELSE public.sanitize_audit_payload(v)
        END
      ),
      '{}'::jsonb
    )
    INTO v_result
    FROM jsonb_each(p_data) AS e(k, v);
    RETURN v_result;
  ELSIF v_type = 'array' THEN
    SELECT COALESCE(
      jsonb_agg(public.sanitize_audit_payload(elem)),
      '[]'::jsonb
    )
    INTO v_result
    FROM jsonb_array_elements(p_data) AS elem;
    RETURN v_result;
  ELSIF v_type = 'string' THEN
    v_text := p_data #>> '{}';
    IF v_text ~* '^data:image/' AND length(v_text) > 200 THEN
      RETURN to_jsonb('[imagem inline omitida]'::text);
    END IF;
    RETURN p_data;
  ELSE
    RETURN p_data;
  END IF;
END;
$$;

-- =============================================================================
-- 3. HELPER ÚNICO DE HASH SHA-256 (USADO POR TRIGGER E VERIFICAÇÃO)
-- =============================================================================

CREATE OR REPLACE FUNCTION public.compute_audit_event_hash(
  p_prev_hash text,
  p_actor_id uuid,
  p_actor_nome text,
  p_actor_role text,
  p_modulo text,
  p_entidade text,
  p_entidade_id text,
  p_operacao text,
  p_acao text,
  p_severidade text,
  p_service_order_id uuid,
  p_campos_alterados text[],
  p_detalhes jsonb
)
RETURNS text
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public, extensions
AS $$
DECLARE
  v_canonical text;
BEGIN
  v_canonical := concat_ws(
    '|',
    COALESCE(p_prev_hash, 'GENESIS'),
    COALESCE(p_actor_id::text, ''),
    COALESCE(p_actor_nome, ''),
    COALESCE(p_actor_role, ''),
    COALESCE(p_modulo, 'SISTEMA'),
    COALESCE(p_entidade, 'system'),
    COALESCE(p_entidade_id, ''),
    COALESCE(p_operacao, 'ACTION'),
    COALESCE(p_acao, ''),
    COALESCE(p_severidade, 'INFO'),
    COALESCE(p_service_order_id::text, ''),
    COALESCE(array_to_string(COALESCE(p_campos_alterados, '{}'::text[]), ','), ''),
    COALESCE(p_detalhes, '{}'::jsonb)::text
  );

  RETURN encode(extensions.digest(convert_to(v_canonical, 'UTF8'), 'sha256'), 'hex');
END;
$$;

REVOKE ALL ON FUNCTION public.compute_audit_event_hash(
  text, uuid, text, text, text, text, text, text, text, text, uuid, text[], jsonb
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.compute_audit_event_hash(
  text, uuid, text, text, text, text, text, text, text, text, uuid, text[], jsonb
) TO authenticated;

-- =============================================================================
-- 4. CLASSIFICADOR DETERMINÍSTICO PARA EVENTOS LEGADOS
-- =============================================================================

CREATE OR REPLACE FUNCTION public.infer_audit_modulo(p_acao text, p_service_order_id uuid DEFAULT NULL)
RETURNS text
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public
AS $$
DECLARE
  v_acao text := upper(trim(COALESCE(p_acao, '')));
BEGIN
  IF v_acao LIKE 'DEMO_%' THEN
    RETURN 'SISTEMA';
  ELSIF v_acao LIKE 'USUARIO_%' OR v_acao LIKE 'PERFIL_%' THEN
    RETURN 'USUARIOS';
  ELSIF v_acao LIKE 'SENHA_%'
     OR v_acao LIKE 'LOGIN_%'
     OR v_acao LIKE 'LOGOUT%'
     OR v_acao LIKE 'CARGO_%'
     OR v_acao LIKE 'ACESSO_NEGADO%'
     OR v_acao LIKE 'SEGURANCA_%' THEN
    RETURN 'SEGURANCA';
  ELSIF v_acao LIKE 'IMPRESSAO_%' OR v_acao LIKE 'EXPORTACAO_%' THEN
    RETURN 'DOCUMENTOS';
  ELSIF v_acao LIKE 'LIMPEZA_%' THEN
    RETURN 'LIMPEZA';
  ELSIF v_acao LIKE 'RESIDUO%' THEN
    RETURN 'RESIDUOS';
  ELSIF v_acao LIKE 'AMBIENTE%' THEN
    RETURN 'AMBIENTES';
  ELSIF v_acao LIKE 'ETIQUETA_%' OR v_acao LIKE 'CERTIFICACAO_%' THEN
    RETURN 'CADASTROS';
  ELSIF p_service_order_id IS NOT NULL
     OR v_acao LIKE 'OS_%'
     OR v_acao LIKE 'MATERIAL_%'
     OR v_acao LIKE 'COTACAO_%'
     OR v_acao LIKE 'ORCAMENTO_%'
     OR v_acao LIKE 'HHT_%'
     OR v_acao LIKE 'WORKLOG_%'
     OR v_acao LIKE 'FOTO_%' THEN
    RETURN 'OS';
  END IF;
  RETURN 'SISTEMA';
END;
$$;

CREATE OR REPLACE FUNCTION public.infer_audit_severidade(p_acao text)
RETURNS text
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public
AS $$
DECLARE
  v_acao text := upper(trim(COALESCE(p_acao, '')));
BEGIN
  IF v_acao LIKE 'DEMO_%' THEN
    RETURN 'CRITICAL';
  ELSIF v_acao LIKE 'SENHA_%'
     OR v_acao LIKE 'LOGIN_FALHA%'
     OR v_acao LIKE 'ACESSO_NEGADO%'
     OR v_acao LIKE '%EXCLUID%'
     OR v_acao LIKE '%DELETAD%'
     OR v_acao LIKE '%REPROVAD%'
     OR v_acao LIKE '%CANCELAD%' THEN
    RETURN 'WARN';
  END IF;
  RETURN 'INFO';
END;
$$;

-- =============================================================================
-- 5. BACKFILL DE REGISTROS EXISTENTES (ANTES DO TRIGGER WORM)
-- =============================================================================

DO $$
DECLARE
  r record;
  v_prev text := 'GENESIS';
  v_hash text;
  v_modulo text;
  v_entidade text;
  v_entidade_id text;
  v_severidade text;
  v_detalhes jsonb;
  v_ant jsonb;
  v_nov jsonb;
BEGIN
  FOR r IN
    SELECT *
      FROM public.audit_logs
     ORDER BY seq_num ASC
  LOOP
    v_modulo := CASE
      WHEN r.modulo IS NULL OR r.modulo = 'SISTEMA'
        THEN public.infer_audit_modulo(r.acao, r.service_order_id)
      ELSE r.modulo
    END;

    v_severidade := CASE
      WHEN r.severidade IS NULL OR r.severidade = 'INFO'
        THEN public.infer_audit_severidade(r.acao)
      ELSE r.severidade
    END;

    v_entidade := CASE
      WHEN (r.entidade IS NULL OR r.entidade = 'system') AND r.service_order_id IS NOT NULL
        THEN 'service_orders'
      ELSE COALESCE(NULLIF(trim(r.entidade), ''), 'system')
    END;

    v_entidade_id := COALESCE(
      NULLIF(trim(r.entidade_id), ''),
      r.service_order_id::text
    );

    v_detalhes := public.sanitize_audit_payload(COALESCE(r.detalhes, '{}'::jsonb));
    v_ant := public.sanitize_audit_payload(r.dados_anteriores);
    v_nov := public.sanitize_audit_payload(r.dados_novos);

    v_hash := public.compute_audit_event_hash(
      v_prev,
      r.actor_id,
      COALESCE(NULLIF(trim(r.actor_nome), ''), 'Sistema'),
      COALESCE(NULLIF(trim(r.actor_role), ''), 'sistema'),
      v_modulo,
      v_entidade,
      v_entidade_id,
      COALESCE(r.operacao, 'ACTION'),
      r.acao,
      v_severidade,
      r.service_order_id,
      COALESCE(r.campos_alterados, '{}'::text[]),
      v_detalhes
    );

    UPDATE public.audit_logs
       SET modulo = v_modulo,
           entidade = v_entidade,
           entidade_id = v_entidade_id,
           severidade = v_severidade,
           detalhes = v_detalhes,
           dados_anteriores = v_ant,
           dados_novos = v_nov,
           prev_hash = v_prev,
           event_hash = v_hash
     WHERE id = r.id;

    v_prev := v_hash;
  END LOOP;
END
$$;

-- =============================================================================
-- 6. TRIGGER BEFORE INSERT: CADEIA DE HASH SHA-256 & NORMALIZAÇÃO
-- =============================================================================

CREATE OR REPLACE FUNCTION public.fn_audit_logs_chain()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_prev_hash text;
  v_prof_nome text;
  v_prof_role text;
  v_sup_reserva boolean := false;
  v_uid uuid;
BEGIN
  PERFORM pg_advisory_xact_lock(794018001);

  v_uid := auth.uid();

  -- Auto-preenche ator a partir de public.profiles quando omitido
  IF NEW.actor_id IS NULL AND v_uid IS NOT NULL THEN
    SELECT p.nome, p.role, COALESCE(p.supervisor_reserva, false)
      INTO v_prof_nome, v_prof_role, v_sup_reserva
      FROM public.profiles p
     WHERE p.id = v_uid;

    IF v_prof_role IS NOT NULL THEN
      NEW.actor_id := v_uid;
      IF NEW.actor_nome IS NULL OR trim(NEW.actor_nome) = '' THEN
        NEW.actor_nome := v_prof_nome;
      END IF;
      IF NEW.actor_role IS NULL OR trim(NEW.actor_role) = '' THEN
        NEW.actor_role := v_prof_role;
      END IF;
      IF v_prof_role = 'gestao' AND v_sup_reserva THEN
        NEW.detalhes := COALESCE(NEW.detalhes, '{}'::jsonb)
          || jsonb_build_object('supervisor_reserva', true);
      END IF;
    END IF;
  END IF;

  NEW.actor_nome := COALESCE(NULLIF(trim(NEW.actor_nome), ''), 'Sistema');
  NEW.actor_role := COALESCE(NULLIF(trim(NEW.actor_role), ''), 'sistema');
  NEW.acao := COALESCE(NULLIF(trim(NEW.acao), ''), 'EVENTO_SISTEMA');

  -- Normalização defensiva de domínios
  IF NEW.modulo IS NULL OR NEW.modulo NOT IN (
    'OS', 'LIMPEZA', 'RESIDUOS', 'USUARIOS', 'AMBIENTES',
    'CADASTROS', 'SEGURANCA', 'DOCUMENTOS', 'SISTEMA'
  ) THEN
    NEW.modulo := 'SISTEMA';
  END IF;

  IF NEW.modulo = 'SISTEMA' THEN
    NEW.modulo := public.infer_audit_modulo(NEW.acao, NEW.service_order_id);
  END IF;

  IF NEW.operacao IS NULL OR NEW.operacao NOT IN ('INSERT', 'UPDATE', 'DELETE', 'ACTION') THEN
    NEW.operacao := 'ACTION';
  END IF;

  IF NEW.severidade IS NULL OR NEW.severidade NOT IN ('INFO', 'WARN', 'CRITICAL') THEN
    NEW.severidade := 'INFO';
  END IF;

  IF NEW.severidade = 'INFO' THEN
    NEW.severidade := public.infer_audit_severidade(NEW.acao);
  END IF;

  IF NEW.origem IS NULL OR NEW.origem NOT IN ('db_trigger', 'rpc', 'app', 'auth') THEN
    NEW.origem := 'app';
  END IF;

  IF (NEW.entidade IS NULL OR trim(NEW.entidade) = '' OR NEW.entidade = 'system')
     AND NEW.service_order_id IS NOT NULL THEN
    NEW.entidade := 'service_orders';
  END IF;
  NEW.entidade := COALESCE(NULLIF(trim(NEW.entidade), ''), 'system');

  IF NEW.entidade_id IS NULL AND NEW.service_order_id IS NOT NULL THEN
    NEW.entidade_id := NEW.service_order_id::text;
  END IF;

  NEW.campos_alterados := COALESCE(NEW.campos_alterados, '{}'::text[]);
  NEW.detalhes := public.sanitize_audit_payload(COALESCE(NEW.detalhes, '{}'::jsonb));
  NEW.dados_anteriores := public.sanitize_audit_payload(NEW.dados_anteriores);
  NEW.dados_novos := public.sanitize_audit_payload(NEW.dados_novos);

  -- Busca último hash da cadeia (ou 'GENESIS')
  SELECT a.event_hash
    INTO v_prev_hash
    FROM public.audit_logs a
   ORDER BY a.seq_num DESC
   LIMIT 1;

  NEW.prev_hash := COALESCE(v_prev_hash, 'GENESIS');
  NEW.event_hash := public.compute_audit_event_hash(
    NEW.prev_hash,
    NEW.actor_id,
    NEW.actor_nome,
    NEW.actor_role,
    NEW.modulo,
    NEW.entidade,
    NEW.entidade_id,
    NEW.operacao,
    NEW.acao,
    NEW.severidade,
    NEW.service_order_id,
    NEW.campos_alterados,
    NEW.detalhes
  );

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_logs_chain ON public.audit_logs;
CREATE TRIGGER trg_audit_logs_chain
  BEFORE INSERT ON public.audit_logs
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_audit_logs_chain();

-- =============================================================================
-- 7. HELPER DE CONTEXTO DEMO + TRIGGER WORM (BLOQUEIA UPDATE E DELETE)
-- =============================================================================

CREATE OR REPLACE FUNCTION public.is_inside_demo_rpc()
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_stack text;
BEGIN
  GET DIAGNOSTICS v_stack = PG_CONTEXT;
  RETURN EXISTS (
    SELECT 1
      FROM regexp_split_to_table(COALESCE(v_stack, ''), E'\n') AS ln
     WHERE ln ~ '^PL/pgSQL function (public\.)?admin_(reset|seed)_demo_data\(\) line [0-9]+ at '
  );
END;
$$;

REVOKE ALL ON FUNCTION public.is_inside_demo_rpc() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.fn_audit_logs_immutable()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    RAISE EXCEPTION 'Logs de auditoria são imutáveis e não podem ser alterados.';
  ELSIF TG_OP = 'DELETE' THEN
    IF current_setting('sigmanut.allow_audit_purge', true) IS DISTINCT FROM 'on'
       AND NOT public.is_inside_demo_rpc() THEN
      RAISE EXCEPTION 'Logs de auditoria são imutáveis e não podem ser excluídos.';
    END IF;
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_logs_immutable ON public.audit_logs;
CREATE TRIGGER trg_audit_logs_immutable
  BEFORE UPDATE OR DELETE ON public.audit_logs
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_audit_logs_immutable();

-- =============================================================================
-- 8. TRIGGER GENÉRICO PARA AUDITORIA AUTOMÁTICA DAS 17 TABELAS DE NEGÓCIO
-- =============================================================================

CREATE OR REPLACE FUNCTION public.fn_audit_table_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_old jsonb;
  v_new jsonb;
  v_old_diff jsonb;
  v_new_diff jsonb;
  v_row jsonb;
  v_changed_cols text[] := '{}';
  v_modulo text := 'SISTEMA';
  v_entidade text := TG_TABLE_NAME;
  v_entidade_id text;
  v_entidade_label text;
  v_service_order_id uuid;
  v_acao text;
  v_severidade text := 'INFO';
  v_actor_id uuid;
  v_actor_nome text;
  v_actor_role text;
  v_sup_reserva boolean := false;
  v_detalhes jsonb := '{}'::jsonb;
  v_uid uuid;
BEGIN
  IF current_setting('sigmanut.suppress_audit_triggers', true) = 'on'
     OR public.is_inside_demo_rpc() THEN
    RETURN NULL;
  END IF;

  IF TG_OP IN ('UPDATE', 'DELETE') THEN
    v_old := public.sanitize_audit_payload(to_jsonb(OLD));
  END IF;
  IF TG_OP IN ('INSERT', 'UPDATE') THEN
    v_new := public.sanitize_audit_payload(to_jsonb(NEW));
  END IF;

  v_row := COALESCE(v_new, v_old);

  IF TG_OP = 'UPDATE' THEN
    SELECT COALESCE(array_agg(k ORDER BY k), '{}'::text[])
      INTO v_changed_cols
      FROM (
        SELECT key AS k FROM jsonb_each(v_old)
        UNION
        SELECT key AS k FROM jsonb_each(v_new)
      ) keys
     WHERE k <> 'updated_at'
       AND (v_old -> k) IS DISTINCT FROM (v_new -> k);

    -- Ignora updates que não alteraram dados efetivos
    IF COALESCE(array_length(v_changed_cols, 1), 0) = 0 THEN
      RETURN NULL;
    END IF;

    -- Armazena diff compacto (somente campos alterados)
    SELECT COALESCE(jsonb_object_agg(k, v_old -> k), '{}'::jsonb),
           COALESCE(jsonb_object_agg(k, v_new -> k), '{}'::jsonb)
      INTO v_old_diff, v_new_diff
      FROM unnest(v_changed_cols) AS k;
  ELSE
    v_old_diff := v_old;
    v_new_diff := v_new;
  END IF;

  -- Mapeamento semântico por tabela
  CASE TG_TABLE_NAME
    WHEN 'service_orders' THEN
      v_modulo := CASE WHEN v_row ->> 'categoria' = 'COLETA_RESIDUOS' THEN 'RESIDUOS' ELSE 'OS' END;
      v_service_order_id := NULLIF(v_row ->> 'id', '')::uuid;
      v_entidade_id := v_row ->> 'id';
      v_entidade_label := COALESCE(NULLIF(v_row ->> 'numero_os', ''), v_row ->> 'environment_codigo');
      IF TG_OP = 'INSERT' THEN
        v_acao := CASE WHEN v_row ->> 'categoria' = 'COLETA_RESIDUOS' THEN 'RESIDUO_COLETA_CRIADA' ELSE 'OS_CRIADA' END;
      ELSIF TG_OP = 'DELETE' THEN
        v_acao := 'OS_EXCLUIDA';
        v_severidade := 'CRITICAL';
      ELSE
        IF 'status' = ANY(v_changed_cols) AND v_row ->> 'status' = 'finalizado' THEN
          v_acao := 'OS_FINALIZADA';
        ELSIF 'status' = ANY(v_changed_cols) AND v_row ->> 'status' = 'cancelado' THEN
          v_acao := 'OS_CANCELADA';
          v_severidade := 'WARN';
        ELSIF 'status' = ANY(v_changed_cols) AND v_row ->> 'status' = 'reprovado' THEN
          v_acao := 'OS_REPROVADA';
          v_severidade := 'WARN';
        ELSIF 'autorizacao_status' = ANY(v_changed_cols) THEN
          v_acao := 'OS_AUTORIZACAO_ALTERADA';
          v_severidade := CASE WHEN v_row ->> 'autorizacao_status' = 'RECUSADO' THEN 'WARN' ELSE 'INFO' END;
        ELSIF 'status' = ANY(v_changed_cols) THEN
          v_acao := 'OS_STATUS_ALTERADO';
        ELSE
          v_acao := 'OS_ATUALIZADA';
        END IF;
      END IF;

    WHEN 'service_order_assignees' THEN
      v_modulo := 'OS';
      v_service_order_id := NULLIF(v_row ->> 'service_order_id', '')::uuid;
      v_entidade_id := COALESCE(v_row ->> 'service_order_id', '') || ':' || COALESCE(v_row ->> 'profile_id', '');
      v_entidade_label := 'Papel: ' || COALESCE(v_row ->> 'papel', 'EXECUTOR');
      v_acao := CASE TG_OP
        WHEN 'INSERT' THEN 'OS_EQUIPE_DESIGNADA'
        WHEN 'UPDATE' THEN 'OS_EQUIPE_ALTERADA'
        ELSE 'OS_EQUIPE_REMOVIDA'
      END;

    WHEN 'work_logs' THEN
      v_modulo := 'OS';
      v_service_order_id := NULLIF(v_row ->> 'service_order_id', '')::uuid;
      v_entidade_id := v_row ->> 'id';
      v_entidade_label := COALESCE(NULLIF(v_row ->> 'auxiliar_nome', ''), 'Apontamento HHT');
      v_acao := CASE TG_OP
        WHEN 'INSERT' THEN 'OS_HHT_REGISTRADO'
        WHEN 'UPDATE' THEN 'OS_HHT_ATUALIZADO'
        ELSE 'OS_HHT_EXCLUIDO'
      END;
      IF TG_OP = 'DELETE' THEN v_severidade := 'WARN'; END IF;

    WHEN 'service_order_photos' THEN
      v_modulo := 'OS';
      v_service_order_id := NULLIF(v_row ->> 'service_order_id', '')::uuid;
      v_entidade_id := v_row ->> 'id';
      v_entidade_label := COALESCE(NULLIF(v_row ->> 'etapa', ''), 'FOTO');
      v_acao := CASE TG_OP
        WHEN 'INSERT' THEN 'OS_FOTO_ADICIONADA'
        WHEN 'UPDATE' THEN 'OS_FOTO_ATUALIZADA'
        ELSE 'OS_FOTO_EXCLUIDA'
      END;
      IF TG_OP = 'DELETE' THEN v_severidade := 'WARN'; END IF;

    WHEN 'service_order_materials' THEN
      v_modulo := 'OS';
      v_service_order_id := NULLIF(v_row ->> 'service_order_id', '')::uuid;
      v_entidade_id := v_row ->> 'id';
      v_entidade_label := v_row ->> 'descricao';
      v_acao := CASE TG_OP
        WHEN 'INSERT' THEN 'OS_MATERIAL_ADICIONADO'
        WHEN 'UPDATE' THEN 'OS_MATERIAL_ATUALIZADO'
        ELSE 'OS_MATERIAL_EXCLUIDO'
      END;
      IF TG_OP = 'DELETE' THEN v_severidade := 'WARN'; END IF;

    WHEN 'service_order_quotes' THEN
      v_modulo := 'OS';
      v_service_order_id := NULLIF(v_row ->> 'service_order_id', '')::uuid;
      v_entidade_id := v_row ->> 'id';
      v_entidade_label := v_row ->> 'fornecedor';
      v_acao := CASE TG_OP
        WHEN 'INSERT' THEN 'OS_COTACAO_CRIADA'
        WHEN 'UPDATE' THEN 'OS_COTACAO_ATUALIZADA'
        ELSE 'OS_COTACAO_EXCLUIDA'
      END;
      IF TG_OP = 'DELETE' THEN v_severidade := 'WARN'; END IF;

    WHEN 'cleaning_logs' THEN
      v_modulo := 'LIMPEZA';
      v_entidade_id := v_row ->> 'id';
      v_entidade_label := COALESCE(NULLIF(v_row ->> 'environment_codigo', ''), v_row ->> 'environment_nome');
      IF TG_OP = 'INSERT' THEN
        v_acao := 'LIMPEZA_INICIADA';
      ELSIF TG_OP = 'DELETE' THEN
        v_acao := 'LIMPEZA_EXCLUIDA';
        v_severidade := 'WARN';
      ELSE
        v_acao := CASE v_row ->> 'status'
          WHEN 'concluida' THEN 'LIMPEZA_CONCLUIDA'
          WHEN 'cancelada' THEN 'LIMPEZA_CANCELADA'
          ELSE 'LIMPEZA_ATUALIZADA'
        END;
        IF v_row ->> 'status' = 'cancelada' THEN v_severidade := 'WARN'; END IF;
      END IF;

    WHEN 'profiles' THEN
      v_modulo := 'USUARIOS';
      v_entidade_id := v_row ->> 'id';
      v_entidade_label := COALESCE(NULLIF(v_row ->> 'nome', ''), v_row ->> 'email');
      IF TG_OP = 'INSERT' THEN
        v_acao := 'USUARIO_PERFIL_CRIADO';
      ELSIF TG_OP = 'DELETE' THEN
        v_acao := 'USUARIO_PERFIL_EXCLUIDO';
        v_severidade := 'CRITICAL';
      ELSIF ('role' = ANY(v_changed_cols))
         OR ('ativo' = ANY(v_changed_cols))
         OR ('pode_aprovar_equipamento' = ANY(v_changed_cols))
         OR ('supervisor_reserva' = ANY(v_changed_cols)) THEN
        v_acao := 'USUARIO_PERMISSAO_ALTERADA';
        IF ('role' = ANY(v_changed_cols) AND ((v_old ->> 'role') = 'admin' OR (v_new ->> 'role') = 'admin'))
           OR ('ativo' = ANY(v_changed_cols) AND (v_new ->> 'ativo')::boolean = false) THEN
          v_severidade := 'CRITICAL';
        ELSE
          v_severidade := 'WARN';
        END IF;
      ELSE
        v_acao := 'USUARIO_PERFIL_ATUALIZADO';
      END IF;

    WHEN 'user_certifications' THEN
      v_modulo := 'USUARIOS';
      v_entidade_id := v_row ->> 'id';
      v_entidade_label := COALESCE(NULLIF(v_row ->> 'numero_registro', ''), v_row ->> 'profile_id');
      v_acao := CASE TG_OP
        WHEN 'INSERT' THEN 'USUARIO_NR_VINCULADA'
        WHEN 'UPDATE' THEN 'USUARIO_NR_ATUALIZADA'
        ELSE 'USUARIO_NR_REMOVIDA'
      END;
      IF TG_OP = 'DELETE' THEN v_severidade := 'WARN'; END IF;

    WHEN 'environments' THEN
      v_modulo := 'AMBIENTES';
      v_entidade_id := v_row ->> 'id';
      v_entidade_label := trim(
        COALESCE(v_row ->> 'codigo', '') ||
        CASE WHEN NULLIF(v_row ->> 'nome', '') IS NOT NULL THEN ' — ' || (v_row ->> 'nome') ELSE '' END
      );
      v_acao := CASE TG_OP
        WHEN 'INSERT' THEN 'AMBIENTE_CRIADO'
        WHEN 'UPDATE' THEN 'AMBIENTE_ATUALIZADO'
        ELSE 'AMBIENTE_EXCLUIDO'
      END;
      IF TG_OP = 'DELETE' THEN v_severidade := 'CRITICAL'; END IF;

    WHEN 'urgency_tags' THEN
      v_modulo := 'CADASTROS';
      v_entidade_id := v_row ->> 'id';
      v_entidade_label := v_row ->> 'nome';
      v_acao := CASE TG_OP
        WHEN 'INSERT' THEN 'ETIQUETA_CRIADA'
        WHEN 'UPDATE' THEN 'ETIQUETA_ATUALIZADA'
        ELSE 'ETIQUETA_EXCLUIDA'
      END;
      IF TG_OP = 'DELETE' THEN v_severidade := 'WARN'; END IF;

    WHEN 'tag_certifications' THEN
      v_modulo := 'CADASTROS';
      v_entidade_id := COALESCE(v_row ->> 'urgency_tag_id', '') || ':' || COALESCE(v_row ->> 'certification_id', '');
      v_acao := CASE TG_OP
        WHEN 'INSERT' THEN 'ETIQUETA_NR_VINCULADA'
        WHEN 'UPDATE' THEN 'ETIQUETA_NR_ATUALIZADA'
        ELSE 'ETIQUETA_NR_REMOVIDA'
      END;

    WHEN 'certifications' THEN
      v_modulo := 'CADASTROS';
      v_entidade_id := v_row ->> 'id';
      v_entidade_label := COALESCE(NULLIF(v_row ->> 'codigo', ''), v_row ->> 'nome');
      v_acao := CASE TG_OP
        WHEN 'INSERT' THEN 'CERTIFICACAO_CRIADA'
        WHEN 'UPDATE' THEN 'CERTIFICACAO_ATUALIZADA'
        ELSE 'CERTIFICACAO_EXCLUIDA'
      END;
      IF TG_OP = 'DELETE' THEN v_severidade := 'WARN'; END IF;

    WHEN 'waste_types' THEN
      v_modulo := 'RESIDUOS';
      v_entidade_id := v_row ->> 'id';
      v_entidade_label := v_row ->> 'nome';
      v_acao := CASE TG_OP
        WHEN 'INSERT' THEN 'RESIDUO_TIPO_CRIADO'
        WHEN 'UPDATE' THEN 'RESIDUO_TIPO_ATUALIZADO'
        ELSE 'RESIDUO_TIPO_EXCLUIDO'
      END;
      IF TG_OP = 'DELETE' THEN v_severidade := 'WARN'; END IF;

    WHEN 'waste_collection_settings' THEN
      v_modulo := 'RESIDUOS';
      v_entidade_id := v_row ->> 'id';
      v_entidade_label := 'Agenda de Coleta';
      v_acao := CASE TG_OP
        WHEN 'INSERT' THEN 'RESIDUO_CONFIG_CRIADA'
        WHEN 'UPDATE' THEN 'RESIDUO_CONFIG_ATUALIZADA'
        ELSE 'RESIDUO_CONFIG_EXCLUIDA'
      END;
      IF TG_OP = 'DELETE' THEN v_severidade := 'WARN'; END IF;

    WHEN 'role_definitions' THEN
      v_modulo := 'SEGURANCA';
      v_entidade_id := v_row ->> 'code';
      v_entidade_label := COALESCE(NULLIF(v_row ->> 'display_name', ''), v_row ->> 'code');
      v_acao := CASE TG_OP
        WHEN 'INSERT' THEN 'CARGO_CRIADO'
        WHEN 'UPDATE' THEN 'CARGO_ATUALIZADO'
        ELSE 'CARGO_EXCLUIDO'
      END;
      v_severidade := CASE WHEN TG_OP = 'DELETE' THEN 'CRITICAL' ELSE 'WARN' END;

    WHEN 'notification_settings' THEN
      v_modulo := 'SISTEMA';
      v_entidade_id := v_row ->> 'id';
      v_entidade_label := 'Configurações de Notificação';
      v_acao := CASE TG_OP
        WHEN 'INSERT' THEN 'NOTIF_CONFIG_CRIADA'
        WHEN 'UPDATE' THEN 'NOTIF_CONFIG_ATUALIZADA'
        ELSE 'NOTIF_CONFIG_EXCLUIDA'
      END;
      IF TG_OP = 'DELETE' THEN v_severidade := 'WARN'; END IF;

    ELSE
      v_acao := upper(TG_TABLE_NAME) || '_' || TG_OP;
  END CASE;

  -- Identificação do ator
  v_uid := auth.uid();
  IF v_uid IS NOT NULL THEN
    SELECT p.id, p.nome, p.role, COALESCE(p.supervisor_reserva, false)
      INTO v_actor_id, v_actor_nome, v_actor_role, v_sup_reserva
      FROM public.profiles p
     WHERE p.id = v_uid;

    IF v_actor_role = 'gestao' AND v_sup_reserva THEN
      v_detalhes := v_detalhes || jsonb_build_object('supervisor_reserva', true);
    END IF;
  END IF;

  IF v_actor_nome IS NULL THEN
    IF TG_TABLE_NAME = 'service_orders' AND TG_OP = 'INSERT' AND NULLIF(v_row ->> 'solicitante_nome', '') IS NOT NULL THEN
      v_actor_nome := v_row ->> 'solicitante_nome';
      v_actor_role := 'solicitante';
    ELSE
      v_actor_nome := 'Sistema';
      v_actor_role := 'sistema';
    END IF;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    v_detalhes := v_detalhes || jsonb_build_object('campos_alterados', to_jsonb(v_changed_cols));
  END IF;

  INSERT INTO public.audit_logs (
    service_order_id,
    actor_id,
    actor_nome,
    actor_role,
    modulo,
    entidade,
    entidade_id,
    entidade_label,
    operacao,
    severidade,
    acao,
    dados_anteriores,
    dados_novos,
    campos_alterados,
    detalhes,
    origem
  ) VALUES (
    v_service_order_id,
    v_actor_id,
    v_actor_nome,
    v_actor_role,
    v_modulo,
    v_entidade,
    v_entidade_id,
    v_entidade_label,
    TG_OP,
    v_severidade,
    v_acao,
    v_old_diff,
    v_new_diff,
    v_changed_cols,
    v_detalhes,
    'db_trigger'
  );

  RETURN NULL;
END;
$$;

-- Anexa o trigger AFTER INSERT OR UPDATE OR DELETE às 17 tabelas
DO $$
DECLARE
  v_table text;
  v_tables text[] := ARRAY[
    'service_orders',
    'service_order_assignees',
    'work_logs',
    'service_order_photos',
    'service_order_materials',
    'service_order_quotes',
    'cleaning_logs',
    'profiles',
    'user_certifications',
    'environments',
    'urgency_tags',
    'tag_certifications',
    'certifications',
    'waste_types',
    'waste_collection_settings',
    'role_definitions',
    'notification_settings'
  ];
BEGIN
  FOREACH v_table IN ARRAY v_tables LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_audit_%I ON public.%I', v_table, v_table);
    EXECUTE format(
      'CREATE TRIGGER trg_audit_%I AFTER INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.fn_audit_table_change()',
      v_table,
      v_table
    );
  END LOOP;
END
$$;

-- =============================================================================
-- 9. RLS E REALTIME EM public.audit_logs
-- =============================================================================

ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "audit_select_gestao" ON public.audit_logs;
DROP POLICY IF EXISTS "audit_select_admin_gestao" ON public.audit_logs;
DROP POLICY IF EXISTS "audit_select_supervisor_os" ON public.audit_logs;
DROP POLICY IF EXISTS "audit_insert_auth" ON public.audit_logs;

CREATE POLICY "audit_select_admin_gestao"
  ON public.audit_logs
  FOR SELECT
  TO authenticated
  USING (public.current_user_role() IN ('admin', 'gestao'));

CREATE POLICY "audit_select_supervisor_os"
  ON public.audit_logs
  FOR SELECT
  TO authenticated
  USING (public.is_effective_supervisor() AND service_order_id IS NOT NULL);

CREATE POLICY "audit_insert_auth"
  ON public.audit_logs
  FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) IS NOT NULL
    AND (actor_id IS NULL OR actor_id = (SELECT auth.uid()))
  );

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'audit_logs'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.audit_logs;
  END IF;
END
$$;

-- =============================================================================
-- 10. RPCs DE AUDITORIA OPERACIONAL 360° (SECURITY DEFINER)
-- =============================================================================

-- 10.1 Registrar evento operacional explícito (app/documentos/segurança)
CREATE OR REPLACE FUNCTION public.log_operational_event(
  p_acao text,
  p_modulo text DEFAULT 'SISTEMA',
  p_entidade text DEFAULT 'system',
  p_entidade_id text DEFAULT NULL,
  p_entidade_label text DEFAULT NULL,
  p_service_order_id uuid DEFAULT NULL,
  p_severidade text DEFAULT 'INFO',
  p_detalhes jsonb DEFAULT '{}'::jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_actor public.profiles%ROWTYPE;
  v_modulo text;
  v_severidade text;
  v_acao text;
  v_detalhes jsonb;
  v_row public.audit_logs%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Usuário não autenticado.';
  END IF;

  SELECT *
    INTO v_actor
    FROM public.profiles
   WHERE id = auth.uid()
     AND ativo = true;

  IF v_actor.id IS NULL THEN
    RAISE EXCEPTION 'Perfil inativo ou não encontrado.';
  END IF;

  v_acao := upper(trim(COALESCE(p_acao, '')));
  IF v_acao = '' THEN
    RAISE EXCEPTION 'Informe o código da ação auditada.';
  END IF;

  v_modulo := upper(trim(COALESCE(p_modulo, 'SISTEMA')));
  IF v_modulo NOT IN (
    'OS', 'LIMPEZA', 'RESIDUOS', 'USUARIOS', 'AMBIENTES',
    'CADASTROS', 'SEGURANCA', 'DOCUMENTOS', 'SISTEMA'
  ) THEN
    v_modulo := 'SISTEMA';
  END IF;

  v_severidade := upper(trim(COALESCE(p_severidade, 'INFO')));
  IF v_severidade NOT IN ('INFO', 'WARN', 'CRITICAL') THEN
    v_severidade := 'INFO';
  END IF;

  v_detalhes := public.sanitize_audit_payload(COALESCE(p_detalhes, '{}'::jsonb));
  IF v_actor.role = 'gestao' AND COALESCE(v_actor.supervisor_reserva, false) THEN
    v_detalhes := v_detalhes || jsonb_build_object('supervisor_reserva', true);
  END IF;

  INSERT INTO public.audit_logs (
    service_order_id,
    actor_id,
    actor_nome,
    actor_role,
    modulo,
    entidade,
    entidade_id,
    entidade_label,
    operacao,
    severidade,
    acao,
    detalhes,
    origem
  ) VALUES (
    p_service_order_id,
    v_actor.id,
    v_actor.nome,
    v_actor.role,
    v_modulo,
    COALESCE(NULLIF(trim(p_entidade), ''), CASE WHEN p_service_order_id IS NOT NULL THEN 'service_orders' ELSE 'system' END),
    COALESCE(NULLIF(trim(p_entidade_id), ''), p_service_order_id::text),
    NULLIF(trim(COALESCE(p_entidade_label, '')), ''),
    'ACTION',
    v_severidade,
    v_acao,
    v_detalhes,
    'app'
  )
  RETURNING * INTO v_row;

  RETURN jsonb_build_object(
    'ok', true,
    'id', v_row.id,
    'seq_num', v_row.seq_num,
    'event_hash', v_row.event_hash,
    'created_at', v_row.created_at
  );
END;
$$;

REVOKE ALL ON FUNCTION public.log_operational_event(text, text, text, text, text, uuid, text, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.log_operational_event(text, text, text, text, text, uuid, text, jsonb) TO authenticated;

-- 10.2 Consultar logs paginados + KPIs do período (admin/gestao apenas)
CREATE OR REPLACE FUNCTION public.list_audit_logs(
  p_search text DEFAULT NULL,
  p_modulo text DEFAULT NULL,
  p_operacao text DEFAULT NULL,
  p_severidade text DEFAULT NULL,
  p_actor_id uuid DEFAULT NULL,
  p_date_from timestamptz DEFAULT NULL,
  p_date_to timestamptz DEFAULT NULL,
  p_limit integer DEFAULT 50,
  p_offset integer DEFAULT 0
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role text;
  v_search text;
  v_modulo text;
  v_operacao text;
  v_severidade text;
  v_limit integer;
  v_offset integer;
  v_items jsonb;
  v_total bigint;
  v_stats jsonb;
BEGIN
  v_role := public.current_user_role();
  IF v_role IS NULL OR v_role NOT IN ('admin', 'gestao') THEN
    RAISE EXCEPTION 'Acesso negado: auditoria restrita a Administrador e Gestão.';
  END IF;

  v_search := NULLIF(trim(COALESCE(p_search, '')), '');
  v_modulo := NULLIF(upper(trim(COALESCE(p_modulo, ''))), '');
  IF v_modulo = 'TODOS' THEN v_modulo := NULL; END IF;

  v_operacao := NULLIF(upper(trim(COALESCE(p_operacao, ''))), '');
  IF v_operacao = 'TODAS' THEN v_operacao := NULL; END IF;

  v_severidade := NULLIF(upper(trim(COALESCE(p_severidade, ''))), '');
  IF v_severidade = 'TODAS' THEN v_severidade := NULL; END IF;

  v_limit := LEAST(GREATEST(COALESCE(p_limit, 50), 1), 2000);
  v_offset := GREATEST(COALESCE(p_offset, 0), 0);

  WITH filtered AS MATERIALIZED (
    SELECT a.*
      FROM public.audit_logs a
     WHERE (v_modulo IS NULL OR a.modulo = v_modulo)
       AND (v_operacao IS NULL OR a.operacao = v_operacao)
       AND (v_severidade IS NULL OR a.severidade = v_severidade)
       AND (p_actor_id IS NULL OR a.actor_id = p_actor_id)
       AND (p_date_from IS NULL OR a.created_at >= p_date_from)
       AND (p_date_to IS NULL OR a.created_at <= p_date_to)
       AND (
         v_search IS NULL
         OR a.actor_nome ILIKE '%' || v_search || '%'
         OR a.actor_role ILIKE '%' || v_search || '%'
         OR a.acao ILIKE '%' || v_search || '%'
         OR a.entidade ILIKE '%' || v_search || '%'
         OR COALESCE(a.entidade_id, '') ILIKE '%' || v_search || '%'
         OR COALESCE(a.entidade_label, '') ILIKE '%' || v_search || '%'
         OR COALESCE(a.event_hash, '') ILIKE '%' || v_search || '%'
         OR COALESCE(a.detalhes::text, '') ILIKE '%' || v_search || '%'
       )
  ),
  mod_counts AS (
    SELECT modulo, COUNT(*)::bigint AS qtd
      FROM filtered
     GROUP BY modulo
  ),
  paged AS (
    SELECT *
      FROM filtered
     ORDER BY created_at DESC, seq_num DESC
     LIMIT v_limit
    OFFSET v_offset
  )
  SELECT
    (SELECT COUNT(*)::bigint FROM filtered),
    COALESCE(
      (SELECT jsonb_agg(to_jsonb(p) ORDER BY p.created_at DESC, p.seq_num DESC) FROM paged p),
      '[]'::jsonb
    ),
    jsonb_build_object(
      'total_periodo', (SELECT COUNT(*)::bigint FROM filtered),
      'criticos', (SELECT COUNT(*)::bigint FROM filtered WHERE severidade = 'CRITICAL'),
      'alertas', (SELECT COUNT(*)::bigint FROM filtered WHERE severidade = 'WARN'),
      'atores_unicos', (SELECT COUNT(DISTINCT COALESCE(actor_id::text, actor_nome))::bigint FROM filtered),
      'por_modulo', COALESCE((SELECT jsonb_object_agg(modulo, qtd) FROM mod_counts), '{}'::jsonb)
    )
  INTO v_total, v_items, v_stats;

  RETURN jsonb_build_object(
    'items', v_items,
    'total', v_total,
    'stats', v_stats
  );
END;
$$;

REVOKE ALL ON FUNCTION public.list_audit_logs(text, text, text, text, uuid, timestamptz, timestamptz, integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_audit_logs(text, text, text, text, uuid, timestamptz, timestamptz, integer, integer) TO authenticated;

-- 10.3 Verificar integridade criptográfica completa da cadeia SHA-256
CREATE OR REPLACE FUNCTION public.verify_audit_chain()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_role text;
  r record;
  v_expected_prev text := 'GENESIS';
  v_expected_hash text;
  v_total_checked bigint := 0;
  v_broken_count bigint := 0;
  v_first_broken_id uuid;
  v_first_broken_seq bigint;
BEGIN
  v_role := public.current_user_role();
  IF v_role IS NULL OR v_role NOT IN ('admin', 'gestao') THEN
    RAISE EXCEPTION 'Acesso negado: verificação de integridade restrita a Administrador e Gestão.';
  END IF;

  FOR r IN
    SELECT *
      FROM public.audit_logs
     ORDER BY seq_num ASC
  LOOP
    v_total_checked := v_total_checked + 1;

    v_expected_hash := public.compute_audit_event_hash(
      r.prev_hash,
      r.actor_id,
      r.actor_nome,
      r.actor_role,
      r.modulo,
      r.entidade,
      r.entidade_id,
      r.operacao,
      r.acao,
      r.severidade,
      r.service_order_id,
      r.campos_alterados,
      r.detalhes
    );

    IF r.prev_hash IS DISTINCT FROM v_expected_prev
       OR r.event_hash IS DISTINCT FROM v_expected_hash THEN
      v_broken_count := v_broken_count + 1;
      IF v_first_broken_id IS NULL THEN
        v_first_broken_id := r.id;
        v_first_broken_seq := r.seq_num;
      END IF;
    END IF;

    v_expected_prev := COALESCE(r.event_hash, 'BROKEN');
  END LOOP;

  RETURN jsonb_build_object(
    'valid', (v_broken_count = 0),
    'total_checked', v_total_checked,
    'broken_count', v_broken_count,
    'first_broken_id', v_first_broken_id,
    'first_broken_seq', v_first_broken_seq,
    'checked_at', now()
  );
END;
$$;

REVOKE ALL ON FUNCTION public.verify_audit_chain() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.verify_audit_chain() TO authenticated;

-- 10.4 Trilha cronológica de auditoria de uma O.S. (admin/gestao/supervisor efetivo)
CREATE OR REPLACE FUNCTION public.get_service_order_audit_trail(
  p_service_order_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role text;
  v_result jsonb;
BEGIN
  v_role := public.current_user_role();
  IF v_role IS NULL OR (v_role NOT IN ('admin', 'gestao') AND NOT public.is_effective_supervisor()) THEN
    RAISE EXCEPTION 'Acesso negado: trilha da O.S. restrita a Administrador, Gestão e Supervisão.';
  END IF;

  IF p_service_order_id IS NULL THEN
    RETURN '[]'::jsonb;
  END IF;

  SELECT COALESCE(jsonb_agg(to_jsonb(t) ORDER BY t.created_at DESC, t.seq_num DESC), '[]'::jsonb)
    INTO v_result
    FROM (
      SELECT *
        FROM public.audit_logs a
       WHERE a.service_order_id = p_service_order_id
       ORDER BY a.created_at DESC, a.seq_num DESC
    ) t;

  RETURN v_result;
END;
$$;

REVOKE ALL ON FUNCTION public.get_service_order_audit_trail(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_service_order_audit_trail(uuid) TO authenticated;
