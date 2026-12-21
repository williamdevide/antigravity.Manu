-- =============================================================================
-- SIG-Manu v2.0 — Seed Inicial (SENAI Ourinhos 7.94)
-- Sem dados pessoais reais (conformidade LGPD & PSI v.05)
-- =============================================================================

INSERT INTO public.environments (codigo, slug, nome, bloco, setor, tipo, is_unidade_movel, placa_ou_id, ativo)
VALUES
  ('SL-01', 'sala-01-cnc', 'Laboratório de Usinagem CNC', 'Bloco A - Superior', 'Mecânica de Precisão', 'Laboratório', false, NULL, true),
  ('OF-MEC', 'oficina-mecanica', 'Oficina de Ajustagem Mecânica e Solda', 'Bloco A - Térreo', 'Metalmecânica', 'Oficina', false, NULL, true),
  ('LB-ELET', 'lab-eletrica', 'Laboratório de Eletroeletrônica e CLP', 'Bloco B - Térreo', 'Eletroeletrônica', 'Laboratório', false, NULL, true),
  ('LB-INFO-01', 'lab-informatica-1', 'Laboratório de Informática 01 (CAD/CAM)', 'Bloco B - 1º Andar', 'Tecnologia da Informação', 'Laboratório', false, NULL, true),
  ('SL-PROF', 'sala-professores', 'Sala dos Docentes e Coordenação', 'Bloco Administrativo', 'Coordenação Pedagógica', 'Administrativo', false, NULL, true),
  ('AUD-01', 'auditorio-central', 'Auditório SENAI Ourinhos', 'Bloco Central', 'Eventos & Comunidade', 'Auditório', false, NULL, true),
  ('UM-01', 'unidade-movel-01', 'Unidade Móvel de Soldagem e Mecânica', 'Externo / Itinerante', 'Unidades Móveis', 'Unidade Móvel', true, 'UM-SENAI-01', true)
ON CONFLICT (codigo) DO NOTHING;

INSERT INTO public.urgency_tags (nome, slug, cor_hex, nivel, sla_horas, ativo)
VALUES
  ('Risco de Segurança', 'risco-seguranca', '#b01020', 5, 2, true),
  ('Parada de Aula', 'parada-aula', '#dc2626', 4, 4, true),
  ('Equipamento Crítico', 'equipamento-critico', '#ea580c', 4, 8, true),
  ('Elétrica', 'eletrica', '#d97706', 3, 24, true),
  ('Hidráulica', 'hidraulica', '#0284c7', 3, 24, true),
  ('Climatização', 'climatizacao', '#0891b2', 2, 48, true),
  ('Predial / Estrutural', 'predial-estrutural', '#475569', 2, 72, true),
  ('Aguardando Compra', 'aguardando-compra', '#7c3aed', 2, NULL, true),
  ('Preventiva Programada', 'preventiva-programada', '#059669', 1, 168, true)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.notification_settings (id, emails_gestao, emails_supervisores, enviar_na_abertura, enviar_ao_finalizar, notificar_auxiliares_na_designacao)
VALUES (
  1,
  ARRAY['direcao.ourinhos@sp.senai.br', 'coordenacao.ourinhos@sp.senai.br'],
  ARRAY['manutencao.ourinhos@sp.senai.br'],
  true,
  true,
  true
)
ON CONFLICT (id) DO NOTHING;
