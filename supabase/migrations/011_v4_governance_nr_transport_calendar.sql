-- =============================================================================
-- SIG-Manut v4.0.0 — Migration 011
-- Governança de Equipamentos, Supervisor Reserva, Certificações/NRs, ARPT,
-- Transporte, Unidade Móvel, Configurações de Coleta e Calendário Operacional.
-- 100% idempotente e compatível com 007 (security hardening) e 008 (anon RLS).
-- Nota: mantém política temporária de senha mínima de 3 chars (fase de validação).
-- =============================================================================

-- =============================================================================
-- 1. NOVAS COLUNAS EM public.profiles
-- =============================================================================

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS pode_aprovar_equipamento boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS supervisor_reserva boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS avatar_url text;

-- =============================================================================
-- 2. FUNÇÕES AUXILIARES SECURITY DEFINER (RBAC v4)
-- =============================================================================

CREATE OR REPLACE FUNCTION public.is_effective_supervisor()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = auth.uid()
      AND p.ativo = true
      AND (
        p.role IN ('supervisor', 'admin')
        OR (p.role = 'gestao' AND p.supervisor_reserva = true)
      )
  );
$$;

REVOKE ALL ON FUNCTION public.is_effective_supervisor() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_effective_supervisor() TO authenticated;

CREATE OR REPLACE FUNCTION public.can_approve_equipment()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = auth.uid()
      AND p.ativo = true
      AND (
        p.role = 'admin'
        OR (p.role = 'gestao' AND p.pode_aprovar_equipamento = true)
      )
  );
$$;

REVOKE ALL ON FUNCTION public.can_approve_equipment() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_approve_equipment() TO authenticated;

-- =============================================================================
-- 3. COLUNAS EM urgency_tags E service_order_assignees
-- =============================================================================

ALTER TABLE public.urgency_tags
  ADD COLUMN IF NOT EXISTS exige_arpt boolean NOT NULL DEFAULT false;

ALTER TABLE public.service_order_assignees
  ADD COLUMN IF NOT EXISTS papel text NOT NULL DEFAULT 'EXECUTOR';

ALTER TABLE public.service_order_assignees
  DROP CONSTRAINT IF EXISTS service_order_assignees_papel_check;
ALTER TABLE public.service_order_assignees
  ADD CONSTRAINT service_order_assignees_papel_check
  CHECK (papel IN ('EXECUTOR', 'AUXILIAR'));

-- =============================================================================
-- 4. NOVAS COLUNAS E CONSTRAINTS EM public.service_orders
-- =============================================================================

ALTER TABLE public.service_orders
  ADD COLUMN IF NOT EXISTS autorizacao_status text NOT NULL DEFAULT 'NAO_APLICAVEL',
  ADD COLUMN IF NOT EXISTS autorizado_por uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS autorizado_por_nome text,
  ADD COLUMN IF NOT EXISTS autorizado_em timestamptz,
  ADD COLUMN IF NOT EXISTS autorizacao_observacoes text,
  ADD COLUMN IF NOT EXISTS terceiro_empresa text,
  ADD COLUMN IF NOT EXISTS terceiro_sap_processo text,
  ADD COLUMN IF NOT EXISTS terceiro_valor_final numeric(12,2),
  ADD COLUMN IF NOT EXISTS terceiro_periodo_inicio date,
  ADD COLUMN IF NOT EXISTS terceiro_periodo_fim date,
  ADD COLUMN IF NOT EXISTS mobile_local text,
  ADD COLUMN IF NOT EXISTS mobile_data_chegada date,
  ADD COLUMN IF NOT EXISTS mobile_data_instalacao date,
  ADD COLUMN IF NOT EXISTS mobile_data_desinstalacao date,
  ADD COLUMN IF NOT EXISTS mobile_data_saida date,
  ADD COLUMN IF NOT EXISTS transporte_tipo_carga text,
  ADD COLUMN IF NOT EXISTS transporte_descricao text,
  ADD COLUMN IF NOT EXISTS transporte_patrimonio text,
  ADD COLUMN IF NOT EXISTS transporte_origem text,
  ADD COLUMN IF NOT EXISTS transporte_destino text,
  ADD COLUMN IF NOT EXISTS transporte_data_hora timestamptz,
  ADD COLUMN IF NOT EXISTS exige_arpt boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS arpt_dados jsonb,
  ADD COLUMN IF NOT EXISTS planejado_hora_inicio text,
  ADD COLUMN IF NOT EXISTS planejado_hora_fim text;

-- Garante compatibilidade caso a coluna já existisse sem default
ALTER TABLE public.service_orders
  ALTER COLUMN autorizacao_status SET DEFAULT 'NAO_APLICAVEL';

UPDATE public.service_orders
SET autorizacao_status = 'NAO_APLICAVEL'
WHERE autorizacao_status IS NULL;

CREATE INDEX IF NOT EXISTS idx_service_orders_autorizacao_status
  ON public.service_orders(autorizacao_status);
CREATE INDEX IF NOT EXISTS idx_service_orders_autorizado_por
  ON public.service_orders(autorizado_por);
CREATE INDEX IF NOT EXISTS idx_service_orders_data_planejada
  ON public.service_orders(data_planejada);

-- Remove constraints CHECK antigas sobre categoria, finalidade, status,
-- autorizacao_status e transporte_tipo_carga independentemente do nome gerado.
-- Obs.: em regex POSIX do PostgreSQL, word boundary é \y (não \b).
DO $$
DECLARE
  r record;
