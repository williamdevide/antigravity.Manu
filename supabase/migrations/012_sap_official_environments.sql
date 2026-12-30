-- =============================================================================
-- SIG-Manut v4.1.0 — Migration 012
-- Carga oficial dos 45 ambientes fornecidos pela direção (nomes legíveis + códigos
-- mnemônicos + campo localizacao_sap com texto original do SAP).
-- ATENÇÃO: zera O.S./limpezas/notificações/auditoria de teste e substitui os 7
-- ambientes iniciais de demonstração conforme solicitação explícita do usuário.
-- =============================================================================

-- 1. Novo campo localizacao_sap em public.environments
ALTER TABLE public.environments
  ADD COLUMN IF NOT EXISTS localizacao_sap text;

CREATE INDEX IF NOT EXISTS idx_environments_localizacao_sap
  ON public.environments (localizacao_sap);

-- 2. Reset operacional de teste + remoção dos 7 ambientes de teste
DELETE FROM public.email_dispatch_logs WHERE true;
DELETE FROM public.in_app_notifications WHERE true;
DELETE FROM public.cleaning_logs WHERE true;
DELETE FROM public.service_orders WHERE true;
DELETE FROM public.audit_logs WHERE true;

ALTER SEQUENCE public.service_order_seq RESTART WITH 1;

DELETE FROM public.environments WHERE true;

