-- =============================================================================
-- SIG-Manut v3.0.0 — Migration 006
-- Cronômetro real na O.S., Web Push (VAPID) e Logs de Disparo de E-mail
-- =============================================================================

-- Bloco A: Cronômetro real de execução na O.S.
ALTER TABLE public.service_orders
  ADD COLUMN IF NOT EXISTS execucao_iniciada_em timestamptz,
  ADD COLUMN IF NOT EXISTS execucao_iniciada_por uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS execucao_iniciada_por_nome text;

-- Bloco B: Subscriptions Web Push (VAPID) por dispositivo/usuário
CREATE TABLE IF NOT EXISTS public.push_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role text NOT NULL,
  endpoint text NOT NULL UNIQUE,
  p256dh text NOT NULL,
  auth text NOT NULL,
  user_agent text,
  ativo boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_push_subs_profile ON public.push_subscriptions(profile_id);
CREATE INDEX IF NOT EXISTS idx_push_subs_role ON public.push_subscriptions(role) WHERE ativo = true;

ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "push_subs_own_all" ON public.push_subscriptions;
CREATE POLICY "push_subs_own_all" ON public.push_subscriptions
  FOR ALL TO authenticated
  USING (profile_id = auth.uid())
  WITH CHECK (profile_id = auth.uid());

-- Bloco C: Configuração privada VAPID (sem acesso público; apenas chave pública via RPC)
CREATE TABLE IF NOT EXISTS public.system_push_config (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  vapid_public_key text NOT NULL,
  vapid_private_key text NOT NULL,
  vapid_subject text NOT NULL DEFAULT 'mailto:manutencao.ourinhos@sp.senai.br',
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.system_push_config ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.system_push_config FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_vapid_public_key()
RETURNS text
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT vapid_public_key FROM public.system_push_config WHERE id = 1 LIMIT 1;
$$;

GRANT EXECUTE ON FUNCTION public.get_vapid_public_key() TO authenticated, anon;

-- Bloco D: Logs de envio de e-mail
CREATE TABLE IF NOT EXISTS public.email_dispatch_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  service_order_id uuid REFERENCES public.service_orders(id) ON DELETE SET NULL,
  evento text NOT NULL,
  destinatarios text[] NOT NULL DEFAULT '{}',
  assunto text NOT NULL,
  status text NOT NULL CHECK (status IN ('sent', 'awaiting_provider', 'error')),
  provider text,
  detalhe text,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.email_dispatch_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "email_logs_staff_read" ON public.email_dispatch_logs;
CREATE POLICY "email_logs_staff_read" ON public.email_dispatch_logs
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role IN ('admin', 'gestao', 'supervisor')
    )
  );

-- Bloco E: Permite notificações direcionadas também ao perfil limpeza
ALTER TABLE public.in_app_notifications
  DROP CONSTRAINT IF EXISTS in_app_notifications_target_role_check;
ALTER TABLE public.in_app_notifications
  ADD CONSTRAINT in_app_notifications_target_role_check
  CHECK (target_role = ANY (ARRAY['supervisor'::text, 'auxiliar'::text, 'gestao'::text, 'admin'::text, 'limpeza'::text, 'todos'::text]));

-- Garante que o e-mail do supervisor real esteja na lista de destinatários
UPDATE public.notification_settings
SET emails_supervisores = ARRAY(
  SELECT DISTINCT unnest(COALESCE(emails_supervisores, '{}'::text[]) || ARRAY['luis.andre@sp.senai.br'])
),
updated_at = now()
WHERE id = 1;

-- Nota: As chaves VAPID devem ser inseridas diretamente no banco em public.system_push_config
-- e NUNCA commitadas no repositório.