BEGIN
  FOR r IN
    SELECT DISTINCT c.conname
    FROM pg_constraint c
    JOIN pg_class t ON t.oid = c.conrelid
    JOIN pg_namespace n ON n.oid = t.relnamespace
    LEFT JOIN pg_attribute a ON a.attrelid = t.oid AND a.attnum = ANY(c.conkey)
    WHERE n.nspname = 'public'
      AND t.relname = 'service_orders'
      AND c.contype = 'c'
      AND (
        (array_length(c.conkey, 1) = 1 AND a.attname IN ('categoria', 'finalidade', 'status', 'autorizacao_status', 'transporte_tipo_carga'))
        OR (
          c.conkey IS NULL
          AND pg_get_constraintdef(c.oid) ~* '\y(categoria|finalidade|autorizacao_status|transporte_tipo_carga)\y'
        )
      )
  LOOP
    EXECUTE format('ALTER TABLE public.service_orders DROP CONSTRAINT IF EXISTS %I', r.conname);
  END LOOP;
END
$$;

ALTER TABLE public.service_orders
  DROP CONSTRAINT IF EXISTS service_orders_categoria_check,
  DROP CONSTRAINT IF EXISTS service_orders_finalidade_check,
  DROP CONSTRAINT IF EXISTS service_orders_status_check,
  DROP CONSTRAINT IF EXISTS service_orders_autorizacao_status_check,
  DROP CONSTRAINT IF EXISTS service_orders_transporte_tipo_carga_check;

ALTER TABLE public.service_orders
  ADD CONSTRAINT service_orders_categoria_check
  CHECK (categoria IN ('PREDIAL', 'EQUIPAMENTO', 'UNIDADE_MOVEL', 'COLETA_RESIDUOS', 'TRANSPORTE'));

ALTER TABLE public.service_orders
  ADD CONSTRAINT service_orders_finalidade_check
  CHECK (finalidade IN ('PREDITIVA', 'PREVENTIVA', 'CORRETIVA', 'MELHORIA', 'COLETA', 'INSTALACAO', 'DESINSTALACAO', 'TRANSPORTE'));

ALTER TABLE public.service_orders
  ADD CONSTRAINT service_orders_status_check
  CHECK (status IN (
    'novo',
    'aguardando_autorizacao',
    'em_cotacao_terceiro',
    'planejado',
    'em_execucao',
    'aguardando_material',
    'aguardando_aprovacao',
    'finalizado',
    'reprovado',
    'cancelado'
  ));

ALTER TABLE public.service_orders
  ADD CONSTRAINT service_orders_autorizacao_status_check
  CHECK (autorizacao_status IN (
    'NAO_APLICAVEL',
    'PENDENTE',
    'EM_COTACAO',
    'APROVADO_INTERNO',
    'APROVADO_TERCEIRO',
    'RECUSADO'
  ));

ALTER TABLE public.service_orders
  ADD CONSTRAINT service_orders_transporte_tipo_carga_check
  CHECK (transporte_tipo_carga IS NULL OR transporte_tipo_carga IN ('MATERIAL', 'EQUIPAMENTO'));

-- =============================================================================
-- 5. NOVAS TABELAS (+ SEED IDEMPOTENTE + ÍNDICES + RLS + REALTIME)
-- =============================================================================

-- 5.1 Catálogo de Certificações / NRs
CREATE TABLE IF NOT EXISTS public.certifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  codigo text UNIQUE NOT NULL,
  nome text NOT NULL,
  descricao text,
  exige_arpt boolean NOT NULL DEFAULT false,
  ativo boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.certifications (codigo, nome, descricao, exige_arpt, ativo)
VALUES
  ('NR-10', 'Segurança em Instalações e Serviços em Eletricidade', 'Trabalhos em instalações elétricas de baixa tensão.', true, true),
  ('NR-10 SEP', 'Sistema Elétrico de Potência (Alta Tensão)', 'Complemento SEP para trabalhos em alta tensão.', true, true),
  ('NR-12', 'Segurança no Trabalho em Máquinas e Equipamentos', 'Intervenções e manutenção em máquinas e equipamentos industriais.', false, true),
  ('NR-18', 'Condições e Meio Ambiente de Trabalho na Construção', 'Serviços prediais, reformas e obras civis.', false, true),
  ('NR-33', 'Segurança e Saúde nos Trabalhos em Espaços Confinados', 'Entrada e trabalho em espaços confinados.', true, true),
  ('NR-35', 'Trabalho em Altura', 'Atividades acima de 2,0 m com risco de queda.', true, true),
  ('TQ', 'Trabalho a Quente', 'Soldagem, corte, esmerilhamento e atividades com geração de calor/centelha.', true, true),
  ('NR-11', 'Transporte, Movimentação, Armazenagem e Manuseio de Materiais', 'Operação de empilhadeiras, paleteiras, talhas e transporte de cargas.', false, true)
ON CONFLICT (codigo) DO NOTHING;

ALTER TABLE public.certifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS certifications_select_auth ON public.certifications;
DROP POLICY IF EXISTS certifications_write_supervisor ON public.certifications;

CREATE POLICY certifications_select_auth
  ON public.certifications
  FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY certifications_write_supervisor
  ON public.certifications
  FOR ALL
  TO authenticated
  USING (public.is_effective_supervisor())
  WITH CHECK (public.is_effective_supervisor());

-- 5.2 Certificações por Colaborador
CREATE TABLE IF NOT EXISTS public.user_certifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  certification_id uuid NOT NULL REFERENCES public.certifications(id) ON DELETE CASCADE,
  validade date NULL,
  numero_registro text NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (profile_id, certification_id)
);