-- 3. Carga oficial dos 45 ambientes SAP (100% idempotente via ON CONFLICT (codigo))
INSERT INTO public.environments (
  codigo,
  slug,
  nome,
  bloco,
  setor,
  tipo,
  is_unidade_movel,
  localizacao_sap,
  ativo
) VALUES
  ('SL17-SEC',    'sl17-sec',    'Sala 17 — Secretaria',                                  'Prédio Principal (A00)',    'Administrativo', 'Administrativo', false, 'Localiz. 20920001 2092_A00_ADM_SL17_SECRETARIA',    true),
  ('SL18-DIR',    'sl18-dir',    'Sala 18 — Diretoria',                                   'Prédio Principal (A00)',    'Administrativo', 'Administrativo', false, 'Localiz. 20920002 2092_A00_ADM_SL18_DIRETORIA',     true),
  ('SL28-SRV',    'sl28-srv',    'Sala 28 — Sala do Servidor (TI)',                       'Prédio Principal (A00)',    'Administrativo', 'Administrativo', false, 'Localiz. 20920003 2092_A00_ADM_SL28_SERVIDOR',      true),
  ('SL49-ALM',    'sl49-alm',    'Sala 49 — Almoxarifado',                                'Prédio Principal (A00)',    'Administrativo', 'Administrativo', false, 'Localiz. 20920004 2092_A00_ADM_SL49_ALMOXARIFADO',  true),
  ('SL01-AULA',   'sl01-aula',   'Sala 01 — Sala de Aula',                                'Prédio Principal (A00)',    'Educacional',    'Sala de Aula',   false, 'Localiz. 20920005 2092_A00_EDU_SL01_SALAAULA',      true),
  ('SL02-AULA',   'sl02-aula',   'Sala 02 — Sala de Aula',                                'Prédio Principal (A00)',    'Educacional',    'Sala de Aula',   false, 'Localiz. 20920006 2092_A00_EDU_SL02_SALAAULA',      true),
  ('SL03-CIVIL',  'sl03-civil',  'Sala 03 — Construção Civil',                            'Prédio Principal (A00)',    'Educacional',    'Laboratório',    false, 'Localiz. 20920007 2092_A00_EDU_SL03_CONSTRCIVIL',   true),
  ('SL06-DES',    'sl06-des',    'Sala 06 — Desenho Técnico',                             'Prédio Principal (A00)',    'Educacional',    'Sala de Aula',   false, 'Localiz. 20920008 2092_A00_EDU_SL06_DESENHOTEC',    true),
  ('SL09-INFO1',  'sl09-info1',  'Sala 09 — Laboratório de Informática I',                'Prédio Principal (A00)',    'Educacional',    'Laboratório',    false, 'Localiz. 20920009 2092_A00_EDU_SL09_LABINFOI',      true),
  ('SL10-METRO',  'sl10-metro',  'Sala 10 — Laboratório de Metrologia',                   'Prédio Principal (A00)',    'Educacional',    'Laboratório',    false, 'Localiz. 20920010 2092_A00_EDU_SL10_LABMETROLOG',   true),
  ('SL11-AUTO',   'sl11-auto',   'Sala 11 — Laboratório de Automação',                    'Prédio Principal (A00)',    'Educacional',    'Laboratório',    false, 'Localiz. 20920011 2092_A00_EDU_SL11_LABAUTOMACAO',  true),
  ('SL12-ELET',   'sl12-elet',   'Sala 12 — Laboratório de Eletroeletrônica',             'Prédio Principal (A00)',    'Educacional',    'Laboratório',    false, 'Localiz. 20920012 2092_A00_EDU_SL12_LABELETROEL',   true),
  ('SL13-DSOLD',  'sl13-dsold',  'Sala 13 — Depósito de Solda',                           'Prédio Principal (A00)',    'Educacional',    'Área Comum',     false, 'Localiz. 20920013 2092_A00_EDU_SL13_DEPSOLDA',      true),
  ('SL20-DOC',    'sl20-doc',    'Sala 20 — Sala dos Docentes',                           'Prédio Principal (A00)',    'Educacional',    'Administrativo', false, 'Localiz. 20920014 2092_A00_EDU_SL20_DOCENTES',      true),
  ('SL26-TREIN',  'sl26-trein',  'Sala 26 — Sala de Treinamento',                         'Prédio Principal (A00)',    'Educacional',    'Sala de Aula',   false, 'Localiz. 20920016 2092_A00_EDU_SL26_TREINAMENTO',   true),
  ('SL29-TORN',   'sl29-torn',   'Sala 29 — Tornearia Mecânica',                          'Prédio Principal (A00)',    'Educacional',    'Oficina',        false, 'Localiz. 20920017 2092_A00_EDU_SL29_TORNMECANICA',  true),
  ('SL32-CALD2',  'sl32-cald2',  'Sala 32 — Sala de Aula Caldeiraria II',                 'Prédio Principal (A00)',    'Educacional',    'Sala de Aula',   false, 'Localiz. 20920018 2092_A00_EDU_SL32_AULACALDII',    true),
  ('SL36-COORD',  'sl36-coord',  'Sala 36 — Coordenação Técnica',                         'Prédio Principal (A00)',    'Educacional',    'Administrativo', false, 'Localiz. 20920019 2092_A00_EDU_SL36_COORDTECNICA',  true),
  ('SL39-PANIF',  'sl39-panif',  'Sala 39 — Laboratório de Panificação',                  'Prédio Principal (A00)',    'Educacional',    'Laboratório',    false, 'Localiz. 20920020 2092_A00_EDU_SL39_PANIFICACAO',   true),
  ('SL51-SOLD',   'sl51-sold',   'Sala 51 — Sala de Aula Soldagem',                       'Prédio Principal (A00)',    'Educacional',    'Sala de Aula',   false, 'Localiz. 20920022 2092_A00_EDU_SL51_AULASOLDAGEM',  true),
  ('SL52-PELET',  'sl52-pelet',  'Sala 52 — Preparação de Eletroeletrônica',              'Prédio Principal (A00)',    'Educacional',    'Laboratório',    false, 'Localiz. 20920023 2092_A00_EDU_SL52_PREPELETROEL',  true),
  ('SL53-MDI',    'sl53-mdi',    'Sala 53 — MDI',                                         'Prédio Principal (A00)',    'Educacional',    'Sala de Aula',   false, 'Localiz. 20920024 2092_A00_EDU_SL53_MDI',           true),
  ('SL55-MAN',    'sl55-man',    'Sala 55 — Depósito de Manutenção',                      'Prédio Principal (A00)',    'Educacional',    'Área Comum',     false, 'Localiz. 20920025 2092_A00_EDU_SL55_DEPMANUT',      true),
  ('OF-AJUST',    'of-ajust',    'Oficina de Ajustagem Mecânica',                         'Prédio Principal (A00)',    'Educacional',    'Oficina',        false, 'Localiz. 20920026 2092_A00_EDU_SLGE_AJUSTAGEMMEC',  true),
  ('OF-CNC',      'of-cnc',      'Oficina de Usinagem CNC',                               'Prédio Principal (A00)',    'Educacional',    'Oficina',        false, 'Localiz. 20920027 2092_A00_EDU_SLGE_CNC',           true),
  ('OF-AUTO',     'of-auto',     'Oficina Automobilística',                               'Prédio Principal (A00)',    'Educacional',    'Oficina',        false, 'Localiz. 20920029 2092_A00_EDU_SLGE_OFAUTOMOB',     true),
  ('OF-CALD',     'of-cald',     'Oficina de Caldeiraria',                                'Prédio Principal (A00)',    'Educacional',    'Oficina',        false, 'Localiz. 20920030 2092_A00_EDU_SLGE_OFCALDEIRA',    true),
  ('OF-COST',     'of-cost',     'Oficina de Costura Industrial',                         'Prédio Principal (A00)',    'Educacional',    'Oficina',        false, 'Localiz. 20920031 2092_A00_EDU_SLGE_OFCOSTIND',     true),
  ('OF-ELET',     'of-elet',     'Oficina de Eletroeletrônica',                           'Prédio Principal (A00)',    'Educacional',    'Oficina',        false, 'Localiz. 20920032 2092_A00_EDU_SLGE_OFELETROELET',  true),
  ('OF-HIDRA',    'of-hidra',    'Oficina de Instalações Hidráulicas',                    'Prédio Principal (A00)',    'Educacional',    'Oficina',        false, 'Localiz. 20920033 2092_A00_EDU_SLGE_OFINSTHIDRA',   true),
  ('OF-MANUT',    'of-manut',    'Oficina de Manutenção',                                 'Prédio Principal (A00)',    'Educacional',    'Oficina',        false, 'Localiz. 20920034 2092_A00_EDU_SLGE_OFMANUTENCAO',  true),
  ('OF-SOLDA',    'of-solda',    'Oficina de Soldagem',                                   'Prédio Principal (A00)',    'Educacional',    'Oficina',        false, 'Localiz. 20920035 2092_A00_EDU_SLGE_OFSOLDA',       true),
  ('ADM-CLASS',   'adm-class',   'Ambiente a Classificar (Administrativo)',               'Prédio Principal (A00)',    'Administrativo', 'Administrativo', false, 'Localiz. 20920036 2092_A00_ADM_SLGE_ACLASSIFICAR',  true),
  ('SL22-INT',    'sl22-int',    'Sala 22 — Área Interna',                                'Prédio Principal (A00)',    'Manutenção',     'Área Comum',     false, 'Localiz. 20920037 2092_A00_MAN_SL22_AREAINTERNA',   true),
  ('SL23-EXT',    'sl23-ext',    'Sala 23 — Área Externa',                                'Prédio Principal (A00)',    'Manutenção',     'Área Comum',     false, 'Localiz. 20920038 2092_A00_MAN_SL23_AREAEXTERNA',   true),
  ('SL24-GUAR',   'sl24-guar',   'Sala 24 — Guarita',                                     'Prédio Principal (A00)',    'Manutenção',     'Área Comum',     false, 'Localiz. 20920039 2092_A00_MAN_SL24_GUARITA',       true),
  ('SL38-PRED',   'sl38-pred',   'Sala 38 — Manutenção Predial',                          'Prédio Principal (A00)',    'Manutenção',     'Oficina',        false, 'Localiz. 20920040 2092_A00_MAN_SL38_MANUTPREDIAL',  true),
  ('SL46-DBFEM',  'sl46-dbfem',  'Sala 46 — Depósito Banheiro Feminino',                  'Prédio Principal (A00)',    'Manutenção',     'Área Comum',     false, 'Localiz. 20920041 2092_A00_MAN_SL46_DEPBANHFEM',    true),
  ('SL55-AQV',    'sl55-aqv',    'Sala 55 — AQV (Qualidade de Vida)',                     'Prédio Principal (A00)',    'Educacional',    'Administrativo', false, 'Localiz. 20920048 2092_A00_EDU_SL55_AQV',           true),
  ('SL56-GAF',    'sl56-gaf',    'Sala 56 — GAF (Gestão Administrativa e Financeira)',    'Prédio Principal (A00)',    'Administrativo', 'Administrativo', false, 'Localiz. 20920049 2092_A00_ADM_SL56_GAF',           true),
  ('EXT-USL',     'ext-usl',     'USL — Sala Descentralizada',                            'Externo / Descentralizado', 'Educacional',    'Sala de Aula',   false, 'Localiz. 20920050 2092_A00_EDU_SLGE_USLSALADESC',   true),
  ('EXT-PIRAJU',  'ext-piraju',  'PCFP — Piraju (Polo de Formação Profissional)',         'Externo / Descentralizado', 'Educacional',    'Sala de Aula',   false, 'Localiz. 20920051 2092_A00_EDU_SLGE_PCFPPIRAJU',    true),
  ('OF-REFRIG',   'of-refrig',   'Oficina de Refrigeração',                               'Prédio Principal (A00)',    'Educacional',    'Oficina',        false, 'Localiz. 20920052 2092_A00_EDU_SLGE_REFRIGER',      true),
  ('OF-ESMER',    'of-esmer',    'Oficina de Esmerilhamento',                             'Prédio Principal (A00)',    'Educacional',    'Oficina',        false, 'Localiz. 20920053 2092_A00_EDU_SLGE_OFESMERILH',    true),
  ('EXT-SESI-SC', 'ext-sesi-sc', 'SESI — Arquivo Santa Cruz do Rio Pardo',                'Externo (X00)',             'Educacional',    'Administrativo', false, 'Localiz. 20920054 2092_X00_EDU_SESI_ARQSANTACRUZ',  true)
ON CONFLICT (codigo) DO UPDATE SET
  slug = EXCLUDED.slug,
  nome = EXCLUDED.nome,
  bloco = EXCLUDED.bloco,
  setor = EXCLUDED.setor,
  tipo = EXCLUDED.tipo,
  is_unidade_movel = EXCLUDED.is_unidade_movel,
  localizacao_sap = EXCLUDED.localizacao_sap,
  ativo = EXCLUDED.ativo;
