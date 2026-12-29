-- =============================================================================
-- SIG-Manut v3.2.0 — Migration 010
-- Controles de Modo Apresentação (Reset e Seed de Dados de Exemplo)
-- Restrito exclusivamente ao administrador autorizado (trava dupla JWT + profile).
-- 100% idempotente e sem PII real nos registros de exemplo.
-- =============================================================================

-- =============================================================================
-- 1. RPC: ZERAR DADOS OPERACIONAIS (service_orders, cleaning_logs, notificações, auditoria)
-- =============================================================================

CREATE OR REPLACE FUNCTION public.admin_reset_demo_data()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller public.profiles%ROWTYPE;
  v_jwt_email text;
  v_deleted_orders bigint := 0;
  v_deleted_cleanings bigint := 0;
BEGIN
  -- Trava dupla no servidor: valida sessão JWT e perfil ativo no banco
  v_jwt_email := lower(trim(COALESCE(auth.jwt() ->> 'email', '')));
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Acesso negado: operação restrita ao administrador autorizado.';
  END IF;

  SELECT *
    INTO v_caller
    FROM public.profiles
   WHERE id = auth.uid();

  IF v_caller.id IS NULL
     OR v_caller.ativo IS DISTINCT FROM true
     OR v_caller.role <> 'admin'
     OR lower(trim(COALESCE(v_caller.email, ''))) <> 'williamdevide@gmail.com'
     OR v_jwt_email <> 'williamdevide@gmail.com' THEN
    RAISE EXCEPTION 'Acesso negado: operação restrita ao administrador autorizado.';
  END IF;

  SELECT COUNT(*) INTO v_deleted_orders FROM public.service_orders;
  SELECT COUNT(*) INTO v_deleted_cleanings FROM public.cleaning_logs;

  -- Ordem segura respeitando FKs (service_orders cascateia fotos, assignees, work_logs e materiais)
  DELETE FROM public.email_dispatch_logs WHERE true;
  DELETE FROM public.in_app_notifications WHERE true;
  DELETE FROM public.cleaning_logs WHERE true;
  DELETE FROM public.service_orders WHERE true;
  DELETE FROM public.audit_logs WHERE true;

  ALTER SEQUENCE public.service_order_seq RESTART WITH 1;

  INSERT INTO public.audit_logs (
    actor_id,
    actor_nome,
    actor_role,
    acao,
    detalhes
  ) VALUES (
    auth.uid(),
    v_caller.nome,
    'admin',
    'DEMO_RESET_BANCO',
    jsonb_build_object(
      'deleted_orders', v_deleted_orders,
      'deleted_cleanings', v_deleted_cleanings
    )
  );

  RETURN jsonb_build_object(
    'ok', true,
    'deleted_orders', v_deleted_orders,
    'deleted_cleanings', v_deleted_cleanings,
    'message', format(
      'Banco zerado com sucesso! %s O.S. e %s registro(s) de limpeza removidos. Numeração reiniciada em 0001.',
      v_deleted_orders,
      v_deleted_cleanings
    )
  );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_reset_demo_data() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_reset_demo_data() TO authenticated;

-- =============================================================================
-- 2. RPC: POPULAR PACOTE EXECUTIVO DE DADOS DE EXEMPLO (20 O.S. + 16 LIMPEZAS)
-- Idempotente: limpa tabelas operacionais e reinicia a sequência antes de inserir.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.admin_seed_demo_data()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller public.profiles%ROWTYPE;
  v_jwt_email text;
  v_env_ids uuid[];
  v_env_count integer;
  v_mobile_env_id uuid;
  v_env public.environments%ROWTYPE;
  v_aux_ids uuid[];
  v_aux_names text[];
  v_aux_count integer;
  v_sup_id uuid;
  v_sup_nome text;
  v_sup_nif text;
  v_limp_ids uuid[];
  v_limp_names text[];
  v_limp_nifs text[];
  v_limp_count integer;
  v_clean_env_pool uuid[];
  v_clean_env_count integer;
  v_inserted_orders integer := 0;
  v_inserted_cleanings integer := 0;
  v_order_id uuid;
  v_os_ids uuid[] := '{}';
  v_i integer;
  v_env_id uuid;
  v_aux_id uuid;
  v_aux_nome text;
  v_aux_id_2 uuid;
  v_aux_nome_2 text;
  v_limp_id uuid;
  v_limp_nome text;
  v_limp_nif text;
  v_created timestamptz;
  v_concluido timestamptz;
  v_aprovado timestamptz;
  v_started timestamptz;
  v_finished timestamptz;
  v_work_date date;
  v_cat text;
  v_finalidade text;
  v_prio text;
  v_status text;
  v_tipo_atend text;
  v_sol_nome text;
  v_sol_nif text;
  v_sol_email text;
  v_desc text;
  v_nec text;
  v_eq_nome text;
  v_eq_pat text;
  v_tags text[];
  v_residuos text[];
  v_relato text;
  v_eval_status text;
  v_eval_obs text;
  v_days_ago integer;
  v_hht_ini time;
  v_hht_fim time;
  v_mat_desc text;
  v_mat_qty numeric(10,2);
  v_mat_status text;
  v_clean_status text;
  v_clean_obs text;
  v_clean_cancel_reason text;
  v_dur_min integer;