CREATE INDEX IF NOT EXISTS idx_user_certifications_profile_id
  ON public.user_certifications(profile_id);
CREATE INDEX IF NOT EXISTS idx_user_certifications_certification_id
  ON public.user_certifications(certification_id);

ALTER TABLE public.user_certifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS user_certifications_select_auth ON public.user_certifications;
DROP POLICY IF EXISTS user_certifications_write_hierarchy ON public.user_certifications;

CREATE POLICY user_certifications_select_auth
  ON public.user_certifications
  FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY user_certifications_write_hierarchy
  ON public.user_certifications
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.profiles actor
      WHERE actor.id = (select auth.uid())
        AND actor.ativo = true
        AND (
          actor.role = 'admin'
          OR (
            (actor.role IN ('gestao', 'supervisor') OR public.is_effective_supervisor())
            AND NOT EXISTS (
              SELECT 1
              FROM public.profiles target
              WHERE target.id = user_certifications.profile_id
                AND target.role = 'admin'
            )
          )
        )
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.profiles actor
      WHERE actor.id = (select auth.uid())
        AND actor.ativo = true
        AND (
          actor.role = 'admin'
          OR (
            (actor.role IN ('gestao', 'supervisor') OR public.is_effective_supervisor())
            AND NOT EXISTS (
              SELECT 1
              FROM public.profiles target
              WHERE target.id = user_certifications.profile_id
                AND target.role = 'admin'
            )
          )
        )
    )
  );

-- 5.3 Vínculo Etiqueta de Urgência <-> Certificações Obrigatórias (leitura pública sem current_user_role)
CREATE TABLE IF NOT EXISTS public.tag_certifications (
  urgency_tag_id uuid NOT NULL REFERENCES public.urgency_tags(id) ON DELETE CASCADE,
  certification_id uuid NOT NULL REFERENCES public.certifications(id) ON DELETE CASCADE,
  PRIMARY KEY (urgency_tag_id, certification_id)
);

CREATE INDEX IF NOT EXISTS idx_tag_certifications_certification_id
  ON public.tag_certifications(certification_id);

ALTER TABLE public.tag_certifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tag_certifications_select_public ON public.tag_certifications;
DROP POLICY IF EXISTS tag_certifications_write_supervisor ON public.tag_certifications;

CREATE POLICY tag_certifications_select_public
  ON public.tag_certifications
  FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY tag_certifications_write_supervisor
  ON public.tag_certifications
  FOR ALL
  TO authenticated
  USING (public.is_effective_supervisor())
  WITH CHECK (public.is_effective_supervisor());

