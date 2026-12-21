-- =============================================================================
-- SIG-Manu v2.0 — Schema Relacional Completo (Supabase / PostgreSQL)
-- Escola SENAI de Ourinhos (7.94) — Norma Operacional FR.7.94-36
-- Conformidade: PSI v.05 & LGPD (Lei nº 13.709/2018)
-- =============================================================================

-- Extensões necessárias
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- =============================================================================
-- 1. TABELAS DE APOIO: PERFIS, AMBIENTES E ETIQUETAS DE URGÊNCIA
-- =============================================================================

-- Perfis internos vinculados ao Supabase Auth (auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  nome text NOT NULL,
  email text NOT NULL UNIQUE,
  nif text NOT NULL,
  role text NOT NULL CHECK (role IN ('supervisor', 'auxiliar', 'gestao', 'admin')),
  setor text,
  especialidade text,
  ativo boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Ambientes físicos e Unidades Móveis (geram QR Codes exclusivos)
CREATE TABLE IF NOT EXISTS public.environments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  codigo text NOT NULL UNIQUE,
  slug text NOT NULL UNIQUE,
  nome text NOT NULL,
  bloco text NOT NULL,
  setor text NOT NULL,
  tipo text NOT NULL DEFAULT 'Laboratório',
  is_unidade_movel boolean NOT NULL DEFAULT false,
  placa_ou_id text,
  ativo boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Etiquetas de urgência e classificação gerenciadas pelo Supervisor
CREATE TABLE IF NOT EXISTS public.urgency_tags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nome text NOT NULL UNIQUE,
  slug text NOT NULL UNIQUE,
  cor_hex text NOT NULL DEFAULT '#b01020',
  nivel integer NOT NULL DEFAULT 1 CHECK (nivel BETWEEN 1 AND 5),
  sla_horas integer,
  ativo boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- =============================================================================
-- 2. ORDENS DE SERVIÇO (FR.7.94-36)
-- =============================================================================

CREATE SEQUENCE IF NOT EXISTS public.service_order_seq START 1;

CREATE TABLE IF NOT EXISTS public.service_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  numero_os text NOT NULL UNIQUE,
  environment_id uuid REFERENCES public.environments(id) ON DELETE SET NULL,
  environment_codigo text NOT NULL,
  environment_nome text NOT NULL,
  environment_bloco text NOT NULL,
  environment_setor text NOT NULL,

  -- Categoria da demanda (Predial / Equipamento / Unidade Móvel)
  categoria text NOT NULL CHECK (categoria IN ('PREDIAL', 'EQUIPAMENTO', 'UNIDADE_MOVEL')),
  equipamento_nome text,
  equipamento_patrimonio text,
  equipamento_serie text,

  -- Campos normativos FR.7.94-36
  tipo_atendimento text NOT NULL DEFAULT 'INTERNO' CHECK (tipo_atendimento IN ('INTERNO', 'EXTERNO')),
  finalidade text NOT NULL CHECK (finalidade IN ('PREDITIVA', 'PREVENTIVA', 'CORRETIVA', 'MELHORIA')),
  prioridade text NOT NULL DEFAULT 'MEDIA' CHECK (prioridade IN ('BAIXA', 'MEDIA', 'ALTA', 'URGENTE', 'EMERGENCIA')),
  status text NOT NULL DEFAULT 'novo' CHECK (status IN (
    'novo',
    'triagem',
    'planejado',
    'em_execucao',
    'aguardando_material',
    'aguardando_aprovacao',
    'finalizado',
    'reprovado',
    'cancelado'
  )),

  -- Identificação do solicitante (abertura pública via QR Code)
  solicitante_nome text NOT NULL,
  solicitante_nif text NOT NULL,
  solicitante_email text NOT NULL,

  -- Descrição e triagem do Supervisor
  descricao text NOT NULL,
  necessidade_avaliada text,
  etiquetas text[] NOT NULL DEFAULT '{}',
  data_planejada date,
  tempo_estimado_horas numeric(6,2),
  triado_por uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  triado_em timestamptz,

  -- Execução técnica
  relato_tecnico text,
  concluido_em timestamptz,

  -- Avaliação / Homologação final do Supervisor
  avaliacao_status text CHECK (avaliacao_status IN ('APROVADO', 'PENDENCIAS', 'REPROVADO')),
  avaliacao_observacoes text,
  aprovado_por uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  aprovado_por_nome text,
  aprovado_por_nif text,
  aprovado_em timestamptz,

  -- Controle de notificações por e-mail
  email_abertura_enviado boolean NOT NULL DEFAULT false,
  email_aprovacao_enviado boolean NOT NULL DEFAULT false,
  notificado_em timestamptz,

  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Índices para filtros e BI
CREATE INDEX IF NOT EXISTS idx_service_orders_status ON public.service_orders(status);
CREATE INDEX IF NOT EXISTS idx_service_orders_categoria ON public.service_orders(categoria);
CREATE INDEX IF NOT EXISTS idx_service_orders_env ON public.service_orders(environment_id);
CREATE INDEX IF NOT EXISTS idx_service_orders_created ON public.service_orders(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_service_orders_patrimonio ON public.service_orders(equipamento_patrimonio);

-- Função e trigger para numeração automática FR.7.94-36/YYYY-NNNN
CREATE OR REPLACE FUNCTION public.generate_numero_os()
RETURNS trigger AS $$
BEGIN
  IF NEW.numero_os IS NULL OR NEW.numero_os = '' THEN
    NEW.numero_os := 'FR.7.94-36/' || to_char(now(), 'YYYY') || '-' || lpad(nextval('public.service_order_seq')::text, 4, '0');
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_service_orders_numero ON public.service_orders;
CREATE TRIGGER trg_service_orders_numero
  BEFORE INSERT ON public.service_orders
  FOR EACH ROW
  EXECUTE FUNCTION public.generate_numero_os();

-- Função e trigger para updated_at
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_service_orders_updated_at ON public.service_orders;
CREATE TRIGGER trg_service_orders_updated_at
  BEFORE UPDATE ON public.service_orders
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- =============================================================================
-- 3. FOTOS, EQUIPE DESIGNADA, APONTAMENTOS (HHT) E MATERIAIS
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.service_order_photos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  service_order_id uuid NOT NULL REFERENCES public.service_orders(id) ON DELETE CASCADE,
  etapa text NOT NULL CHECK (etapa IN ('ABERTURA', 'EXECUCAO', 'CONCLUSAO')),
  storage_path text NOT NULL,
  public_url text,
  mime_type text,
  created_by_name text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_photos_os ON public.service_order_photos(service_order_id);

CREATE TABLE IF NOT EXISTS public.service_order_assignees (
  service_order_id uuid NOT NULL REFERENCES public.service_orders(id) ON DELETE CASCADE,
  profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  assigned_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  assigned_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (service_order_id, profile_id)
);

-- Apontamentos manuais de Data, Hora Início e Hora Término (base exata da HHT)
CREATE TABLE IF NOT EXISTS public.work_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  service_order_id uuid NOT NULL REFERENCES public.service_orders(id) ON DELETE CASCADE,
  auxiliar_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  auxiliar_nome text NOT NULL,
  data_execucao date NOT NULL,
  hora_inicio time NOT NULL,
  hora_termino time NOT NULL,
  horas_trabalhadas numeric(6,2) GENERATED ALWAYS AS (
    ROUND((EXTRACT(EPOCH FROM (hora_termino - hora_inicio)) / 3600.0)::numeric, 2)
  ) STORED,
  observacao text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_work_logs_horario CHECK (hora_termino > hora_inicio)
);

CREATE INDEX IF NOT EXISTS idx_work_logs_os ON public.work_logs(service_order_id);
CREATE INDEX IF NOT EXISTS idx_work_logs_data ON public.work_logs(data_execucao);
CREATE INDEX IF NOT EXISTS idx_work_logs_auxiliar ON public.work_logs(auxiliar_id);

CREATE TABLE IF NOT EXISTS public.service_order_materials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  service_order_id uuid NOT NULL REFERENCES public.service_orders(id) ON DELETE CASCADE,
  descricao text NOT NULL,
  quantidade numeric(10,2) NOT NULL DEFAULT 1,
  status_compra text NOT NULL DEFAULT 'SOLICITADO'
    CHECK (status_compra IN ('SOLICITADO', 'EM_COTACAO', 'COMPRADO', 'DISPONIVEL_ESTOQUE', 'UTILIZADO')),
  observacao text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- =============================================================================
-- 4. NOTIFICAÇÕES IN-APP, CONFIGURAÇÕES E AUDITORIA (PSI v.05)
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.in_app_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  service_order_id uuid REFERENCES public.service_orders(id) ON DELETE CASCADE,
  target_role text NOT NULL CHECK (target_role IN ('supervisor', 'auxiliar', 'gestao', 'admin', 'todos')),
  target_profile_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  titulo text NOT NULL,
  mensagem text NOT NULL,
  tipo text NOT NULL DEFAULT 'INFO' CHECK (tipo IN ('ABERTURA', 'DESIGNACAO', 'EXECUCAO', 'APROVACAO', 'PENDENCIA', 'INFO')),
  lida boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_notifications_lida ON public.in_app_notifications(lida, created_at DESC);

CREATE TABLE IF NOT EXISTS public.notification_settings (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  emails_gestao text[] NOT NULL DEFAULT '{}',
  emails_supervisores text[] NOT NULL DEFAULT '{}',
  enviar_na_abertura boolean NOT NULL DEFAULT true,
  enviar_ao_finalizar boolean NOT NULL DEFAULT true,
  notificar_auxiliares_na_designacao boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  service_order_id uuid REFERENCES public.service_orders(id) ON DELETE SET NULL,
  actor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  actor_nome text NOT NULL,
  actor_role text NOT NULL,
  acao text NOT NULL,
  detalhes jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_os ON public.audit_logs(service_order_id, created_at DESC);

-- =============================================================================
-- 5. VIEWS ANALÍTICAS PARA O PAINEL DE INDICADORES & HHT
-- =============================================================================

CREATE OR REPLACE VIEW public.vw_os_indicadores_gerais AS
SELECT
  COUNT(*) AS total_os,
  COUNT(*) FILTER (WHERE status NOT IN ('finalizado', 'cancelado')) AS os_abertas,
  COUNT(*) FILTER (WHERE status = 'aguardando_aprovacao') AS aguardando_aprovacao,
  COUNT(*) FILTER (WHERE status = 'finalizado') AS os_finalizadas,
  COUNT(*) FILTER (WHERE status = 'reprovado') AS os_reprovadas,
  COUNT(*) FILTER (WHERE prioridade IN ('URGENTE', 'EMERGENCIA')) AS os_urgentes,
  ROUND(COALESCE(AVG(
    CASE
      WHEN aprovado_em IS NOT NULL THEN EXTRACT(EPOCH FROM (aprovado_em - created_at)) / 3600.0
      ELSE NULL
    END
  ), 0)::numeric, 2) AS mttr_horas,
  COALESCE((SELECT SUM(horas_trabalhadas) FROM public.work_logs), 0)::numeric(10,2) AS hht_total
FROM public.service_orders;

CREATE OR REPLACE VIEW public.vw_hht_por_auxiliar AS
SELECT
  COALESCE(wl.auxiliar_id::text, wl.auxiliar_nome) AS auxiliar_chave,
  wl.auxiliar_nome,
  COUNT(DISTINCT wl.service_order_id) AS total_os_atendidas,
  COUNT(wl.id) AS total_apontamentos,
  ROUND(COALESCE(SUM(wl.horas_trabalhadas), 0)::numeric, 2) AS hht_total,
  ROUND(COALESCE(AVG(wl.horas_trabalhadas), 0)::numeric, 2) AS media_horas_por_apontamento
FROM public.work_logs wl
GROUP BY COALESCE(wl.auxiliar_id::text, wl.auxiliar_nome), wl.auxiliar_nome
ORDER BY hht_total DESC;

CREATE OR REPLACE VIEW public.vw_os_por_ambiente AS
SELECT
  so.environment_codigo,
  so.environment_nome,
  so.environment_bloco,
  so.categoria,
  COUNT(DISTINCT so.id) AS total_os,
  COUNT(DISTINCT so.id) FILTER (WHERE so.status = 'finalizado') AS os_finalizadas,
  ROUND(COALESCE(SUM(wl.horas_trabalhadas), 0)::numeric, 2) AS hht_consumida
FROM public.service_orders so
LEFT JOIN public.work_logs wl ON wl.service_order_id = so.id
GROUP BY so.environment_codigo, so.environment_nome, so.environment_bloco, so.categoria
ORDER BY total_os DESC;

-- =============================================================================
-- 6. FUNÇÃO RPC PÚBLICA PARA CONSULTA DE PROTOCOLO (MINIMIZAÇÃO LGPD)
-- =============================================================================

CREATE OR REPLACE FUNCTION public.get_public_os_status(p_numero_os text)
RETURNS TABLE (
  numero_os text,
  status text,
  categoria text,
  environment_nome text,
  prioridade text,
  criado_em timestamptz,
  atualizado_em timestamptz,
  aprovado_em timestamptz
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    so.numero_os,
    so.status,
    so.categoria,
    so.environment_nome,
    so.prioridade,
    so.created_at,
    so.updated_at,
    so.aprovado_em
  FROM public.service_orders so
  WHERE upper(so.numero_os) = upper(trim(p_numero_os))
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.get_public_os_status(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_os_status(text) TO anon, authenticated;

-- =============================================================================
-- 7. HELPER DE AUTORIZAÇÃO + ROW LEVEL SECURITY (RLS)
-- =============================================================================

CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid() AND ativo = true;
$$;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.environments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.urgency_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_order_photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_order_assignees ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.work_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_order_materials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.in_app_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Environments: leitura pública apenas de ambientes ativos (QR Code)
CREATE POLICY "env_select_public" ON public.environments
  FOR SELECT USING (ativo = true OR public.current_user_role() IN ('supervisor', 'gestao', 'admin'));
CREATE POLICY "env_write_admin" ON public.environments
  FOR ALL USING (public.current_user_role() IN ('supervisor', 'admin'))
  WITH CHECK (public.current_user_role() IN ('supervisor', 'admin'));

-- Urgency tags: leitura pública/autenticada; escrita Supervisor/Admin
CREATE POLICY "tags_select_all" ON public.urgency_tags
  FOR SELECT USING (true);
CREATE POLICY "tags_write_supervisor" ON public.urgency_tags
  FOR ALL USING (public.current_user_role() IN ('supervisor', 'admin'))
  WITH CHECK (public.current_user_role() IN ('supervisor', 'admin'));

-- Profiles: autenticados veem colegas ativos; próprio usuário ou admin edita
CREATE POLICY "profiles_select_auth" ON public.profiles
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "profiles_update_admin" ON public.profiles
  FOR UPDATE TO authenticated
  USING (id = auth.uid() OR public.current_user_role() = 'admin')
  WITH CHECK (id = auth.uid() OR public.current_user_role() = 'admin');

-- Service Orders: INSERT público controlado (QR Code) + SELECT/UPDATE por perfil
CREATE POLICY "os_insert_qr_public" ON public.service_orders
  FOR INSERT TO anon, authenticated
  WITH CHECK (
    status = 'novo'
    AND length(trim(solicitante_nome)) >= 2
    AND length(trim(solicitante_nif)) >= 2
    AND solicitante_email LIKE '%@%'
    AND length(trim(descricao)) >= 5
  );

CREATE POLICY "os_select_internal" ON public.service_orders
  FOR SELECT TO authenticated
  USING (
    public.current_user_role() IN ('supervisor', 'gestao', 'admin')
    OR EXISTS (
      SELECT 1 FROM public.service_order_assignees soa
      WHERE soa.service_order_id = id AND soa.profile_id = auth.uid()
    )
  );

CREATE POLICY "os_update_internal" ON public.service_orders
  FOR UPDATE TO authenticated
  USING (
    public.current_user_role() IN ('supervisor', 'admin')
    OR (
      public.current_user_role() = 'auxiliar'
      AND EXISTS (
        SELECT 1 FROM public.service_order_assignees soa
        WHERE soa.service_order_id = id AND soa.profile_id = auth.uid()
      )
    )
  );

-- Fotos: abertura pública (apenas ABERTURA) + execução autenticada
CREATE POLICY "photos_insert_public_abertura" ON public.service_order_photos
  FOR INSERT TO anon, authenticated
  WITH CHECK (
    etapa = 'ABERTURA'
    OR public.current_user_role() IN ('auxiliar', 'supervisor', 'admin')
  );

CREATE POLICY "photos_select_internal" ON public.service_order_photos
  FOR SELECT TO authenticated
  USING (public.current_user_role() IN ('supervisor', 'auxiliar', 'gestao', 'admin'));

-- Designações
CREATE POLICY "assignees_select_internal" ON public.service_order_assignees
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "assignees_write_supervisor" ON public.service_order_assignees
  FOR ALL TO authenticated
  USING (public.current_user_role() IN ('supervisor', 'admin'))
  WITH CHECK (public.current_user_role() IN ('supervisor', 'admin'));

-- Apontamentos de horas (HHT)
CREATE POLICY "worklogs_select_internal" ON public.work_logs
  FOR SELECT TO authenticated
  USING (public.current_user_role() IN ('supervisor', 'auxiliar', 'gestao', 'admin'));
CREATE POLICY "worklogs_write_exec" ON public.work_logs
  FOR ALL TO authenticated
  USING (public.current_user_role() IN ('auxiliar', 'supervisor', 'admin'))
  WITH CHECK (public.current_user_role() IN ('auxiliar', 'supervisor', 'admin'));

-- Materiais
CREATE POLICY "materials_select_internal" ON public.service_order_materials
  FOR SELECT TO authenticated
  USING (public.current_user_role() IN ('supervisor', 'auxiliar', 'gestao', 'admin'));
CREATE POLICY "materials_write_exec" ON public.service_order_materials
  FOR ALL TO authenticated
  USING (public.current_user_role() IN ('auxiliar', 'supervisor', 'admin'))
  WITH CHECK (public.current_user_role() IN ('auxiliar', 'supervisor', 'admin'));

-- Notificações in-app
CREATE POLICY "notif_select_internal" ON public.in_app_notifications
  FOR SELECT TO authenticated
  USING (
    target_role = 'todos'
    OR target_role = public.current_user_role()
    OR target_profile_id = auth.uid()
    OR public.current_user_role() = 'admin'
  );
CREATE POLICY "notif_insert_any" ON public.in_app_notifications
  FOR INSERT TO anon, authenticated
  WITH CHECK (true);
CREATE POLICY "notif_update_read" ON public.in_app_notifications
  FOR UPDATE TO authenticated
  USING (
    target_role = 'todos'
    OR target_role = public.current_user_role()
    OR target_profile_id = auth.uid()
    OR public.current_user_role() = 'admin'
  );

-- Configurações de notificação
CREATE POLICY "settings_select_internal" ON public.notification_settings
  FOR SELECT TO authenticated
  USING (public.current_user_role() IN ('supervisor', 'gestao', 'admin'));
CREATE POLICY "settings_write_supervisor" ON public.notification_settings
  FOR ALL TO authenticated
  USING (public.current_user_role() IN ('supervisor', 'admin'))
  WITH CHECK (public.current_user_role() IN ('supervisor', 'admin'));

-- Auditoria (somente inserção autenticada/pública na abertura e leitura por gestão/supervisor/admin)
CREATE POLICY "audit_insert_any" ON public.audit_logs
  FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "audit_select_gestao" ON public.audit_logs
  FOR SELECT TO authenticated
  USING (public.current_user_role() IN ('supervisor', 'gestao', 'admin'));

-- =============================================================================
-- 8. STORAGE BUCKET PARA FOTOS (os-photos)
-- =============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'os-photos',
  'os-photos',
  true,
  5242880, -- 5 MB por arquivo (fotos comprimidas no client)
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "os_photos_public_read" ON storage.objects
  FOR SELECT USING (bucket_id = 'os-photos');

CREATE POLICY "os_photos_public_upload" ON storage.objects
  FOR INSERT TO anon, authenticated
  WITH CHECK (bucket_id = 'os-photos');

-- =============================================================================
-- 9. REALTIME
-- =============================================================================

ALTER PUBLICATION supabase_realtime ADD TABLE public.service_orders;
ALTER PUBLICATION supabase_realtime ADD TABLE public.in_app_notifications;
ALTER PUBLICATION supabase_realtime ADD TABLE public.work_logs;