BEGIN
  -- Trava dupla no servidor: valida sessão JWT e perfil ativo no banco
  v_jwt_email := lower(trim(COALESCE(auth.jwt() ->> 'email', '')));
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Acesso negado: operação restrita ao administrador autorizado.';
  END IF;

  SELECT *
    INTO v_caller
    FROM public.profiles
   WHERE id = auth.uid();

  IF v_caller.id IS NULL
     OR v_caller.ativo IS DISTINCT FROM true
     OR v_caller.role <> 'admin'
     OR lower(trim(COALESCE(v_caller.email, ''))) <> 'williamdevide@gmail.com'
     OR v_jwt_email <> 'williamdevide@gmail.com' THEN
    RAISE EXCEPTION 'Acesso negado: operação restrita ao administrador autorizado.';
  END IF;

  -- Carrega ambientes ativos reais
  SELECT COALESCE(array_agg(id ORDER BY is_unidade_movel ASC, codigo ASC), '{}')
    INTO v_env_ids
    FROM public.environments
   WHERE ativo = true;

  v_env_count := COALESCE(array_length(v_env_ids, 1), 0);
  IF v_env_count = 0 THEN
    RAISE EXCEPTION 'Cadastre ao menos um ambiente ativo antes de inserir dados de exemplo.';
  END IF;

  -- Prioriza ambiente marcado como Unidade Móvel para demandas UNIDADE_MOVEL
  SELECT id
    INTO v_mobile_env_id
    FROM public.environments
   WHERE ativo = true AND is_unidade_movel = true
   ORDER BY codigo ASC
   LIMIT 1;
  IF v_mobile_env_id IS NULL THEN
    v_mobile_env_id := v_env_ids[1];
  END IF;

  -- Reserva ao menos 1 ambiente sem limpeza recente (quando >= 4 ativos) para o semáforo do BI
  IF v_env_count >= 4 THEN
    v_clean_env_pool := v_env_ids[1:(v_env_count - 1)];
  ELSE
    v_clean_env_pool := v_env_ids;
  END IF;
  v_clean_env_count := COALESCE(array_length(v_clean_env_pool, 1), 1);

  -- Carrega perfis ativos reais com fallback seguro para o próprio administrador
  SELECT COALESCE(array_agg(id ORDER BY nome), '{}'),
         COALESCE(array_agg(nome ORDER BY nome), '{}')
    INTO v_aux_ids, v_aux_names
    FROM public.profiles
   WHERE ativo = true AND role = 'auxiliar';
  v_aux_count := COALESCE(array_length(v_aux_ids, 1), 0);
  IF v_aux_count = 0 THEN
    v_aux_ids := ARRAY[v_caller.id];
    v_aux_names := ARRAY[v_caller.nome];
    v_aux_count := 1;
  END IF;

  SELECT id, nome, nif
    INTO v_sup_id, v_sup_nome, v_sup_nif
    FROM public.profiles
   WHERE ativo = true AND role = 'supervisor'
   ORDER BY nome ASC
   LIMIT 1;
  IF v_sup_id IS NULL THEN
    v_sup_id := v_caller.id;
    v_sup_nome := v_caller.nome;
    v_sup_nif := v_caller.nif;
  END IF;

  SELECT COALESCE(array_agg(id ORDER BY nome), '{}'),
         COALESCE(array_agg(nome ORDER BY nome), '{}'),
         COALESCE(array_agg(nif ORDER BY nome), '{}')
    INTO v_limp_ids, v_limp_names, v_limp_nifs
    FROM public.profiles
   WHERE ativo = true AND role = 'limpeza';
  v_limp_count := COALESCE(array_length(v_limp_ids, 1), 0);
  IF v_limp_count = 0 THEN
    v_limp_ids := ARRAY[v_caller.id];
    v_limp_names := ARRAY[v_caller.nome];
    v_limp_nifs := ARRAY[v_caller.nif];
    v_limp_count := 1;
  END IF;

  -- Idempotência: zera tabelas operacionais e reinicia a sequência antes de repovoar
  DELETE FROM public.email_dispatch_logs WHERE true;
  DELETE FROM public.in_app_notifications WHERE true;
  DELETE FROM public.cleaning_logs WHERE true;
  DELETE FROM public.service_orders WHERE true;
  DELETE FROM public.audit_logs WHERE true;
  ALTER SEQUENCE public.service_order_seq RESTART WITH 1;

  -- 20 O.S. realistas nos últimos 45 dias:
  -- 6 PREDIAL, 5 EQUIPAMENTO, 3 UNIDADE_MOVEL, 6 COLETA_RESIDUOS (cobrindo os 7 status e os 10 tipos de resíduo)
  FOR v_i IN 1..20 LOOP
    v_eq_nome := NULL;
    v_eq_pat := NULL;
    v_nec := NULL;
    v_tags := '{}';
    v_residuos := '{}';
    v_relato := NULL;
    v_concluido := NULL;
    v_eval_status := NULL;
    v_eval_obs := NULL;
    v_aprovado := NULL;
    v_mat_desc := NULL;
    v_mat_qty := 1;
    v_mat_status := 'SOLICITADO';
    v_tipo_atend := 'INTERNO';
    v_hht_ini := '08:00'::time;
    v_hht_fim := '10:00'::time;
    v_sol_nif := lpad((48000 + v_i)::text, 5, '0');

    CASE v_i
      -- 6 PREDIAL
      WHEN 1 THEN
        v_cat := 'PREDIAL'; v_finalidade := 'CORRETIVA'; v_prio := 'ALTA'; v_status := 'novo'; v_days_ago := 1;
        v_sol_nome := 'Docente Demo (Automação)'; v_sol_email := 'docente.automacao.exemplo@sp.senai.br';
        v_desc := 'Infiltração próxima ao quadro de distribuição da parede oeste após chuva forte.';
        v_tags := ARRAY['Elétrica', 'Risco de Segurança'];
      WHEN 2 THEN
        v_cat := 'EQUIPAMENTO'; v_finalidade := 'PREVENTIVA'; v_prio := 'MEDIA'; v_status := 'planejado'; v_days_ago := 3;
        v_eq_nome := 'Torno CNC Romi GL240'; v_eq_pat := 'PAT-40821';
        v_sol_nome := 'Docente Demo (Usinagem)'; v_sol_email := 'docente.usinagem.exemplo@sp.senai.br';
        v_desc := 'Revisão preventiva de lubrificação automática e limpeza do trocador de calor.';
        v_nec := 'Agendado fora do horário das turmas de usinagem.';
        v_tags := ARRAY['Preventiva Programada', 'Equipamento Crítico'];
      WHEN 3 THEN
        v_cat := 'UNIDADE_MOVEL'; v_finalidade := 'CORRETIVA'; v_prio := 'URGENTE'; v_status := 'em_execucao'; v_days_ago := 4;
        v_sol_nome := 'Instrutor Demo (Unidades Móveis)'; v_sol_email := 'instrutor.um.exemplo@sp.senai.br';
        v_desc := 'Tomada industrial trifásica 380V com folga e 2 luminárias LED piscando na cabine.';
        v_nec := 'Substituição do plugue industrial e reatores LED.';
        v_tags := ARRAY['Elétrica', 'Parada de Aula'];
        v_hht_ini := '08:00'::time; v_hht_fim := '10:30'::time;
        v_mat_desc := 'Plugue Industrial 3P+T 32A 380V'; v_mat_qty := 1; v_mat_status := 'COMPRADO';
      WHEN 4 THEN
        v_cat := 'PREDIAL'; v_finalidade := 'CORRETIVA'; v_prio := 'MEDIA'; v_status := 'aguardando_material'; v_days_ago := 7;
        v_sol_nome := 'Coordenação Demo (Bloco B)'; v_sol_email := 'coordenacao.b.exemplo@sp.senai.br';
        v_desc := 'Fechadura antipânico da porta de acesso ao pátio travando ao fechar.';
        v_nec := 'Troca do cilindro e mola aérea hidráulica.';
        v_tags := ARRAY['Predial / Estrutural', 'Aguardando Compra'];
        v_hht_ini := '13:30'::time; v_hht_fim := '15:00'::time;
        v_mat_desc := 'Mola aérea hidráulica 80kg'; v_mat_qty := 1; v_mat_status := 'EM_COTACAO';
      WHEN 5 THEN
        v_cat := 'EQUIPAMENTO'; v_finalidade := 'CORRETIVA'; v_prio := 'ALTA'; v_status := 'aguardando_material'; v_days_ago := 9;
        v_eq_nome := 'Centro de Usinagem Vertical'; v_eq_pat := 'PAT-41209'; v_tipo_atend := 'EXTERNO';
        v_sol_nome := 'Docente Demo (CNC)'; v_sol_email := 'docente.cnc.exemplo@sp.senai.br';
        v_desc := 'Sensor indutivo de fim de curso do eixo X com leitura intermitente.';
        v_nec := 'Substituição do sensor PNP M12 e revisão do cabo.';
        v_tags := ARRAY['Equipamento Crítico', 'Aguardando Compra'];
        v_hht_ini := '09:00'::time; v_hht_fim := '10:15'::time;
        v_mat_desc := 'Sensor indutivo M12 PNP NA'; v_mat_qty := 2; v_mat_status := 'SOLICITADO';
      WHEN 6 THEN
        v_cat := 'PREDIAL'; v_finalidade := 'MELHORIA'; v_prio := 'MEDIA'; v_status := 'aguardando_aprovacao'; v_days_ago := 11;
        v_sol_nome := 'Coordenação Demo (Pedagógica)'; v_sol_email := 'coordenacao.ped.exemplo@sp.senai.br';
        v_desc := 'Instalação de 4 pontos de tomada 20A na bancada auxiliar da sala dos docentes.';
        v_nec := 'Adequação de carga conforme norma NBR 5410.';
        v_tags := ARRAY['Elétrica'];
        v_hht_ini := '08:00'::time; v_hht_fim := '11:30'::time;
        v_relato := 'Infraestrutura de eletrodutos concluída e tomadas testadas sob carga.';
        v_mat_desc := 'Conjunto tomada 20A padrão NBR'; v_mat_qty := 4; v_mat_status := 'UTILIZADO';
      WHEN 7 THEN
        v_cat := 'PREDIAL'; v_finalidade := 'CORRETIVA'; v_prio := 'MEDIA'; v_status := 'finalizado'; v_days_ago := 16;
        v_sol_nome := 'Docente Demo (Eletroeletrônica)'; v_sol_email := 'docente.eletro.exemplo@sp.senai.br';
        v_desc := 'Vazamento contínuo na torneira da pia de apoio do laboratório.';
        v_nec := 'Troca de reparo cerâmico 1/4 de volta.';
        v_tags := ARRAY['Hidráulica'];
        v_hht_ini := '14:00'::time; v_hht_fim := '15:15'::time;
        v_relato := 'Reparo substituído, vedação testada e bancada higienizada.';
        v_eval_status := 'APROVADO'; v_eval_obs := 'Serviço conferido e sem vazamentos.';
        v_mat_desc := 'Reparo MVS 1/4 de volta'; v_mat_qty := 1; v_mat_status := 'UTILIZADO';
      WHEN 8 THEN
        v_cat := 'PREDIAL'; v_finalidade := 'PREVENTIVA'; v_prio := 'BAIXA'; v_status := 'finalizado'; v_days_ago := 34;
        v_sol_nome := 'Supervisor Demo (Predial)'; v_sol_email := 'predial.exemplo@sp.senai.br';
        v_desc := 'Limpeza de calhas e verificação de rufos na cobertura do bloco principal.';
        v_nec := 'Manutenção preventiva trimestral de drenagem pluvial.';
        v_tags := ARRAY['Predial / Estrutural', 'Preventiva Programada'];
        v_hht_ini := '07:30'::time; v_hht_fim := '11:00'::time;
        v_relato := 'Calhas desobstruídas e vazão normalizada.';
        v_eval_status := 'APROVADO'; v_eval_obs := 'Área inspecionada e liberada.';
      WHEN 9 THEN
        v_cat := 'PREDIAL'; v_finalidade := 'PREDITIVA'; v_prio := 'MEDIA'; v_status := 'finalizado'; v_days_ago := 41;
        v_sol_nome := 'Docente Demo (Elétrica)'; v_sol_email := 'docente.eletrica.exemplo@sp.senai.br';
        v_desc := 'Termografia preventiva nos quadros gerais de baixa tensão (QGBT).';
        v_nec := 'Identificar pontos quentes antes do pico de demanda.';
        v_tags := ARRAY['Elétrica', 'Preventiva Programada'];
        v_hht_ini := '13:00'::time; v_hht_fim := '16:00'::time;
        v_relato := 'Termografia executada; realizado reaperto em dois bornes do circuito 4.';
        v_eval_status := 'APROVADO'; v_eval_obs := 'Relatório térmico arquivado.';
      WHEN 10 THEN
        v_cat := 'EQUIPAMENTO'; v_finalidade := 'PREVENTIVA'; v_prio := 'BAIXA'; v_status := 'finalizado'; v_days_ago := 19;
        v_eq_nome := 'Ar-Condicionado Split 24.000 BTUs'; v_eq_pat := 'PAT-31904';
        v_sol_nome := 'Docente Demo (TI)'; v_sol_email := 'docente.ti.exemplo@sp.senai.br';
        v_desc := 'Higienização preventiva de filtros, serpentina e bandeja de drenagem.';
        v_nec := 'Rotina semestral de climatização.';
        v_tags := ARRAY['Climatização', 'Preventiva Programada'];
        v_hht_ini := '08:00'::time; v_hht_fim := '10:00'::time;
        v_relato := 'Filtros higienizados, dreno desobstruído e temperatura estabilizada em 22°C.';
        v_eval_status := 'APROVADO'; v_eval_obs := 'Climatização operando normalmente.';
        v_mat_desc := 'Bactericida spray para serpentina'; v_mat_qty := 1; v_mat_status := 'UTILIZADO';
      WHEN 11 THEN
        v_cat := 'EQUIPAMENTO'; v_finalidade := 'CORRETIVA'; v_prio := 'ALTA'; v_status := 'finalizado'; v_days_ago := 38;
        v_eq_nome := 'Compressor de Ar Parafuso 15HP'; v_eq_pat := 'PAT-29811';
        v_sol_nome := 'Instrutor Demo (Manutenção)'; v_sol_email := 'instrutor.manut.exemplo@sp.senai.br';
        v_desc := 'Queda de pressão na linha pneumática durante aulas simultâneas.';
        v_nec := 'Troca do elemento separador e filtro de ar.';
        v_tags := ARRAY['Equipamento Crítico'];
        v_hht_ini := '09:00'::time; v_hht_fim := '12:30'::time;
        v_relato := 'Elemento filtrante substituído; pressão estabilizada em 8 bar.';
        v_eval_status := 'APROVADO'; v_eval_obs := 'Teste de estanqueidade aprovado.';
        v_mat_desc := 'Kit filtro de ar e separador'; v_mat_qty := 1; v_mat_status := 'UTILIZADO';
      WHEN 12 THEN
        v_cat := 'UNIDADE_MOVEL'; v_finalidade := 'PREVENTIVA'; v_prio := 'MEDIA'; v_status := 'finalizado'; v_days_ago := 14;
        v_sol_nome := 'Instrutor Demo (Unidades Móveis)'; v_sol_email := 'instrutor.um2.exemplo@sp.senai.br';
        v_desc := 'Checklist elétrico e revisão do sistema de aterramento antes de viagem.';
        v_nec := 'Validação obrigatória pré-deslocamento.';
        v_tags := ARRAY['Elétrica', 'Preventiva Programada'];
        v_hht_ini := '08:30'::time; v_hht_fim := '11:00'::time;
        v_relato := 'Continuidade do aterramento validada e cabos de extensão inspecionados.';
        v_eval_status := 'APROVADO'; v_eval_obs := 'Unidade Móvel liberada para expedição.';
      WHEN 13 THEN
        v_cat := 'UNIDADE_MOVEL'; v_finalidade := 'CORRETIVA'; v_prio := 'EMERGENCIA'; v_status := 'finalizado'; v_days_ago := 43;
        v_sol_nome := 'Coordenação Demo (Unidades Móveis)'; v_sol_email := 'coord.um.exemplo@sp.senai.br';
        v_desc := 'Disjuntor geral desarmando com máquina de solda MIG ligada.';
        v_nec := 'Substituição imediata do disjuntor termomagnético.';
        v_tags := ARRAY['Elétrica', 'Risco de Segurança', 'Parada de Aula'];
        v_hht_ini := '13:00'::time; v_hht_fim := '16:30'::time;
        v_relato := 'Disjuntor tripolar 63A substituído e circuito balanceado.';
        v_eval_status := 'APROVADO'; v_eval_obs := 'Testado com 2 máquinas em operação.';
        v_mat_desc := 'Disjuntor Tripolar DIN 63A Curva C'; v_mat_qty := 1; v_mat_status := 'UTILIZADO';
      WHEN 14 THEN
        v_cat := 'EQUIPAMENTO'; v_finalidade := 'CORRETIVA'; v_prio := 'MEDIA'; v_status := 'reprovado'; v_days_ago := 18;
        v_eq_nome := 'Retífica Plana Tangencial'; v_eq_pat := 'PAT-33450';
        v_sol_nome := 'Docente Demo (Ferramentaria)'; v_sol_email := 'docente.ferr.exemplo@sp.senai.br';
        v_desc := 'Ruído anormal no mancal da bomba de fluido refrigerante.';
        v_nec := 'Lubrificação e alinhamento do conjunto motor-bomba.';
        v_tags := ARRAY['Equipamento Crítico'];
        v_hht_ini := '10:00'::time; v_hht_fim := '11:30'::time;
        v_relato := 'Realizado ajuste de alinhamento e limpeza do reservatório.';
        v_eval_status := 'PENDENCIAS'; v_eval_obs := 'Ruído persistiu sob carga máxima; substituir rolamento e reenviar foto.';
      -- 6 COLETA_RESIDUOS (cobrindo todos os 10 tipos de resíduo; 2 com perigoso, 1 em aberto)
      WHEN 15 THEN
        v_cat := 'COLETA_RESIDUOS'; v_finalidade := 'COLETA'; v_prio := 'MEDIA'; v_status := 'novo'; v_days_ago := 2;
        v_sol_nome := 'Instrutor Demo (Oficina)'; v_sol_email := 'instrutor.oficina.exemplo@sp.senai.br';
        v_desc := 'Aparas de cobre e sobras de fios separadas na caçamba azul.';
        v_residuos := ARRAY['Cobre', 'Fios de cobre'];
      WHEN 16 THEN
        v_cat := 'COLETA_RESIDUOS'; v_finalidade := 'COLETA'; v_prio := 'BAIXA'; v_status := 'planejado'; v_days_ago := 5;
        v_sol_nome := 'Docente Demo (Usinagem)'; v_sol_email := 'docente.cavaco.exemplo@sp.senai.br';
        v_desc := 'Recipientes cheios de cavaco de latão e bronze.';
        v_nec := 'Coleta programada na rota da tarde.';
        v_residuos := ARRAY['Latão', 'Bronze'];
      WHEN 17 THEN
        v_cat := 'COLETA_RESIDUOS'; v_finalidade := 'COLETA'; v_prio := 'URGENTE'; v_status := 'em_execucao'; v_days_ago := 8;
        v_sol_nome := 'Instrutor Demo (Soldagem)'; v_sol_email := 'instrutor.solda.exemplo@sp.senai.br';
        v_desc := 'Estopas contaminadas com óleo e EPIs de couro desgastados para descarte.';
        v_nec := 'Utilizar luva nitrílica e tambor homologado.';
        v_residuos := ARRAY['Resíduos contaminados e perigosos', 'Avental e luva de couro'];
        v_hht_ini := '09:00'::time; v_hht_fim := '09:45'::time;
      WHEN 18 THEN
        v_cat := 'COLETA_RESIDUOS'; v_finalidade := 'COLETA'; v_prio := 'MEDIA'; v_status := 'aguardando_aprovacao'; v_days_ago := 12;
        v_sol_nome := 'Docente Demo (Metalmecânica)'; v_sol_email := 'docente.metal.exemplo@sp.senai.br';
        v_desc := '';
        v_nec := 'Retirada das caixas identificadas junto ao almoxarifado.';
        v_residuos := ARRAY['Alumínio', 'Aço carbono'];
        v_hht_ini := '14:00'::time; v_hht_fim := '14:40'::time;
        v_relato := 'Resíduos metálicos coletados e segregados na central de reciclagem.';
      WHEN 19 THEN
        v_cat := 'COLETA_RESIDUOS'; v_finalidade := 'COLETA'; v_prio := 'MEDIA'; v_status := 'finalizado'; v_days_ago := 22;
        v_sol_nome := 'Instrutor Demo (Solda)'; v_sol_email := 'instrutor.solda2.exemplo@sp.senai.br';
        v_desc := 'Descarte de consumíveis gastos das cabines de solda e corte.';
        v_nec := 'Remoção semanal dos coletores de bancada.';
        v_residuos := ARRAY['Ponta de eletrodo', 'Disco de corte'];
        v_hht_ini := '15:00'::time; v_hht_fim := '15:45'::time;
        v_relato := 'Coletores esvaziados e material acondicionado no abrigo externo.';
        v_eval_status := 'APROVADO'; v_eval_obs := 'Coleta conferida e área liberada.';
      WHEN 20 THEN
        v_cat := 'COLETA_RESIDUOS'; v_finalidade := 'COLETA'; v_prio := 'ALTA'; v_status := 'finalizado'; v_days_ago := 36;
        v_sol_nome := 'Docente Demo (Usinagem)'; v_sol_email := 'docente.cnc2.exemplo@sp.senai.br';
        v_desc := 'Recipientes com óleo solúvel contaminado e aparas de cobre oxidadas.';
        v_nec := 'Segregação prioritária por periculosidade.';
        v_residuos := ARRAY['Resíduos contaminados e perigosos', 'Cobre'];
        v_hht_ini := '10:00'::time; v_hht_fim := '11:00'::time;
        v_relato := 'Acondicionamento concluído conforme procedimento ambiental.';
        v_eval_status := 'APROVADO'; v_eval_obs := 'Destinação controlada validada.';
    END CASE;

    IF v_cat = 'UNIDADE_MOVEL' THEN
      v_env_id := v_mobile_env_id;
    ELSE
      v_env_id := v_env_ids[((v_i - 1) % v_env_count) + 1];
    END IF;
    SELECT * INTO v_env FROM public.environments WHERE id = v_env_id;

    v_created := now() - make_interval(days => v_days_ago, hours => (v_i % 6) + 1);
    v_work_date := (v_created + interval '2 hours')::date;

    IF v_status IN ('aguardando_aprovacao', 'finalizado', 'reprovado') THEN
      v_concluido := v_created + make_interval(hours => 6 + (v_i % 10));
    END IF;
    IF v_status = 'finalizado' THEN
      v_aprovado := v_concluido + make_interval(hours => 2 + (v_i % 4));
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
      tipo_atendimento,
      finalidade,
      prioridade,
      status,
      solicitante_nome,
      solicitante_nif,
      solicitante_email,
      descricao,
      necessidade_avaliada,
      etiquetas,
      residuos_tipos,
      data_planejada,
      tempo_estimado_horas,
      triado_por,
      triado_em,
      execucao_iniciada_em,
      execucao_iniciada_por,
      execucao_iniciada_por_nome,
      relato_tecnico,
      concluido_em,
      avaliacao_status,
      avaliacao_observacoes,
      aprovado_por,
      aprovado_por_nome,
      aprovado_por_nif,
      aprovado_em,
      email_abertura_enviado,
      email_aprovacao_enviado,
      notificado_em,
      created_at,
      updated_at
    ) VALUES (
      v_env.id,
      v_env.codigo,
      v_env.nome,
      v_env.bloco,
      v_env.setor,
      v_cat,
      v_eq_nome,
      v_eq_pat,
      v_tipo_atend,
      v_finalidade,
      v_prio,
      v_status,
      v_sol_nome,
      v_sol_nif,
      v_sol_email,
      v_desc,
      v_nec,
      v_tags,
      v_residuos,
      CASE WHEN v_status <> 'novo' THEN v_work_date ELSE NULL END,
      CASE WHEN v_status <> 'novo' THEN ROUND((1.0 + (v_i % 4) * 0.5)::numeric, 2) ELSE NULL END,
      CASE WHEN v_status <> 'novo' THEN v_sup_id ELSE NULL END,
      CASE WHEN v_status <> 'novo' THEN v_created + interval '1 hour' ELSE NULL END,
      CASE WHEN v_status = 'em_execucao' THEN now() - make_interval(mins => 20 + v_i) ELSE NULL END,
      CASE WHEN v_status = 'em_execucao' THEN v_aux_ids[((v_i - 1) % v_aux_count) + 1] ELSE NULL END,
      CASE WHEN v_status = 'em_execucao' THEN v_aux_names[((v_i - 1) % v_aux_count) + 1] ELSE NULL END,
      v_relato,
      v_concluido,
      v_eval_status,
      v_eval_obs,
      CASE WHEN v_status IN ('finalizado', 'reprovado') THEN v_sup_id ELSE NULL END,
      CASE WHEN v_status IN ('finalizado', 'reprovado') THEN v_sup_nome ELSE NULL END,
      CASE WHEN v_status IN ('finalizado', 'reprovado') THEN v_sup_nif ELSE NULL END,
      CASE WHEN v_status IN ('finalizado', 'reprovado') THEN COALESCE(v_aprovado, v_concluido + interval '1 hour') ELSE NULL END,
      true,
      (v_status = 'finalizado'),
      CASE WHEN v_status = 'finalizado' THEN v_aprovado ELSE NULL END,
      v_created,
      COALESCE(v_aprovado, v_concluido, v_created + interval '2 hours')
    )
    RETURNING id INTO v_order_id;

    v_os_ids := array_append(v_os_ids, v_order_id);
    v_inserted_orders := v_inserted_orders + 1;

    -- Equipe designada para O.S. triadas
    IF v_status <> 'novo' THEN
      v_aux_id := v_aux_ids[((v_i - 1) % v_aux_count) + 1];
      v_aux_nome := v_aux_names[((v_i - 1) % v_aux_count) + 1];
      INSERT INTO public.service_order_assignees (service_order_id, profile_id, assigned_by)
      VALUES (v_order_id, v_aux_id, v_sup_id)
      ON CONFLICT DO NOTHING;

      -- Segundo auxiliar em demandas de maior porte quando disponível
      IF v_aux_count >= 2 AND v_i IN (3, 11, 13) THEN
        v_aux_id_2 := v_aux_ids[(v_i % v_aux_count) + 1];
        v_aux_nome_2 := v_aux_names[(v_i % v_aux_count) + 1];
        INSERT INTO public.service_order_assignees (service_order_id, profile_id, assigned_by)
        VALUES (v_order_id, v_aux_id_2, v_sup_id)
        ON CONFLICT DO NOTHING;
      END IF;
    END IF;

    -- Apontamentos de HHT (sempre hora_termino > hora_inicio)
    IF v_status IN ('em_execucao', 'aguardando_material', 'aguardando_aprovacao', 'finalizado', 'reprovado') THEN
      INSERT INTO public.work_logs (
        service_order_id, auxiliar_id, auxiliar_nome, data_execucao, hora_inicio, hora_termino, observacao
      ) VALUES (
        v_order_id,
        v_aux_id,
        v_aux_nome,
        v_work_date,
        v_hht_ini,
        v_hht_fim,
        CASE WHEN v_cat = 'COLETA_RESIDUOS' THEN 'Coleta e segregação de resíduos.' ELSE 'Execução técnica registrada.' END
      );
    END IF;

    -- Materiais nas O.S. de manutenção que utilizam/aguardam insumos
    IF v_mat_desc IS NOT NULL THEN
      INSERT INTO public.service_order_materials (
        service_order_id, descricao, quantidade, status_compra, observacao
      ) VALUES (
        v_order_id, v_mat_desc, v_mat_qty, v_mat_status, 'Item de exemplo (Modo Apresentação).'
      );
    END IF;
  END LOOP;

  -- 16 registros em public.cleaning_logs (12 concluídas, 2 em andamento, 2 canceladas)
  FOR v_i IN 1..16 LOOP
    v_env_id := v_clean_env_pool[((v_i - 1) % v_clean_env_count) + 1];
    SELECT * INTO v_env FROM public.environments WHERE id = v_env_id;

    v_limp_id := v_limp_ids[((v_i - 1) % v_limp_count) + 1];
    v_limp_nome := v_limp_names[((v_i - 1) % v_limp_count) + 1];
    v_limp_nif := v_limp_nifs[((v_i - 1) % v_limp_count) + 1];
    v_clean_obs := NULL;
    v_clean_cancel_reason := NULL;
    v_finished := NULL;

    IF v_i <= 12 THEN
      v_clean_status := 'concluida';
      v_dur_min := 15 + ((v_i * 7) % 31); -- intervalo realista entre 15 e 45 min
      v_started := now() - make_interval(days => (v_i * 3) - 2, hours => 2 + (v_i % 5));
      v_finished := v_started + make_interval(mins => v_dur_min);
      v_clean_obs := 'Higienização completa de bancadas, pisos e coletores.';
    ELSIF v_i <= 14 THEN
      v_clean_status := 'em_andamento';
      v_started := now() - make_interval(mins => CASE WHEN v_i = 13 THEN 14 ELSE 29 END);
      v_clean_obs := 'Limpeza em andamento (Modo Apresentação).';
    ELSE
      v_clean_status := 'cancelada';
      v_started := now() - make_interval(days => CASE WHEN v_i = 15 THEN 4 ELSE 17 END, hours => 3);
      v_clean_cancel_reason := CASE
        WHEN v_i = 15 THEN 'Ambiente em uso por aula prática.'
        ELSE 'Reagendada pela coordenação pedagógica.'
      END;
    END IF;

    INSERT INTO public.cleaning_logs (
      environment_id,
      environment_codigo,
      environment_nome,
      environment_bloco,
      environment_setor,
      profissional_id,
      profissional_nome,
      profissional_nif,
      status,
      iniciado_em,
      finalizado_em,
      cancelado_em,
      motivo_cancelamento,
      observacao
    ) VALUES (
      v_env.id,
      v_env.codigo,
      v_env.nome,
      v_env.bloco,
      v_env.setor,
      v_limp_id,
      v_limp_nome,
      v_limp_nif,
      v_clean_status,
      v_started,
      v_finished,
      CASE WHEN v_clean_status = 'cancelada' THEN v_started + interval '8 minutes' ELSE NULL END,
      v_clean_cancel_reason,
      v_clean_obs
    );

    v_inserted_cleanings := v_inserted_cleanings + 1;
  END LOOP;

  -- 3 notificações in-app recentes para demonstração do sininho
  INSERT INTO public.in_app_notifications (
    service_order_id, target_role, titulo, mensagem, tipo, lida, created_at
  ) VALUES
    (
      v_os_ids[17],
      'supervisor',
      'Nova Coleta de Resíduos (Perigoso)',
      'Resíduos contaminados e perigosos, Avental e luva de couro aguardando conclusão.',
      'ABERTURA',
      false,
      now() - interval '25 minutes'
    ),
    (
      v_os_ids[6],
      'supervisor',
      'Execução concluída — Aguardando aprovação',
      'Instalação de tomadas concluída e enviada para conferência da Supervisão.',
      'EXECUCAO',
      false,
      now() - interval '2 hours'
    ),
    (
      v_os_ids[7],
      'gestao',
      'O.S. Aprovada pela Supervisão',
      'Reparo hidráulico finalizado e aprovado com evidência fotográfica.',
      'APROVACAO',
      true,
      now() - interval '1 day'
    );

  INSERT INTO public.audit_logs (
    actor_id,
    actor_nome,
    actor_role,
    acao,
    detalhes
  ) VALUES (
    auth.uid(),
    v_caller.nome,
    'admin',
    'DEMO_SEED_POPULADO',
    jsonb_build_object(
      'inserted_orders', v_inserted_orders,
      'inserted_cleanings', v_inserted_cleanings
    )
  );

  RETURN jsonb_build_object(
    'ok', true,
    'inserted_orders', v_inserted_orders,
    'inserted_cleanings', v_inserted_cleanings,
    'message', format(
      'Dados de exemplo inseridos! %s O.S. e %s registro(s) de limpeza carregados.',
      v_inserted_orders,
      v_inserted_cleanings
    )
  );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_seed_demo_data() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_seed_demo_data() TO authenticated;