-- 5.4 Configurações de Coleta de Resíduos (singleton id=1, leitura pública sem current_user_role)
CREATE TABLE IF NOT EXISTS public.waste_collection_settings (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  dias_semana text[] NOT NULL DEFAULT ARRAY['SEG', 'TER', 'QUA', 'QUI', 'SEX'],
  horario_inicio text NOT NULL DEFAULT '08:00',
  horario_fim text NOT NULL DEFAULT '17:00',
  janelas_extras text,
  observacoes text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_waste_collection_settings_updated_at ON public.waste_collection_settings;
CREATE TRIGGER trg_waste_collection_settings_updated_at
  BEFORE UPDATE ON public.waste_collection_settings
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

INSERT INTO public.waste_collection_settings (id)
VALUES (1)
ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.waste_collection_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS waste_collection_settings_select_public ON public.waste_collection_settings;
DROP POLICY IF EXISTS waste_collection_settings_write_supervisor ON public.waste_collection_settings;

CREATE POLICY waste_collection_settings_select_public
  ON public.waste_collection_settings
  FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY waste_collection_settings_write_supervisor
  ON public.waste_collection_settings
  FOR ALL
  TO authenticated
  USING (public.is_effective_supervisor())
  WITH CHECK (public.is_effective_supervisor());

-- 5.5 Cotações de Terceiros (Equipamentos)
CREATE TABLE IF NOT EXISTS public.service_order_quotes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  service_order_id uuid NOT NULL REFERENCES public.service_orders(id) ON DELETE CASCADE,
  fornecedor text NOT NULL,
  cnpj text,
  valor numeric(12,2) NOT NULL DEFAULT 0,
  prazo_execucao text,
  observacoes text,
  selecionada boolean NOT NULL DEFAULT false,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_service_order_quotes_so_id
  ON public.service_order_quotes(service_order_id);
CREATE INDEX IF NOT EXISTS idx_service_order_quotes_created_by
  ON public.service_order_quotes(created_by);

ALTER TABLE public.service_order_quotes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS quotes_select_staff ON public.service_order_quotes;
DROP POLICY IF EXISTS quotes_write_approvers ON public.service_order_quotes;

CREATE POLICY quotes_select_staff
  ON public.service_order_quotes
  FOR SELECT
  TO authenticated
  USING (
    public.current_user_role() IN ('supervisor', 'gestao', 'admin')
    OR public.is_effective_supervisor()
  );

CREATE POLICY quotes_write_approvers
  ON public.service_order_quotes
  FOR ALL
  TO authenticated
  USING (public.can_approve_equipment())
  WITH CHECK (public.can_approve_equipment());

-- Realtime publication para as 5 novas tabelas
DO $$
DECLARE
  v_table text;
  v_tables text[] := ARRAY[
    'certifications',
    'user_certifications',
    'tag_certifications',
    'waste_collection_settings',
    'service_order_quotes'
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
END
$$;

-- =============================================================================
-- 6. ATUALIZAÇÃO DOS TRIGGERS guard_profile_update E guard_service_order_update
-- =============================================================================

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

  SELECT role INTO v_actor_role
  FROM public.profiles
  WHERE id = auth.uid() AND ativo = true;

  IF v_actor_role IS NULL THEN
    RAISE EXCEPTION 'Perfil inativo ou não encontrado.';
  END IF;

  IF v_actor_role = 'admin' THEN
    RETURN NEW;
  END IF;

  -- Ninguém (exceto admin) altera o próprio role, status ativo ou delegações de governança
  IF NEW.id = auth.uid() THEN
    IF NEW.role IS DISTINCT FROM OLD.role
       OR NEW.ativo IS DISTINCT FROM OLD.ativo
       OR NEW.pode_aprovar_equipamento IS DISTINCT FROM OLD.pode_aprovar_equipamento
       OR NEW.supervisor_reserva IS DISTINCT FROM OLD.supervisor_reserva THEN
      RAISE EXCEPTION 'Não é permitido alterar seu próprio nível de acesso, status ou delegações.';
    END IF;
    RETURN NEW;
  END IF;

  IF v_actor_role = 'gestao' THEN
    IF OLD.role = 'admin' OR NEW.role = 'admin' THEN
      RAISE EXCEPTION 'Gestão não pode interagir com o nível admin.';
    END IF;
    RETURN NEW;
  ELSIF public.is_effective_supervisor() THEN
    IF OLD.role IN ('admin', 'gestao') OR NEW.role IN ('admin', 'gestao') THEN
      RAISE EXCEPTION 'Supervisor não pode interagir com admin ou gestão.';
    END IF;
    IF NEW.pode_aprovar_equipamento IS DISTINCT FROM OLD.pode_aprovar_equipamento
       OR NEW.supervisor_reserva IS DISTINCT FROM OLD.supervisor_reserva THEN
      RAISE EXCEPTION 'Supervisor não pode alterar delegações de gestão.';
    END IF;
    RETURN NEW;
  ELSE
    RAISE EXCEPTION 'Sem permissão para alterar outro usuário.';
  END IF;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_profile_update ON public.profiles;
CREATE TRIGGER trg_guard_profile_update
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_profile_update();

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

  SELECT role INTO v_actor_role
  FROM public.profiles
  WHERE id = auth.uid() AND ativo = true;

  IF v_actor_role IS NULL THEN
    RAISE EXCEPTION 'Perfil inativo ou não encontrado.';
  END IF;

  IF v_actor_role = 'admin' OR public.is_effective_supervisor() THEN
    RETURN NEW;
  END IF;

  -- Gestão autorizada a aprovar/cotar equipamentos (somente categoria EQUIPAMENTO)
  IF v_actor_role = 'gestao' AND public.can_approve_equipment() THEN
    IF OLD.categoria <> 'EQUIPAMENTO' OR NEW.categoria <> 'EQUIPAMENTO' THEN
      RAISE EXCEPTION 'Gestão autorizada pode deliberar apenas sobre O.S. de Equipamento.';
    END IF;

    IF NEW.numero_os IS DISTINCT FROM OLD.numero_os
       OR NEW.relato_tecnico IS DISTINCT FROM OLD.relato_tecnico
       OR NEW.concluido_em IS DISTINCT FROM OLD.concluido_em
       OR NEW.execucao_iniciada_em IS DISTINCT FROM OLD.execucao_iniciada_em
       OR NEW.execucao_iniciada_por IS DISTINCT FROM OLD.execucao_iniciada_por
       OR NEW.execucao_iniciada_por_nome IS DISTINCT FROM OLD.execucao_iniciada_por_nome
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
      RAISE EXCEPTION 'Gestão não pode alterar campos de execução técnica, triagem ou homologação final.';
    END IF;

    IF NEW.status IS DISTINCT FROM OLD.status
       AND NEW.status NOT IN ('novo', 'aguardando_autorizacao', 'em_cotacao_terceiro', 'cancelado') THEN
      RAISE EXCEPTION 'Transição de status não permitida para autorização de equipamento.';
    END IF;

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
       OR NEW.email_aprovacao_enviado IS DISTINCT FROM OLD.email_aprovacao_enviado
       OR NEW.autorizacao_status IS DISTINCT FROM OLD.autorizacao_status
       OR NEW.autorizado_por IS DISTINCT FROM OLD.autorizado_por
       OR NEW.autorizado_por_nome IS DISTINCT FROM OLD.autorizado_por_nome
       OR NEW.autorizado_em IS DISTINCT FROM OLD.autorizado_em
       OR NEW.autorizacao_observacoes IS DISTINCT FROM OLD.autorizacao_observacoes
       OR NEW.terceiro_empresa IS DISTINCT FROM OLD.terceiro_empresa
       OR NEW.terceiro_sap_processo IS DISTINCT FROM OLD.terceiro_sap_processo
       OR NEW.terceiro_valor_final IS DISTINCT FROM OLD.terceiro_valor_final
       OR NEW.terceiro_periodo_inicio IS DISTINCT FROM OLD.terceiro_periodo_inicio
       OR NEW.terceiro_periodo_fim IS DISTINCT FROM OLD.terceiro_periodo_fim
       OR NEW.exige_arpt IS DISTINCT FROM OLD.exige_arpt THEN
      RAISE EXCEPTION 'Oficial não tem permissão para alterar campos de triagem, aprovação, autorização ou auditoria.';
    END IF;

    IF NEW.status IN ('finalizado', 'cancelado')
       OR (NEW.status IS DISTINCT FROM OLD.status AND NEW.status IN ('aguardando_autorizacao', 'em_cotacao_terceiro')) THEN
      RAISE EXCEPTION 'Apenas o Supervisor/Gestão pode aplicar este status à O.S.';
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

-- =============================================================================
-- 7. ATUALIZAÇÃO DAS RPCs admin_create_user E admin_update_user
-- =============================================================================

DO $$
DECLARE
  r record;
BEGIN
  FOR r IN
    SELECT p.oid::regprocedure AS sig
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname IN ('admin_create_user', 'admin_update_user')
  LOOP
    EXECUTE format('DROP FUNCTION IF EXISTS %s', r.sig);
  END LOOP;
END
$$;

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
  p_avatar_url text DEFAULT NULL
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
    jsonb_build_object('nome', trim(p_nome), 'nif', trim(p_nif), 'role', p_role, 'cargo', NULLIF(trim(COALESCE(p_cargo, '')), '')),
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
    id, nome, cargo, email, nif, role, setor, especialidade, ativo,
    pode_aprovar_equipamento, supervisor_reserva, avatar_url
  ) VALUES (
    v_uid, trim(p_nome), NULLIF(trim(COALESCE(p_cargo, '')), ''), v_email, trim(p_nif), p_role,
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
      'role', p_role,
      'cargo', p_cargo,
      'pode_aprovar_equipamento', v_pode_aprovar,
      'supervisor_reserva', v_sup_reserva
    )
  );

  RETURN jsonb_build_object(
    'id', v_uid,
    'nome', trim(p_nome),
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

REVOKE ALL ON FUNCTION public.admin_create_user(text, text, text, text, text, text, text, text, boolean, boolean, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_create_user(text, text, text, text, text, text, text, text, boolean, boolean, text) TO authenticated;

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
  p_avatar_url text DEFAULT NULL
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
      -- Não pode conceder/alterar delegações para si próprio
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

  UPDATE public.profiles SET
    nome = trim(p_nome),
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
    'role', v_final_role,
    'ativo', v_final_ativo,
    'pode_aprovar_equipamento', v_final_pode_aprovar,
    'supervisor_reserva', v_final_sup_reserva,
    'avatar_url', v_final_avatar
  );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_update_user(uuid, text, text, text, text, text, boolean, text, text, boolean, boolean, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_update_user(uuid, text, text, text, text, text, boolean, text, text, boolean, boolean, text) TO authenticated;

-- =============================================================================
-- 8. ATUALIZAÇÃO DAS POLICIES RLS (is_effective_supervisor / can_approve_equipment)
--    anon NUNCA chama current_user_role() ou funções restritas.
-- =============================================================================

-- 8.1 environments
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
  USING (
    public.current_user_role() IN ('supervisor', 'gestao', 'admin')
    OR public.is_effective_supervisor()
  );

CREATE POLICY env_write_admin
  ON public.environments
  FOR ALL
  TO authenticated
  USING (public.is_effective_supervisor())
  WITH CHECK (public.is_effective_supervisor());

-- 8.2 urgency_tags
DROP POLICY IF EXISTS tags_write_supervisor ON public.urgency_tags;

CREATE POLICY tags_write_supervisor
  ON public.urgency_tags
  FOR ALL
  TO authenticated
  USING (public.is_effective_supervisor())
  WITH CHECK (public.is_effective_supervisor());

-- 8.3 waste_types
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
  USING (
    public.current_user_role() IN ('supervisor', 'gestao', 'admin')
    OR public.is_effective_supervisor()
  );

CREATE POLICY waste_types_write_supervisor
  ON public.waste_types
  FOR ALL
  TO authenticated
  USING (public.is_effective_supervisor())
  WITH CHECK (public.is_effective_supervisor());

-- 8.4 service_orders
DROP POLICY IF EXISTS os_insert_qr_public ON public.service_orders;
CREATE POLICY os_insert_qr_public
  ON public.service_orders
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    length(trim(solicitante_nome)) >= 2
    AND length(trim(solicitante_nif)) >= 2
    AND solicitante_email LIKE '%@%'
    AND (
      (categoria = 'COLETA_RESIDUOS' AND status = 'novo' AND cardinality(residuos_tipos) >= 1)
      OR (
        categoria = 'TRANSPORTE'
        AND status = 'novo'
        AND length(trim(COALESCE(transporte_origem, ''))) >= 2
        AND length(trim(COALESCE(transporte_destino, ''))) >= 2
        AND length(trim(COALESCE(transporte_descricao, ''))) >= 2
      )
      OR (
        categoria = 'EQUIPAMENTO'
        AND status = 'aguardando_autorizacao'
        AND length(trim(descricao)) >= 5
      )
      OR (
        categoria IN ('PREDIAL', 'UNIDADE_MOVEL')
        AND status = 'novo'
        AND length(trim(descricao)) >= 5
      )
    )
  );

DROP POLICY IF EXISTS os_select_internal ON public.service_orders;
CREATE POLICY os_select_internal
  ON public.service_orders
  FOR SELECT
  TO authenticated
  USING (
    public.current_user_role() IN ('supervisor', 'gestao', 'admin')
    OR public.is_effective_supervisor()
    OR EXISTS (
      SELECT 1 FROM public.service_order_assignees soa
      WHERE soa.service_order_id = id AND soa.profile_id = (select auth.uid())
    )
  );

DROP POLICY IF EXISTS os_update_internal ON public.service_orders;
CREATE POLICY os_update_internal
  ON public.service_orders
  FOR UPDATE
  TO authenticated
  USING (
    public.is_effective_supervisor()
    OR (public.can_approve_equipment() AND categoria = 'EQUIPAMENTO')
    OR (
      public.current_user_role() = 'auxiliar'
      AND EXISTS (
        SELECT 1 FROM public.service_order_assignees soa
        WHERE soa.service_order_id = id AND soa.profile_id = (select auth.uid())
      )
    )
  )
  WITH CHECK (
    public.is_effective_supervisor()
    OR (public.can_approve_equipment() AND categoria = 'EQUIPAMENTO')
    OR (
      public.current_user_role() = 'auxiliar'
      AND EXISTS (
        SELECT 1 FROM public.service_order_assignees soa
        WHERE soa.service_order_id = id AND soa.profile_id = (select auth.uid())
      )
    )
  );

-- 8.5 service_order_assignees
DROP POLICY IF EXISTS assignees_write_supervisor ON public.service_order_assignees;
CREATE POLICY assignees_write_supervisor
  ON public.service_order_assignees
  FOR ALL
  TO authenticated
  USING (public.is_effective_supervisor())
  WITH CHECK (public.is_effective_supervisor());

-- 8.6 service_order_photos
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
    etapa = 'ABERTURA'::text
    OR public.is_effective_supervisor()
    OR public.current_user_role() = 'auxiliar'
  );

-- 8.7 work_logs
DROP POLICY IF EXISTS worklogs_insert_exec ON public.work_logs;
DROP POLICY IF EXISTS worklogs_update_exec ON public.work_logs;
DROP POLICY IF EXISTS worklogs_delete_exec ON public.work_logs;

CREATE POLICY worklogs_insert_exec
  ON public.work_logs
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_effective_supervisor()
    OR (
      public.current_user_role() = 'auxiliar'
      AND EXISTS (
        SELECT 1 FROM public.service_order_assignees soa
        WHERE soa.service_order_id = work_logs.service_order_id
          AND soa.profile_id = (select auth.uid())
      )
    )
  );

CREATE POLICY worklogs_update_exec
  ON public.work_logs
  FOR UPDATE
  TO authenticated
  USING (
    public.is_effective_supervisor()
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
    public.is_effective_supervisor()
    OR (
      public.current_user_role() = 'auxiliar'
      AND EXISTS (
        SELECT 1 FROM public.service_order_assignees soa
        WHERE soa.service_order_id = work_logs.service_order_id
          AND soa.profile_id = (select auth.uid())
      )
    )
  );

CREATE POLICY worklogs_delete_exec
  ON public.work_logs
  FOR DELETE
  TO authenticated
  USING (
    public.is_effective_supervisor()
    OR (
      public.current_user_role() = 'auxiliar'
      AND EXISTS (
        SELECT 1 FROM public.service_order_assignees soa
        WHERE soa.service_order_id = work_logs.service_order_id
          AND soa.profile_id = (select auth.uid())
      )
    )
  );

-- 8.8 service_order_materials
DROP POLICY IF EXISTS materials_insert_exec ON public.service_order_materials;
DROP POLICY IF EXISTS materials_update_exec ON public.service_order_materials;
DROP POLICY IF EXISTS materials_delete_exec ON public.service_order_materials;

CREATE POLICY materials_insert_exec
  ON public.service_order_materials
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_effective_supervisor()
    OR (
      public.current_user_role() = 'auxiliar'
      AND EXISTS (
        SELECT 1 FROM public.service_order_assignees soa
        WHERE soa.service_order_id = service_order_materials.service_order_id
          AND soa.profile_id = (select auth.uid())
      )
    )
  );

CREATE POLICY materials_update_exec
  ON public.service_order_materials
  FOR UPDATE
  TO authenticated
  USING (
    public.is_effective_supervisor()
    OR (
      public.current_user_role() = 'auxiliar'
      AND EXISTS (
        SELECT 1 FROM public.service_order_assignees soa
        WHERE soa.service_order_id = service_order_materials.service_order_id
          AND soa.profile_id = (select auth.uid())
      )
    )
  )
  WITH CHECK (
    public.is_effective_supervisor()
    OR (
      public.current_user_role() = 'auxiliar'
      AND EXISTS (
        SELECT 1 FROM public.service_order_assignees soa
        WHERE soa.service_order_id = service_order_materials.service_order_id
          AND soa.profile_id = (select auth.uid())
      )
    )
  );

CREATE POLICY materials_delete_exec
  ON public.service_order_materials
  FOR DELETE
  TO authenticated
  USING (public.is_effective_supervisor());

-- 8.9 cleaning_logs
DROP POLICY IF EXISTS cleaning_select_policy ON public.cleaning_logs;
CREATE POLICY cleaning_select_policy
  ON public.cleaning_logs
  FOR SELECT
  TO authenticated
  USING (
    public.current_user_role() IN ('admin', 'gestao', 'supervisor')
    OR public.is_effective_supervisor()
    OR profissional_id = (select auth.uid())
  );

-- 8.10 notification_settings
DROP POLICY IF EXISTS settings_select_internal ON public.notification_settings;
DROP POLICY IF EXISTS settings_write_supervisor ON public.notification_settings;

CREATE POLICY settings_select_internal
  ON public.notification_settings
  FOR SELECT
  TO authenticated
  USING (
    public.current_user_role() IN ('supervisor', 'gestao', 'admin')
    OR public.is_effective_supervisor()
  );

CREATE POLICY settings_write_supervisor
  ON public.notification_settings
  FOR ALL
  TO authenticated
  USING (public.is_effective_supervisor())
  WITH CHECK (public.is_effective_supervisor());

-- 8.11 in_app_notifications (supervisor reserva também visualiza alertas de supervisor)
DROP POLICY IF EXISTS notif_select_internal ON public.in_app_notifications;
DROP POLICY IF EXISTS notif_update_read ON public.in_app_notifications;

CREATE POLICY notif_select_internal
  ON public.in_app_notifications
  FOR SELECT
  TO authenticated
  USING (
    target_role = 'todos'
    OR target_role = public.current_user_role()
    OR (target_role = 'supervisor' AND public.is_effective_supervisor())
    OR target_profile_id = (select auth.uid())
    OR public.current_user_role() = 'admin'
  );

CREATE POLICY notif_update_read
  ON public.in_app_notifications
  FOR UPDATE
  TO authenticated
  USING (
    target_role = 'todos'
    OR target_role = public.current_user_role()
    OR (target_role = 'supervisor' AND public.is_effective_supervisor())
    OR target_profile_id = (select auth.uid())
    OR public.current_user_role() = 'admin'
  );

-- =============================================================================
-- 9. ATUALIZAÇÃO DA RPC PÚBLICA create_public_service_order (19 PARÂMETROS)
-- =============================================================================

DO $$
DECLARE
  r record;
BEGIN
  FOR r IN
    SELECT p.oid::regprocedure AS sig
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname = 'create_public_service_order'
  LOOP
    EXECUTE format('DROP FUNCTION IF EXISTS %s', r.sig);
  END LOOP;
END
$$;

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
  p_residuos_tipos text[] DEFAULT '{}',
  p_extra jsonb DEFAULT '{}'::jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row public.service_orders%ROWTYPE;
  v_extra jsonb := COALESCE(p_extra, '{}'::jsonb);
  v_residuos text[] := '{}';
  v_finalidade text;
  v_descricao text;
  v_status text := 'novo';
  v_autorizacao_status text := 'NAO_APLICAVEL';
  v_mobile_local text;
  v_mobile_data_chegada date;
  v_mobile_data_instalacao date;
  v_mobile_data_desinstalacao date;
  v_mobile_data_saida date;
  v_transporte_tipo_carga text;
  v_transporte_descricao text;
  v_transporte_patrimonio text;
  v_transporte_origem text;
  v_transporte_destino text;
  v_transporte_data_hora timestamptz;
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

  v_descricao := COALESCE(trim(p_descricao), '');

  IF p_categoria = 'COLETA_RESIDUOS' THEN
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

  ELSIF p_categoria = 'EQUIPAMENTO' THEN
    IF length(v_descricao) < 5 THEN
      RAISE EXCEPTION 'Descreva o problema com pelo menos 5 caracteres.';
    END IF;

    v_status := 'aguardando_autorizacao';
    v_autorizacao_status := 'PENDENTE';
    v_finalidade := COALESCE(NULLIF(trim(p_finalidade), ''), 'CORRETIVA');

  ELSIF p_categoria = 'UNIDADE_MOVEL' THEN
    IF length(v_descricao) < 5 THEN
      RAISE EXCEPTION 'Descreva o problema com pelo menos 5 caracteres.';
    END IF;

    v_finalidade := COALESCE(NULLIF(trim(p_finalidade), ''), 'CORRETIVA');
    v_mobile_local := NULLIF(trim(COALESCE(v_extra ->> 'mobile_local', '')), '');
    v_mobile_data_chegada := NULLIF(trim(COALESCE(v_extra ->> 'mobile_data_chegada', '')), '')::date;
    v_mobile_data_instalacao := NULLIF(trim(COALESCE(v_extra ->> 'mobile_data_instalacao', '')), '')::date;
    v_mobile_data_desinstalacao := NULLIF(trim(COALESCE(v_extra ->> 'mobile_data_desinstalacao', '')), '')::date;
    v_mobile_data_saida := NULLIF(trim(COALESCE(v_extra ->> 'mobile_data_saida', '')), '')::date;

  ELSIF p_categoria = 'TRANSPORTE' THEN
    v_transporte_tipo_carga := upper(COALESCE(NULLIF(trim(v_extra ->> 'transporte_tipo_carga'), ''), 'MATERIAL'));
    IF v_transporte_tipo_carga NOT IN ('MATERIAL', 'EQUIPAMENTO') THEN
      RAISE EXCEPTION 'Tipo de carga inválido para transporte (use MATERIAL ou EQUIPAMENTO).';
    END IF;

    v_transporte_descricao := NULLIF(trim(COALESCE(v_extra ->> 'transporte_descricao', '')), '');
    v_transporte_patrimonio := NULLIF(trim(COALESCE(v_extra ->> 'transporte_patrimonio', '')), '');
    v_transporte_origem := NULLIF(trim(COALESCE(v_extra ->> 'transporte_origem', '')), '');
    v_transporte_destino := NULLIF(trim(COALESCE(v_extra ->> 'transporte_destino', '')), '');
    v_transporte_data_hora := NULLIF(trim(COALESCE(v_extra ->> 'transporte_data_hora', '')), '')::timestamptz;

    IF v_transporte_origem IS NULL OR length(v_transporte_origem) < 2 THEN
      RAISE EXCEPTION 'Informe a origem do transporte.';
    END IF;
    IF v_transporte_destino IS NULL OR length(v_transporte_destino) < 2 THEN
      RAISE EXCEPTION 'Informe o destino do transporte.';
    END IF;
    IF v_transporte_descricao IS NULL OR length(v_transporte_descricao) < 2 THEN
      RAISE EXCEPTION 'Informe a descrição da carga para transporte.';
    END IF;

    v_finalidade := 'TRANSPORTE';
    IF length(v_descricao) < 5 THEN
      v_descricao := v_transporte_descricao;
    END IF;

  ELSE
    IF length(v_descricao) < 5 THEN
      RAISE EXCEPTION 'Descreva o problema com pelo menos 5 caracteres.';
    END IF;

    v_finalidade := COALESCE(NULLIF(trim(p_finalidade), ''), 'CORRETIVA');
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
    autorizacao_status,
    solicitante_nome,
    solicitante_nif,
    solicitante_email,
    descricao,
    residuos_tipos,
    mobile_local,
    mobile_data_chegada,
    mobile_data_instalacao,
    mobile_data_desinstalacao,
    mobile_data_saida,
    transporte_tipo_carga,
    transporte_descricao,
    transporte_patrimonio,
    transporte_origem,
    transporte_destino,
    transporte_data_hora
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
    v_status,
    v_autorizacao_status,
    trim(p_solicitante_nome),
    trim(p_solicitante_nif),
    trim(p_solicitante_email),
    v_descricao,
    v_residuos,
    v_mobile_local,
    v_mobile_data_chegada,
    v_mobile_data_instalacao,
    v_mobile_data_desinstalacao,
    v_mobile_data_saida,
    v_transporte_tipo_carga,
    v_transporte_descricao,
    v_transporte_patrimonio,
    v_transporte_origem,
    v_transporte_destino,
    v_transporte_data_hora
  )
  RETURNING * INTO v_row;

  -- Notificações in-app atômicas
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
  ELSIF v_row.categoria = 'EQUIPAMENTO' THEN
    INSERT INTO public.in_app_notifications (
      service_order_id, target_role, titulo, mensagem, tipo
    ) VALUES
      (
        v_row.id,
        'gestao',
        'Autorização pendente — Equipamento',
        v_row.numero_os || ' · ' || v_row.environment_nome || COALESCE(' — ' || v_row.equipamento_nome, '') || ' (aberta por ' || v_row.solicitante_nome || ')',
        'ABERTURA'
      ),
      (
        v_row.id,
        'supervisor',
        'Nova O.S. de Equipamento (aguardando gestão)',
        v_row.numero_os || ' · ' || v_row.environment_nome || COALESCE(' — ' || v_row.equipamento_nome, '') || ' (aberta por ' || v_row.solicitante_nome || ')',
        'ABERTURA'
      );
  ELSIF v_row.categoria = 'TRANSPORTE' THEN
    INSERT INTO public.in_app_notifications (
      service_order_id, target_role, titulo, mensagem, tipo
    ) VALUES
      (
        v_row.id,
        'supervisor',
        'Novo Transporte ' || v_row.numero_os,
        v_row.transporte_origem || ' → ' || v_row.transporte_destino || ' — ' || COALESCE(v_row.transporte_descricao, '') || ' (por ' || v_row.solicitante_nome || ')',
        'ABERTURA'
      ),
      (
        v_row.id,
        'gestao',
        'Novo Transporte ' || v_row.numero_os,
        v_row.transporte_origem || ' → ' || v_row.transporte_destino || ' (aguardando triagem)',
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
      'status', v_row.status,
      'autorizacao_status', v_row.autorizacao_status,
      'fotos', GREATEST(COALESCE(p_fotos_count, 0), 0),
      'residuos_tipos', v_row.residuos_tipos
    )
  );

  RETURN jsonb_build_object(
    'id', v_row.id,
    'numero_os', v_row.numero_os,
    'status', v_row.status,
    'autorizacao_status', v_row.autorizacao_status,
    'created_at', v_row.created_at,
    'updated_at', v_row.updated_at
  );
END;
$$;

REVOKE ALL ON FUNCTION public.create_public_service_order(
  uuid, text, text, text, text, text, text, text, text, text, text, text, text, text, text, text, integer, text[], jsonb
) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.create_public_service_order(
  uuid, text, text, text, text, text, text, text, text, text, text, text, text, text, text, text, integer, text[], jsonb
) TO anon, authenticated;

-- =============================================================================
-- 10. STORAGE RLS: BUCKET os-photos PERMITINDO PASTA avatars/ PARA AUTENTICADOS
-- =============================================================================

DROP POLICY IF EXISTS "os_photos_public_read" ON storage.objects;
CREATE POLICY "os_photos_public_read" ON storage.objects
  FOR SELECT
  USING (bucket_id = 'os-photos');

DROP POLICY IF EXISTS "os_photos_public_upload" ON storage.objects;
CREATE POLICY "os_photos_public_upload" ON storage.objects
  FOR INSERT TO anon, authenticated
  WITH CHECK (
    bucket_id = 'os-photos'
    AND (storage.foldername(name))[1] IS DISTINCT FROM 'avatars'
  );

DROP POLICY IF EXISTS "os_photos_avatars_insert_auth" ON storage.objects;
CREATE POLICY "os_photos_avatars_insert_auth" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'os-photos'
    AND (storage.foldername(name))[1] = 'avatars'
  );

DROP POLICY IF EXISTS "os_photos_avatars_update_auth" ON storage.objects;
CREATE POLICY "os_photos_avatars_update_auth" ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'os-photos'
    AND (storage.foldername(name))[1] = 'avatars'
  )
  WITH CHECK (
    bucket_id = 'os-photos'
    AND (storage.foldername(name))[1] = 'avatars'
  );

DROP POLICY IF EXISTS "os_photos_avatars_delete_auth" ON storage.objects;
CREATE POLICY "os_photos_avatars_delete_auth" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'os-photos'
    AND (storage.foldername(name))[1] = 'avatars'
  );
