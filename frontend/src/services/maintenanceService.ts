import { supabase, isSupabaseConfigured } from './supabaseClient';
import {
  Ticket,
  RoomEnvironment,
  UrgencyTag,
  WasteType,
  NotificationSettings,
  MaterialItem,
  TicketStatus,
  UserProfile,
  OsCategory,
  TipoAtendimento,
  FinalidadeServico,
  Prioridade,
  WorkLog,
  InAppNotification,
  RoleDefinition,
  CleaningLog,
  EmailDispatchLog,
  AssigneeRole,
  EquipmentAuthStatus,
  Certification,
  UserCertification,
  WasteCollectionSettings,
  ServiceOrderQuote,
  ArptData,
  AuditModule,
  AuditOperation,
  AuditSeverity,
  AuditLogEntry,
  AuditLogFilters,
  AuditLogStats,
  AuditLogQueryResult,
  AuditChainVerification,
} from '../types';

export const DEFAULT_ROLE_DEFINITIONS: RoleDefinition[] = [
  { code: 'admin', displayName: 'Administrador', description: 'Acesso total ao sistema, gestão de cargos e todos os usuários.', corHex: '#111827', hierarchyLevel: 100, isSystem: true, ativo: true },
  { code: 'gestao', displayName: 'Gestão', description: 'Visão estratégica, indicadores, gestão de gestão, supervisão, auxiliares e limpeza.', corHex: '#059669', hierarchyLevel: 80, isSystem: true, ativo: true },
  { code: 'supervisor', displayName: 'Supervisor', description: 'Triagem, urgência, aprovação de O.S., gestão de supervisão, auxiliares e limpeza.', corHex: '#b01020', hierarchyLevel: 60, isSystem: true, ativo: true },
  { code: 'auxiliar', displayName: 'Oficial', description: 'Execução de O.S. designadas, HHT e fotos (visão mobile-first).', corHex: '#004B8D', hierarchyLevel: 40, isSystem: true, ativo: true },
  { code: 'limpeza', displayName: 'Limpeza', description: 'Registro de início/fim/cancelamento de limpezas via QR Code.', corHex: '#0891b2', hierarchyLevel: 40, isSystem: true, ativo: true },
];

// Event bus interno para atualização instantânea em 0ms na mesma aba (sem F5)
function emitRefresh(
  topic:
    | 'tickets'
    | 'rooms'
    | 'tags'
    | 'wasteTypes'
    | 'wasteSettings'
    | 'certifications'
    | 'users'
    | 'roles'
    | 'cleanings'
    | 'notifications'
    | 'audit'
) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(`sigmanu:refresh:${topic}`));
  }
}

// =============================================================================
// DADOS INICIAIS (SEM DADOS PESSOAIS REAIS — CONFORMIDADE LGPD / PSI v.05)
// =============================================================================

export const DEFAULT_CERTIFICATIONS: Certification[] = [
  { id: 'cert-nr10', codigo: 'NR-10', nome: 'Segurança em Instalações e Serviços em Eletricidade', descricao: 'Trabalhos em instalações elétricas de baixa tensão.', exigeArpt: true, ativo: true },
  { id: 'cert-nr10-sep', codigo: 'NR-10 SEP', nome: 'Sistema Elétrico de Potência (Alta Tensão)', descricao: 'Complemento SEP para trabalhos em alta tensão.', exigeArpt: true, ativo: true },
  { id: 'cert-nr12', codigo: 'NR-12', nome: 'Segurança no Trabalho em Máquinas e Equipamentos', descricao: 'Intervenções e manutenção em máquinas e equipamentos industriais.', exigeArpt: false, ativo: true },
  { id: 'cert-nr18', codigo: 'NR-18', nome: 'Condições e Meio Ambiente de Trabalho na Construção', descricao: 'Serviços prediais, reformas e obras civis.', exigeArpt: false, ativo: true },
  { id: 'cert-nr33', codigo: 'NR-33', nome: 'Segurança e Saúde nos Trabalhos em Espaços Confinados', descricao: 'Entrada e trabalho em espaços confinados.', exigeArpt: true, ativo: true },
  { id: 'cert-nr35', codigo: 'NR-35', nome: 'Trabalho em Altura', descricao: 'Atividades acima de 2,0 m com risco de queda.', exigeArpt: true, ativo: true },
  { id: 'cert-tq', codigo: 'TQ', nome: 'Trabalho a Quente', descricao: 'Soldagem, corte, esmerilhamento e atividades com geração de calor/centelha.', exigeArpt: true, ativo: true },
  { id: 'cert-nr11', codigo: 'NR-11', nome: 'Transporte, Movimentação, Armazenagem e Manuseio de Materiais', descricao: 'Operação de empilhadeiras, paleteiras, talhas e transporte de cargas.', exigeArpt: false, ativo: true },
];

export const DEFAULT_WASTE_COLLECTION_SETTINGS: WasteCollectionSettings = {
  id: 1,
  diasSemana: ['SEG', 'TER', 'QUA', 'QUI', 'SEX'],
  horarioInicio: '08:00',
  horarioFim: '17:00',
  janelasExtras: '',
  observacoes: 'Os resíduos devem estar segregados e identificados antes do recolhimento.',
};

export const DEFAULT_URGENCY_TAGS: UrgencyTag[] = [
  { id: 'tag-risco', nome: 'Risco de Segurança', slug: 'risco-seguranca', corHex: '#b01020', nivel: 5, slaHoras: 2, exigeArpt: true, requiredCertificationIds: [] },
  { id: 'tag-parada', nome: 'Parada de Aula', slug: 'parada-aula', corHex: '#dc2626', nivel: 4, slaHoras: 4, exigeArpt: false, requiredCertificationIds: [] },
  { id: 'tag-equip', nome: 'Equipamento Crítico', slug: 'equipamento-critico', corHex: '#ea580c', nivel: 4, slaHoras: 8, exigeArpt: false, requiredCertificationIds: [] },
  { id: 'tag-eletrica', nome: 'Elétrica', slug: 'eletrica', corHex: '#d97706', nivel: 3, slaHoras: 24, exigeArpt: true, requiredCertificationIds: [] },
  { id: 'tag-hidraulica', nome: 'Hidráulica', slug: 'hidraulica', corHex: '#0284c7', nivel: 3, slaHoras: 24, exigeArpt: false, requiredCertificationIds: [] },
  { id: 'tag-clima', nome: 'Climatização', slug: 'climatizacao', corHex: '#0891b2', nivel: 2, slaHoras: 48, exigeArpt: false, requiredCertificationIds: [] },
  { id: 'tag-predial', nome: 'Predial / Estrutural', slug: 'predial-estrutural', corHex: '#475569', nivel: 2, slaHoras: 72, exigeArpt: false, requiredCertificationIds: [] },
  { id: 'tag-compra', nome: 'Aguardando Compra', slug: 'aguardando-compra', corHex: '#7c3aed', nivel: 2, slaHoras: null, exigeArpt: false, requiredCertificationIds: [] },
  { id: 'tag-prev', nome: 'Preventiva Programada', slug: 'preventiva-programada', corHex: '#059669', nivel: 1, slaHoras: 168, exigeArpt: false, requiredCertificationIds: [] },
];

export const DEFAULT_WASTE_TYPES: WasteType[] = [
  { id: 'res-cobre', nome: 'Cobre', slug: 'cobre', corHex: '#b45309', perigoso: false, ordem: 1, ativo: true },
  { id: 'res-latao', nome: 'Latão', slug: 'latao', corHex: '#ca8a04', perigoso: false, ordem: 2, ativo: true },
  { id: 'res-bronze', nome: 'Bronze', slug: 'bronze', corHex: '#9a3412', perigoso: false, ordem: 3, ativo: true },
  { id: 'res-aluminio', nome: 'Alumínio', slug: 'aluminio', corHex: '#64748b', perigoso: false, ordem: 4, ativo: true },
  { id: 'res-aco-carbono', nome: 'Aço carbono', slug: 'aco-carbono', corHex: '#334155', perigoso: false, ordem: 5, ativo: true },
  { id: 'res-fios-cobre', nome: 'Fios de cobre', slug: 'fios-de-cobre', corHex: '#d97706', perigoso: false, ordem: 6, ativo: true },
  { id: 'res-contaminados', nome: 'Resíduos contaminados e perigosos', slug: 'residuos-contaminados-perigosos', corHex: '#b01020', perigoso: true, ordem: 7, ativo: true },
  { id: 'res-ponta-eletrodo', nome: 'Ponta de eletrodo', slug: 'ponta-de-eletrodo', corHex: '#0284c7', perigoso: false, ordem: 8, ativo: true },
  { id: 'res-disco-corte', nome: 'Disco de corte', slug: 'disco-de-corte', corHex: '#475569', perigoso: false, ordem: 9, ativo: true },
  { id: 'res-avental-luva', nome: 'Avental e luva de couro', slug: 'avental-luva-couro', corHex: '#78350f', perigoso: false, ordem: 10, ativo: true },
];

export const INITIAL_ROOMS: RoomEnvironment[] = [
  {
    id: 'sala-01-cnc',
    codigo: 'SL-01',
    slug: 'sala-01-cnc',
    nome: 'Laboratório de Usinagem CNC',
    bloco: 'Bloco A - Superior',
    setor: 'Mecânica de Precisão',
    tipo: 'Laboratório',
    isUnidadeMovel: false,
    ativo: true,
  },
  {
    id: 'oficina-mecanica',
    codigo: 'OF-MEC',
    slug: 'oficina-mecanica',
    nome: 'Oficina de Ajustagem Mecânica e Solda',
    bloco: 'Bloco A - Térreo',
    setor: 'Metalmecânica',
    tipo: 'Oficina',
    isUnidadeMovel: false,
    ativo: true,
  },
  {
    id: 'lab-eletrica',
    codigo: 'LB-ELET',
    slug: 'lab-eletrica',
    nome: 'Laboratório de Eletroeletrônica e CLP',
    bloco: 'Bloco B - Térreo',
    setor: 'Eletroeletrônica',
    tipo: 'Laboratório',
    isUnidadeMovel: false,
    ativo: true,
  },
  {
    id: 'lab-informatica-1',
    codigo: 'LB-INFO-01',
    slug: 'lab-informatica-1',
    nome: 'Laboratório de Informática 01 (CAD/CAM)',
    bloco: 'Bloco B - 1º Andar',
    setor: 'Tecnologia da Informação',
    tipo: 'Laboratório',
    isUnidadeMovel: false,
    ativo: true,
  },
  {
    id: 'sala-professores',
    codigo: 'SL-PROF',
    slug: 'sala-professores',
    nome: 'Sala dos Docentes e Coordenação',
    bloco: 'Bloco Administrativo',
    setor: 'Coordenação Pedagógica',
    tipo: 'Administrativo',
    isUnidadeMovel: false,
    ativo: true,
  },
  {
    id: 'auditorio-central',
    codigo: 'AUD-01',
    slug: 'auditorio-central',
    nome: 'Auditório SENAI Ourinhos',
    bloco: 'Bloco Central',
    setor: 'Eventos & Comunidade',
    tipo: 'Auditório',
    isUnidadeMovel: false,
    ativo: true,
  },
  {
    id: 'unidade-movel-01',
    codigo: 'UM-01',
    slug: 'unidade-movel-01',
    nome: 'Unidade Móvel de Soldagem e Mecânica',
    bloco: 'Externo / Itinerante',
    setor: 'Unidades Móveis',
    tipo: 'Unidade Móvel',
    isUnidadeMovel: true,
    placaOuId: 'UM-SENAI-01',
    ativo: true,
  },
];

export const DEFAULT_TEAM_PROFILES: UserProfile[] = [
  {
    uid: 'aux_01',
    nome: 'Auxiliar Manutenção A',
    email: 'auxiliar.a@sp.senai.br',
    nif: '90011',
    role: 'auxiliar',
    setor: 'Manutenção Predial',
    especialidade: 'Elétrica & Climatização',
    ativo: true,
  },
  {
    uid: 'aux_02',
    nome: 'Auxiliar Manutenção B',
    email: 'auxiliar.b@sp.senai.br',
    nif: '90012',
    role: 'auxiliar',
    setor: 'Manutenção Industrial',
    especialidade: 'Mecânica & Solda',
    ativo: true,
  },
  {
    uid: 'aux_03',
    nome: 'Auxiliar Manutenção C',
    email: 'auxiliar.c@sp.senai.br',
    nif: '90013',
    role: 'auxiliar',
    setor: 'Manutenção Predial',
    especialidade: 'Hidráulica & Civil',
    ativo: true,
  },
];

export const INITIAL_SETTINGS: NotificationSettings = {
  emailsGestao: ['direcao.ourinhos@sp.senai.br', 'coordenacao.ourinhos@sp.senai.br'],
  emailsSupervisores: ['manutencao.ourinhos@sp.senai.br'],
  enviarNaAbertura: true,
  enviarAoFinalizar: true,
  notificarAuxiliaresNaDesignacao: true,
};

function calcHours(horaInicio: string, horaTermino: string): number {
  const [h1, m1] = horaInicio.split(':').map(Number);
  const [h2, m2] = horaTermino.split(':').map(Number);
  if ([h1, m1, h2, m2].some((v) => Number.isNaN(v))) return 0;
  const diffMin = h2 * 60 + m2 - (h1 * 60 + m1);
  if (diffMin <= 0) return 0;
  return Math.round((diffMin / 60) * 100) / 100;
}

function sumHHT(logs: WorkLog[]): number {
  return Math.round(logs.reduce((acc, item) => acc + (Number(item.horasTrabalhadas) || 0), 0) * 100) / 100;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function toLocalDateStr(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function toLocalTimeStr(d: Date): string {
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
}

/**
 * Converte um intervalo real (cronômetro) em 1 ou 2 registros de work_logs
 * garantindo sempre hora_termino > hora_inicio (constraint chk_work_logs_horario no Postgres).
 */
function buildWorkLogIntervals(
  startIso: string,
  endIso: string,
): Array<{ dataExecucao: string; horaInicio: string; horaTermino: string; horasTrabalhadas: number }> {
  const start = new Date(startIso);
  let end = new Date(endIso);
  if (Number.isNaN(start.getTime())) return [];
  if (Number.isNaN(end.getTime()) || end.getTime() <= start.getTime() + 1000) {
    end = new Date(start.getTime() + 60_000);
  }

  const sameDay = toLocalDateStr(start) === toLocalDateStr(end);
  if (sameDay) {
    const hIni = toLocalTimeStr(start);
    let hFim = toLocalTimeStr(end);
    if (hFim <= hIni) {
      const bumped = new Date(start.getTime() + 60_000);
      hFim = toLocalTimeStr(bumped);
    }
    const diffH = Math.max(0.01, Math.round(((end.getTime() - start.getTime()) / 3_600_000) * 100) / 100);
    return [{ dataExecucao: toLocalDateStr(start), horaInicio: hIni, horaTermino: hFim, horasTrabalhadas: diffH }];
  }

  // Se virou a meia-noite, divide em 2 trechos válidos
  const endOfDay = new Date(start.getFullYear(), start.getMonth(), start.getDate(), 23, 59, 59);
  const startOfNext = new Date(end.getFullYear(), end.getMonth(), end.getDate(), 0, 0, 0);
  const items: Array<{ dataExecucao: string; horaInicio: string; horaTermino: string; horasTrabalhadas: number }> = [];

  if (endOfDay.getTime() > start.getTime()) {
    items.push({
      dataExecucao: toLocalDateStr(start),
      horaInicio: toLocalTimeStr(start),
      horaTermino: '23:59:59',
      horasTrabalhadas: Math.max(0.01, Math.round(((endOfDay.getTime() - start.getTime()) / 3_600_000) * 100) / 100),
    });
  }
  if (end.getTime() > startOfNext.getTime()) {
    items.push({
      dataExecucao: toLocalDateStr(end),
      horaInicio: '00:00:00',
      horaTermino: toLocalTimeStr(end),
      horasTrabalhadas: Math.max(0.01, Math.round(((end.getTime() - startOfNext.getTime()) / 3_600_000) * 100) / 100),
    });
  }
  return items;
}

const now = Date.now();
const isoDaysAgo = (days: number, hours = 0) =>
  new Date(now - days * 86400000 - hours * 3600000).toISOString();
const dateDaysAgo = (days: number) => isoDaysAgo(days).split('T')[0];

export const INITIAL_TICKETS: Ticket[] = [
  {
    id: 'os-demo-0001',
    numeroOS: 'FR.7.94-36/2026-0001',
    categoria: 'EQUIPAMENTO',
    equipamento: {
      nome: 'Torno CNC Romi GL240',
      patrimonio: 'PAT-40821',
    },
    tipoAtendimento: 'INTERNO',
    finalidade: 'CORRETIVA',
    prioridade: 'ALTA',
    status: 'novo',
    etiquetas: ['Equipamento Crítico', 'Parada de Aula'],
    solicitante: {
      nome: 'Docente Demo (Usinagem)',
      nif: '48001',
      email: 'docente.exemplo@sp.senai.br',
    },
    ambiente: {
      localId: 'sala-01-cnc',
      codigo: 'SL-01',
      localNome: 'Laboratório de Usinagem CNC',
      bloco: 'Bloco A - Superior',
      setor: 'Mecânica de Precisão',
    },
    descricao: 'Ar-condicionado sobre o Torno CNC 02 gotejando condensado próximo ao painel elétrico.',
    fotosAvaria: [],
    tecnicosDesignados: [],
    materiais: [],
    workLogs: [],
    totalHHT: 0,
    criadoEm: isoDaysAgo(0, 4),
    atualizadoEm: isoDaysAgo(0, 4),
  },
  {
    id: 'os-demo-0002',
    numeroOS: 'FR.7.94-36/2026-0002',
    categoria: 'PREDIAL',
    tipoAtendimento: 'INTERNO',
    finalidade: 'PREVENTIVA',
    prioridade: 'MEDIA',
    status: 'planejado',
    etiquetas: ['Elétrica', 'Preventiva Programada'],
    necessidadeAvaliada: 'Inspeção termográfica e reaperto preventivo nas bancadas.',
    solicitante: {
      nome: 'Docente Demo (Eletroeletrônica)',
      nif: '39002',
      email: 'docente.eletro@sp.senai.br',
    },
    ambiente: {
      localId: 'lab-eletrica',
      codigo: 'LB-ELET',
      localNome: 'Laboratório de Eletroeletrônica e CLP',
      bloco: 'Bloco B - Térreo',
      setor: 'Eletroeletrônica',
    },
    descricao: 'Reaperto de disjuntores e verificação de aterramento nas bancadas de comando elétrico.',
    fotosAvaria: [],
    planejamento: {
      dataPlanejada: dateDaysAgo(-1),
      tempoEstimadoHoras: 3,
      atribuidoPor: 'Supervisor de Manutenção',
      triadoEm: isoDaysAgo(0, 6),
    },
    tecnicosDesignados: [{ uid: 'aux_01', nome: 'Auxiliar Manutenção A', nif: '90011' }],
    materiais: [],
    workLogs: [],
    totalHHT: 0,
    criadoEm: isoDaysAgo(1, 5),
    atualizadoEm: isoDaysAgo(0, 6),
  },
  {
    id: 'os-demo-0003',
    numeroOS: 'FR.7.94-36/2026-0003',
    categoria: 'UNIDADE_MOVEL',
    tipoAtendimento: 'INTERNO',
    finalidade: 'CORRETIVA',
    prioridade: 'URGENTE',
    status: 'em_execucao',
    etiquetas: ['Risco de Segurança', 'Elétrica'],
    necessidadeAvaliada: 'Substituição imediata da tomada trifásica 380V e luminárias da cabine.',
    solicitante: {
      nome: 'Instrutor Demo (Unidades Móveis)',
      nif: '41003',
      email: 'instrutor.um@sp.senai.br',
    },
    ambiente: {
      localId: 'unidade-movel-01',
      codigo: 'UM-01',
      localNome: 'Unidade Móvel de Soldagem e Mecânica',
      bloco: 'Externo / Itinerante',
      setor: 'Unidades Móveis',
      isUnidadeMovel: true,
    },
    descricao: 'Tomada industrial trifásica 380V com folga e 2 luminárias LED queimadas na área interna.',
    fotosAvaria: [],
    planejamento: {
      dataPlanejada: dateDaysAgo(0),
      tempoEstimadoHoras: 4,
      atribuidoPor: 'Supervisor de Manutenção',
      triadoEm: isoDaysAgo(1, 2),
    },
    tecnicosDesignados: [
      { uid: 'aux_01', nome: 'Auxiliar Manutenção A', nif: '90011' },
      { uid: 'aux_02', nome: 'Auxiliar Manutenção B', nif: '90012' },
    ],
    materiais: [
      { id: 'mat_01', descricao: 'Plugue Industrial 3P+T 32A 380V', quantidade: 1, statusCompra: 'COMPRADO' },
      { id: 'mat_02', descricao: 'Luminária LED Tubular 18W', quantidade: 2, statusCompra: 'DISPONIVEL_ESTOQUE' },
    ],
    workLogs: [
      {
        id: 'wl_demo_1',
        ticketId: 'os-demo-0003',
        auxiliarUid: 'aux_01',
        auxiliarNome: 'Auxiliar Manutenção A',
        dataExecucao: dateDaysAgo(0),
        horaInicio: '08:00',
        horaTermino: '10:30',
        horasTrabalhadas: 2.5,
        observacao: 'Inspeção do quadro e troca da tomada trifásica.',
      },
      {
        id: 'wl_demo_2',
        ticketId: 'os-demo-0003',
        auxiliarUid: 'aux_02',
        auxiliarNome: 'Auxiliar Manutenção B',
        dataExecucao: dateDaysAgo(0),
        horaInicio: '08:30',
        horaTermino: '10:00',
        horasTrabalhadas: 1.5,
        observacao: 'Apoio na desmontagem e fixação das luminárias.',
      },
    ],
    totalHHT: 4.0,
    execucao: {
      dataInicio: isoDaysAgo(0, 3),
      relatoTecnico: 'Tomada substituída e em teste de carga.',
    },
    criadoEm: isoDaysAgo(2, 4),
    atualizadoEm: isoDaysAgo(0, 1),
  },
  {
    id: 'os-demo-0004',
    numeroOS: 'FR.7.94-36/2026-0004',
    categoria: 'PREDIAL',
    tipoAtendimento: 'INTERNO',
    finalidade: 'CORRETIVA',
    prioridade: 'MEDIA',
    status: 'aguardando_aprovacao',
    etiquetas: ['Hidráulica'],
    necessidadeAvaliada: 'Reparo de vazamento na válvula de descarga.',
    solicitante: {
      nome: 'Coordenação Pedagógica Demo',
      nif: '35004',
      email: 'coordenacao.exemplo@sp.senai.br',
    },
    ambiente: {
      localId: 'sala-professores',
      codigo: 'SL-PROF',
      localNome: 'Sala dos Docentes e Coordenação',
      bloco: 'Bloco Administrativo',
      setor: 'Coordenação Pedagógica',
    },
    descricao: 'Vazamento contínuo na torneira da copa dos docentes.',
    fotosAvaria: [],
    tecnicosDesignados: [{ uid: 'aux_03', nome: 'Auxiliar Manutenção C', nif: '90013' }],
    materiais: [{ id: 'mat_03', descricao: 'Reparo MVS para torneira 1/4 volta', quantidade: 1, statusCompra: 'UTILIZADO' }],
    workLogs: [
      {
        id: 'wl_demo_3',
        ticketId: 'os-demo-0004',
        auxiliarUid: 'aux_03',
        auxiliarNome: 'Auxiliar Manutenção C',
        dataExecucao: dateDaysAgo(0),
        horaInicio: '13:00',
        horaTermino: '14:15',
        horasTrabalhadas: 1.25,
        observacao: 'Substituição do reparo e teste de estanqueidade.',
      },
    ],
    totalHHT: 1.25,
    execucao: {
      dataInicio: isoDaysAgo(0, 5),
      dataConclusao: isoDaysAgo(0, 2),
      relatoTecnico: 'Reparo trocado, vazamento eliminado e bancada higienizada.',
      fotosConclusao: [],
    },
    criadoEm: isoDaysAgo(3, 2),
    atualizadoEm: isoDaysAgo(0, 2),
  },
  {
    id: 'os-demo-0005',
    numeroOS: 'FR.7.94-36/2026-0005',
    categoria: 'EQUIPAMENTO',
    equipamento: {
      nome: 'Ar-Condicionado Split 24.000 BTUs',
      patrimonio: 'PAT-31904',
    },
    tipoAtendimento: 'INTERNO',
    finalidade: 'PREVENTIVA',
    prioridade: 'BAIXA',
    status: 'finalizado',
    etiquetas: ['Climatização', 'Preventiva Programada'],
    solicitante: {
      nome: 'Docente Demo (TI)',
      nif: '44005',
      email: 'docente.ti@sp.senai.br',
    },
    ambiente: {
      localId: 'lab-informatica-1',
      codigo: 'LB-INFO-01',
      localNome: 'Laboratório de Informática 01 (CAD/CAM)',
      bloco: 'Bloco B - 1º Andar',
      setor: 'Tecnologia da Informação',
    },
    descricao: 'Higienização preventiva de filtros e drenagem das unidades evaporadoras.',
    fotosAvaria: [],
    tecnicosDesignados: [{ uid: 'aux_01', nome: 'Auxiliar Manutenção A', nif: '90011' }],
    materiais: [],
    workLogs: [
      {
        id: 'wl_demo_4',
        ticketId: 'os-demo-0005',
        auxiliarUid: 'aux_01',
        auxiliarNome: 'Auxiliar Manutenção A',
        dataExecucao: dateDaysAgo(5),
        horaInicio: '08:00',
        horaTermino: '11:00',
        horasTrabalhadas: 3.0,
        observacao: 'Limpeza de serpentina, filtros e verificação do dreno.',
      },
    ],
    totalHHT: 3.0,
    execucao: {
      dataInicio: isoDaysAgo(5, 4),
      dataConclusao: isoDaysAgo(5, 1),
      relatoTecnico: 'Higienização concluída e temperatura estabilizada em 22°C.',
      fotosConclusao: [],
    },
    avaliacao: {
      status: 'APROVADO',
      observacoes: 'Serviço conferido e aprovado.',
      validadoPor: {
        uid: 'sup_01',
        nome: 'Supervisor de Manutenção',
        nif: '11001',
        email: 'manutencao.ourinhos@sp.senai.br',
        validadoEm: isoDaysAgo(4, 6),
      },
    },
    notificacao: {
      emailAberturaEnviado: true,
      emailEnviadoSolicitante: true,
      emailEnviadoDirecao: true,
      enviadoEm: isoDaysAgo(4, 6),
    },
    criadoEm: isoDaysAgo(6, 2),
    atualizadoEm: isoDaysAgo(4, 6),
  },
  {
    id: 'os-demo-0006',
    numeroOS: 'FR.7.94-36/2026-0006',
    categoria: 'COLETA_RESIDUOS',
    tipoAtendimento: 'INTERNO',
    finalidade: 'COLETA',
    prioridade: 'MEDIA',
    status: 'novo',
    etiquetas: [],
    residuosTipos: ['Cobre', 'Fios de cobre'],
    solicitante: {
      nome: 'Instrutor Demo (Oficina)',
      nif: '42006',
      email: 'instrutor.oficina@sp.senai.br',
    },
    ambiente: {
      localId: 'oficina-mecanica',
      codigo: 'OF-MEC',
      localNome: 'Oficina de Ajustagem Mecânica e Solda',
      bloco: 'Bloco A - Térreo',
      setor: 'Metalmecânica',
    },
    descricao: 'Aparas e sobras de fios de cobre separadas em caçamba identificada.',
    fotosAvaria: [],
    tecnicosDesignados: [],
    materiais: [],
    workLogs: [],
    totalHHT: 0,
    criadoEm: isoDaysAgo(0, 2),
    atualizadoEm: isoDaysAgo(0, 2),
  },
  {
    id: 'os-demo-0007',
    numeroOS: 'FR.7.94-36/2026-0007',
    categoria: 'COLETA_RESIDUOS',
    tipoAtendimento: 'INTERNO',
    finalidade: 'COLETA',
    prioridade: 'ALTA',
    status: 'em_execucao',
    etiquetas: [],
    residuosTipos: ['Ponta de eletrodo', 'Disco de corte'],
    solicitante: {
      nome: 'Instrutor Demo (Soldagem)',
      nif: '41007',
      email: 'instrutor.solda@sp.senai.br',
    },
    ambiente: {
      localId: 'unidade-movel-01',
      codigo: 'UM-01',
      localNome: 'Unidade Móvel de Soldagem e Mecânica',
      bloco: 'Externo / Itinerante',
      setor: 'Unidades Móveis',
      isUnidadeMovel: true,
    },
    descricao: '',
    fotosAvaria: [],
    planejamento: {
      dataPlanejada: dateDaysAgo(0),
      tempoEstimadoHoras: 1,
      atribuidoPor: 'Supervisor de Manutenção',
      triadoEm: isoDaysAgo(0, 5),
    },
    tecnicosDesignados: [{ uid: 'aux_02', nome: 'Auxiliar Manutenção B', nif: '90012' }],
    materiais: [],
    workLogs: [
      {
        id: 'wl_demo_coleta_1',
        ticketId: 'os-demo-0007',
        auxiliarUid: 'aux_02',
        auxiliarNome: 'Auxiliar Manutenção B',
        dataExecucao: dateDaysAgo(0),
        horaInicio: '09:00',
        horaTermino: '09:30',
        horasTrabalhadas: 0.5,
        observacao: 'Coleta e segregação no abrigo de resíduos.',
      },
    ],
    totalHHT: 0.5,
    execucao: {
      dataInicio: isoDaysAgo(0, 1),
      emAndamentoDesde: isoDaysAgo(0, 1),
      iniciadoPorUid: 'aux_02',
      iniciadoPorNome: 'Auxiliar Manutenção B',
    },
    criadoEm: isoDaysAgo(1, 2),
    atualizadoEm: isoDaysAgo(0, 1),
  },
  {
    id: 'os-demo-0008',
    numeroOS: 'FR.7.94-36/2026-0008',
    categoria: 'COLETA_RESIDUOS',
    tipoAtendimento: 'INTERNO',
    finalidade: 'COLETA',
    prioridade: 'ALTA',
    status: 'finalizado',
    etiquetas: [],
    residuosTipos: ['Resíduos contaminados e perigosos'],
    solicitante: {
      nome: 'Docente Demo (Usinagem)',
      nif: '48008',
      email: 'docente.cnc@sp.senai.br',
    },
    ambiente: {
      localId: 'sala-01-cnc',
      codigo: 'SL-01',
      localNome: 'Laboratório de Usinagem CNC',
      bloco: 'Bloco A - Superior',
      setor: 'Mecânica de Precisão',
    },
    descricao: 'Estopas e recipientes contaminados com óleo solúvel.',
    fotosAvaria: [],
    tecnicosDesignados: [{ uid: 'aux_03', nome: 'Auxiliar Manutenção C', nif: '90013' }],
    materiais: [],
    workLogs: [
      {
        id: 'wl_demo_coleta_2',
        ticketId: 'os-demo-0008',
        auxiliarUid: 'aux_03',
        auxiliarNome: 'Auxiliar Manutenção C',
        dataExecucao: dateDaysAgo(2),
        horaInicio: '14:00',
        horaTermino: '14:45',
        horasTrabalhadas: 0.75,
        observacao: 'Recolhimento com EPI adequado para tambor homologado.',
      },
    ],
    totalHHT: 0.75,
    execucao: {
      dataInicio: isoDaysAgo(2, 3),
      dataConclusao: isoDaysAgo(2, 2),
      relatoTecnico: 'Material acondicionado e encaminhado para destinação controlada.',
      fotosConclusao: [],
    },
    avaliacao: {
      status: 'APROVADO',
      observacoes: 'Coleta conferida e aprovada.',
      validadoPor: {
        uid: 'sup_01',
        nome: 'Supervisor de Manutenção',
        nif: '11001',
        email: 'manutencao.ourinhos@sp.senai.br',
        validadoEm: isoDaysAgo(2, 1),
      },
    },
    notificacao: {
      emailAberturaEnviado: true,
      emailEnviadoSolicitante: true,
      emailEnviadoDirecao: true,
      enviadoEm: isoDaysAgo(2, 1),
    },
    criadoEm: isoDaysAgo(3, 1),
    atualizadoEm: isoDaysAgo(2, 1),
  },
];

// =============================================================================
// FALLBACK LOCAL (LOCALSTORAGE + BROADCASTCHANNEL)
// =============================================================================

/**
 * Valida se o profissional selecionado possui todas as certificações obrigatórias (NRs)
 * exigidas pelas etiquetas selecionadas e se alguma está vencida.
 */
export function validateExecutorCertifications(
  user: UserProfile,
  selectedTagIdsOrNames: string[],
  urgencyTags: UrgencyTag[],
  certifications: Certification[]
): { ok: boolean; missing: string[]; expired: string[]; requiresArpt: boolean } {
  const normalizedSelectors = new Set(
    (selectedTagIdsOrNames || []).map((s) => String(s || '').trim().toLowerCase()).filter(Boolean)
  );
  if (normalizedSelectors.size === 0) {
    return { ok: true, missing: [], expired: [], requiresArpt: false };
  }

  const matchedTags = (urgencyTags || []).filter(
    (t) =>
      normalizedSelectors.has(t.id.toLowerCase()) ||
      normalizedSelectors.has(t.nome.toLowerCase()) ||
      normalizedSelectors.has(t.slug.toLowerCase())
  );

  let requiresArpt = matchedTags.some((t) => Boolean(t.exigeArpt));
  const requiredIds = new Set<string>();
  matchedTags.forEach((t) => {
    (t.requiredCertificationIds || []).forEach((cid) => {
      if (cid) requiredIds.add(cid);
    });
  });

  const userCerts = user.certifications || [];
  const certById = new Map<string, Certification>(certifications.map((c) => [c.id, c]));
  const today = toLocalDateStr(new Date());
  const missing: string[] = [];
  const expired: string[] = [];

  requiredIds.forEach((certId) => {
    const cert = certById.get(certId);
    const label = cert ? `${cert.codigo} — ${cert.nome}` : certId;
    if (cert?.exigeArpt) {
      requiresArpt = true;
    }

    const match = userCerts.find((uc) => uc.certificationId === certId);
    if (!match) {
      missing.push(label);
      return;
    }

    if (match.exigeArpt) {
      requiresArpt = true;
    }

    if (match.validade) {
      const validadeStr = String(match.validade).slice(0, 10);
      if (validadeStr && validadeStr < today) {
        expired.push(label);
      }
    }
  });

  return {
    ok: missing.length === 0 && expired.length === 0,
    missing,
    expired,
    requiresArpt,
  };
}

const KEYS = {
  tickets: 'sigmanu_v2_tickets',
  rooms: 'sigmanu_v2_rooms',
  tags: 'sigmanu_v2_tags',
  wasteTypes: 'sigmanu_v2_waste_types',
  wasteSettings: 'sigmanu_v4_waste_settings',
  certifications: 'sigmanu_v4_certifications',
  quotes: 'sigmanu_v4_quotes',
  users: 'sigmanu_v2_users',
  roles: 'sigmanu_v2_roles',
  cleanings: 'sigmanu_v2_cleanings',
  notifications: 'sigmanu_v2_notifications',
  settings: 'sigmanu_v2_settings',
  auditLogs: 'sigmanu_v4_audit_logs',
};

const channel =
  typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('sigmanu_v2_realtime') : null;

function readStorage<T>(key: string, fallback: T): T {
  const raw = localStorage.getItem(key);
  if (raw) {
    try {
      return JSON.parse(raw) as T;
    } catch {
      // ignora cache corrompido
    }
  }
  localStorage.setItem(key, JSON.stringify(fallback));
  return fallback;
}

function writeStorage<T>(key: string, data: T, eventType: string) {
  localStorage.setItem(key, JSON.stringify(data));
  channel?.postMessage({ type: eventType, payload: data });
}

function getApiBaseUrl(): string {
  const envUrl = import.meta.env.VITE_API_URL?.trim();
  if (envUrl) return envUrl.replace(/\/$/, '');
  if (typeof window !== 'undefined' && window.location.hostname !== 'localhost') {
    return '';
  }
  return 'http://localhost:3001';
}

function getEffectiveActorRole(actor: UserProfile): string {
  if (actor.role === 'gestao' && actor.supervisorReserva) {
    return 'gestao (supervisor reserva)';
  }
  return actor.role;
}

const VALID_AUDIT_MODULES: ReadonlySet<string> = new Set<AuditModule>([
  'OS',
  'LIMPEZA',
  'RESIDUOS',
  'USUARIOS',
  'AMBIENTES',
  'CADASTROS',
  'SEGURANCA',
  'DOCUMENTOS',
  'SISTEMA',
]);

const VALID_AUDIT_OPERATIONS: ReadonlySet<string> = new Set<AuditOperation>([
  'INSERT',
  'UPDATE',
  'DELETE',
  'ACTION',
]);

const VALID_AUDIT_SEVERITIES: ReadonlySet<string> = new Set<AuditSeverity>([
  'INFO',
  'WARN',
  'CRITICAL',
]);

const MAX_DEMO_AUDIT_LOGS = 200;
let demoAuditMemoryBuffer: AuditLogEntry[] = [];

function normalizeFilterText(value?: string | null): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function normalizeAuditDateBoundary(value: string | undefined, endOfDay: boolean): string | null {
  const clean = normalizeFilterText(value);
  if (!clean) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
    const dt = new Date(`${clean}${endOfDay ? 'T23:59:59.999' : 'T00:00:00.000'}`);
    return Number.isNaN(dt.getTime()) ? clean : dt.toISOString();
  }
  return clean;
}

function readDemoAuditLogs(): AuditLogEntry[] {
  try {
    const raw = localStorage.getItem(KEYS.auditLogs);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        demoAuditMemoryBuffer = parsed as AuditLogEntry[];
        return demoAuditMemoryBuffer;
      }
    }
  } catch {
    // fallback em memória se localStorage estiver indisponível
  }
  return demoAuditMemoryBuffer;
}

function appendDemoAuditLog(entry: Omit<AuditLogEntry, 'id' | 'seqNum' | 'criadoEm'>): void {
  const existing = readDemoAuditLogs();
  const nextSeq = existing.reduce((max, item) => Math.max(max, item.seqNum ?? 0), 0) + 1;
  const prevHash = existing[0]?.eventHash ?? 'GENESIS';
  const record: AuditLogEntry = {
    ...entry,
    id: `demo-audit-${Date.now()}-${nextSeq}`,
    seqNum: nextSeq,
    prevHash,
    eventHash: `demo-${nextSeq.toString(16).padStart(8, '0')}`,
    criadoEm: new Date().toISOString(),
  };
  const next = [record, ...existing].slice(0, MAX_DEMO_AUDIT_LOGS);
  demoAuditMemoryBuffer = next;
  try {
    writeStorage(KEYS.auditLogs, next, 'AUDIT_UPDATED');
  } catch {
    // ignora erro de quota no modo demo
  }
  emitRefresh('audit');
}

function mapAuditLogRow(row: any): AuditLogEntry {
  const rawModulo = String(row?.modulo ?? 'SISTEMA').toUpperCase();
  const rawOperacao = String(row?.operacao ?? 'ACTION').toUpperCase();
  const rawSeveridade = String(row?.severidade ?? 'INFO').toUpperCase();

  return {
    id: String(row?.id ?? ''),
    seqNum: row?.seq_num != null ? Number(row.seq_num) : undefined,
    ticketId: row?.service_order_id || undefined,
    actorId: row?.actor_id || undefined,
    actorNome: String(row?.actor_nome ?? 'Sistema'),
    actorRole: String(row?.actor_role ?? 'sistema'),
    modulo: (VALID_AUDIT_MODULES.has(rawModulo) ? rawModulo : 'SISTEMA') as AuditModule,
    entidade: String(row?.entidade ?? 'system'),
    entidadeId: row?.entidade_id || undefined,
    entidadeLabel: row?.entidade_label || undefined,
    operacao: (VALID_AUDIT_OPERATIONS.has(rawOperacao) ? rawOperacao : 'ACTION') as AuditOperation,
    severidade: (VALID_AUDIT_SEVERITIES.has(rawSeveridade) ? rawSeveridade : 'INFO') as AuditSeverity,
    acao: String(row?.acao ?? ''),
    dadosAnteriores:
      row?.dados_anteriores && typeof row.dados_anteriores === 'object'
        ? (row.dados_anteriores as Record<string, unknown>)
        : row?.dados_anteriores === null
        ? null
        : undefined,
    dadosNovos:
      row?.dados_novos && typeof row.dados_novos === 'object'
        ? (row.dados_novos as Record<string, unknown>)
        : row?.dados_novos === null
        ? null
        : undefined,
    camposAlterados: Array.isArray(row?.campos_alterados)
      ? row.campos_alterados.map(String)
      : undefined,
    detalhes:
      row?.detalhes && typeof row.detalhes === 'object'
        ? (row.detalhes as Record<string, unknown>)
        : undefined,
    origem: row?.origem || undefined,
    prevHash: row?.prev_hash || undefined,
    eventHash: row?.event_hash || undefined,
    criadoEm: String(row?.created_at ?? new Date().toISOString()),
  };
}

function buildAuditStats(entries: AuditLogEntry[]): AuditLogStats {
  const porModulo: Record<string, number> = {};
  const uniqueActors = new Set<string>();
  let criticos = 0;
  let alertas = 0;

  for (const item of entries) {
    porModulo[item.modulo] = (porModulo[item.modulo] ?? 0) + 1;
    if (item.severidade === 'CRITICAL') criticos += 1;
    if (item.severidade === 'WARN') alertas += 1;
    const actorKey = item.actorId || item.actorNome;
    if (actorKey) uniqueActors.add(actorKey);
  }

  return {
    totalPeriodo: entries.length,
    criticos,
    alertas,
    atoresUnicos: uniqueActors.size,
    porModulo,
  };
}

async function insertAuditLog(
  ticketId: string | null,
  actor: UserProfile,
  acao: string,
  detalhes: Record<string, unknown> = {}
) {
  const severidade: AuditSeverity = acao.includes('RECUSA') ? 'WARN' : 'INFO';
  await MaintenanceService.logOperationalEvent({
    acao,
    modulo: 'OS',
    entidade: 'service_orders',
    entidadeId: ticketId || undefined,
    serviceOrderId: ticketId || undefined,
    severidade,
    detalhes: {
      actorNome: actor.nome,
      actorRole: getEffectiveActorRole(actor),
      ...detalhes,
    },
  });
}

function mapQuoteRow(q: any): ServiceOrderQuote {
  return {
    id: q.id,
    serviceOrderId: q.service_order_id,
    fornecedor: q.fornecedor,
    cnpj: q.cnpj || undefined,
    valor: Number(q.valor || 0),
    prazoExecucao: q.prazo_execucao || undefined,
    observacoes: q.observacoes || undefined,
    selecionada: Boolean(q.selecionada),
    createdBy: q.created_by || undefined,
    criadoEm: q.created_at || undefined,
  };
}

function mapProfileRow(p: any): UserProfile {
  const rawCerts = Array.isArray(p.user_certifications) ? p.user_certifications : [];
  const certifications: UserCertification[] = rawCerts.map((uc: any) => ({
    id: uc.id || undefined,
    profileId: uc.profile_id || p.id,
    certificationId: uc.certification_id,
    certificationCodigo: uc.certifications?.codigo || uc.certification_codigo || undefined,
    certificationNome: uc.certifications?.nome || uc.certification_nome || undefined,
    exigeArpt:
      uc.certifications?.exige_arpt !== undefined
        ? Boolean(uc.certifications.exige_arpt)
        : uc.exige_arpt !== undefined
        ? Boolean(uc.exige_arpt)
        : undefined,
    validade: uc.validade || null,
    numeroRegistro: uc.numero_registro || null,
  }));

  return {
    uid: p.id,
    nome: p.nome,
    username: p.username || undefined,
    cargo: p.cargo || undefined,
    email: p.email,
    nif: p.nif,
    role: p.role,
    setor: p.setor || undefined,
    especialidade: p.especialidade || undefined,
    avatarUrl: p.avatar_url || undefined,
    podeAprovarEquipamento: Boolean(p.pode_aprovar_equipamento),
    supervisorReserva: Boolean(p.supervisor_reserva),
    certifications,
    ativo: Boolean(p.ativo),
  };
}

function mapTagRow(t: any): UrgencyTag {
  const links = Array.isArray(t.tag_certifications) ? t.tag_certifications : [];
  const requiredCertificationIds: string[] = links
    .map((l: any) => l.certification_id)
    .filter(Boolean);

  return {
    id: t.id,
    nome: t.nome,
    slug: t.slug,
    corHex: t.cor_hex,
    nivel: Number(t.nivel ?? 1),
    slaHoras: t.sla_horas ?? null,
    exigeArpt: Boolean(t.exige_arpt),
    requiredCertificationIds,
    ativo: t.ativo !== undefined ? Boolean(t.ativo) : true,
  };
}

function mapSupabaseTicket(row: any): Ticket {
  const photos = Array.isArray(row.service_order_photos) ? row.service_order_photos : [];
  const fotosAvaria = photos
    .filter((p: any) => p.etapa === 'ABERTURA')
    .map((p: any) => p.public_url || p.storage_path);
  const fotosConclusao = photos
    .filter((p: any) => p.etapa === 'CONCLUSAO' || p.etapa === 'EXECUCAO')
    .map((p: any) => p.public_url || p.storage_path);

  const workLogs: WorkLog[] = (Array.isArray(row.work_logs) ? row.work_logs : []).map((w: any) => ({
    id: w.id,
    ticketId: w.service_order_id,
    auxiliarUid: w.auxiliar_id || undefined,
    auxiliarNome: w.auxiliar_nome,
    dataExecucao: w.data_execucao,
    horaInicio: String(w.hora_inicio || '').slice(0, 5),
    horaTermino: String(w.hora_termino || '').slice(0, 5),
    horasTrabalhadas: Number(w.horas_trabalhadas || 0),
    observacao: w.observacao || undefined,
    criadoEm: w.created_at,
  }));

  const materiais: MaterialItem[] = (
    Array.isArray(row.service_order_materials) ? row.service_order_materials : []
  ).map((m: any) => ({
    id: m.id,
    descricao: m.descricao,
    quantidade: Number(m.quantidade || 1),
    statusCompra: m.status_compra,
    observacao: m.observacao || undefined,
  }));

  const assignees = Array.isArray(row.service_order_assignees) ? row.service_order_assignees : [];
  const tecnicosDesignados = assignees.map((a: any) => ({
    uid: a.profile_id,
    nome: a.profiles?.nome || 'Auxiliar',
    nif: a.profiles?.nif || '',
    papel: (a.papel || 'EXECUTOR') as AssigneeRole,
    avatarUrl: a.profiles?.avatar_url || undefined,
  }));

  const quotes: ServiceOrderQuote[] = (
    Array.isArray(row.service_order_quotes) ? row.service_order_quotes : []
  ).map(mapQuoteRow);

  const hasAuth =
    Boolean(row.autorizacao_status) ||
    row.categoria === 'EQUIPAMENTO' ||
    Boolean(row.terceiro_empresa) ||
    quotes.length > 0;

  const hasUm =
    Boolean(row.mobile_local) ||
    Boolean(row.mobile_data_chegada) ||
    Boolean(row.mobile_data_instalacao) ||
    Boolean(row.mobile_data_desinstalacao) ||
    Boolean(row.mobile_data_saida);

  const hasTransp =
    Boolean(row.transporte_tipo_carga) ||
    Boolean(row.transporte_descricao) ||
    Boolean(row.transporte_patrimonio) ||
    Boolean(row.transporte_origem) ||
    Boolean(row.transporte_destino) ||
    Boolean(row.transporte_data_hora);

  return {
    id: row.id,
    numeroOS: row.numero_os,
    categoria: row.categoria,
    equipamento:
      row.equipamento_nome || row.equipamento_patrimonio || row.equipamento_serie
        ? {
            nome: row.equipamento_nome || undefined,
            patrimonio: row.equipamento_patrimonio || undefined,
            serie: row.equipamento_serie || undefined,
          }
        : undefined,
    tipoAtendimento: row.tipo_atendimento,
    finalidade: row.finalidade,
    prioridade: row.prioridade,
    status: row.status === 'triagem' ? 'novo' : row.status,
    etiquetas: Array.isArray(row.etiquetas) ? row.etiquetas : [],
    residuosTipos: Array.isArray(row.residuos_tipos) ? row.residuos_tipos : [],
    necessidadeAvaliada: row.necessidade_avaliada || undefined,
    solicitante: {
      nome: row.solicitante_nome,
      nif: row.solicitante_nif,
      email: row.solicitante_email,
    },
    ambiente: {
      localId: row.environment_id || row.environment_codigo,
      codigo: row.environment_codigo,
      localNome: row.environment_nome,
      bloco: row.environment_bloco,
      setor: row.environment_setor,
    },
    descricao: row.descricao || '',
    fotosAvaria,
    planejamento: {
      dataPlanejada: row.data_planejada || undefined,
      planejadoHoraInicio: row.planejado_hora_inicio
        ? String(row.planejado_hora_inicio).slice(0, 5)
        : undefined,
      planejadoHoraFim: row.planejado_hora_fim
        ? String(row.planejado_hora_fim).slice(0, 5)
        : undefined,
      tempoEstimadoHoras: row.tempo_estimado_horas ? Number(row.tempo_estimado_horas) : undefined,
      triadoEm: row.triado_em || undefined,
    },
    tecnicosDesignados,
    autorizacao: hasAuth
      ? {
          status: (row.autorizacao_status ||
            (row.categoria === 'EQUIPAMENTO' ? 'PENDENTE' : 'NAO_APLICAVEL')) as EquipmentAuthStatus,
          autorizadoPor: row.autorizado_por || undefined,
          autorizadoPorNome: row.autorizado_por_nome || undefined,
          autorizadoEm: row.autorizado_em || undefined,
          observacoes: row.autorizacao_observacoes || undefined,
          terceiroEmpresa: row.terceiro_empresa || undefined,
          terceiroSapProcesso: row.terceiro_sap_processo || undefined,
          terceiroValorFinal:
            row.terceiro_valor_final !== null && row.terceiro_valor_final !== undefined
              ? Number(row.terceiro_valor_final)
              : undefined,
          terceiroPeriodoInicio: row.terceiro_periodo_inicio || undefined,
          terceiroPeriodoFim: row.terceiro_periodo_fim || undefined,
          quotes,
        }
      : undefined,
    unidadeMovel: hasUm
      ? {
          local: row.mobile_local || undefined,
          dataChegada: row.mobile_data_chegada || undefined,
          dataInstalacao: row.mobile_data_instalacao || undefined,
          dataDesinstalacao: row.mobile_data_desinstalacao || undefined,
          dataSaida: row.mobile_data_saida || undefined,
        }
      : undefined,
    transporte: hasTransp
      ? {
          tipoCarga: row.transporte_tipo_carga || undefined,
          descricao: row.transporte_descricao || undefined,
          patrimonio: row.transporte_patrimonio || undefined,
          origem: row.transporte_origem || undefined,
          destino: row.transporte_destino || undefined,
          dataHora: row.transporte_data_hora || undefined,
        }
      : undefined,
    exigeArpt: Boolean(row.exige_arpt),
    arptDados: (row.arpt_dados as ArptData) || null,
    materiais,
    workLogs,
    totalHHT: sumHHT(workLogs),
    execucao:
      row.relato_tecnico ||
      row.concluido_em ||
      row.execucao_iniciada_em ||
      fotosConclusao.length > 0
        ? {
            dataInicio: row.execucao_iniciada_em || undefined,
            dataConclusao: row.concluido_em || undefined,
            relatoTecnico: row.relato_tecnico || undefined,
            fotosConclusao,
            emAndamentoDesde: row.execucao_iniciada_em || undefined,
            iniciadoPorUid: row.execucao_iniciada_por || undefined,
            iniciadoPorNome: row.execucao_iniciada_por_nome || undefined,
          }
        : undefined,
    avaliacao: row.avaliacao_status
      ? {
          status: row.avaliacao_status,
          observacoes: row.avaliacao_observacoes || undefined,
          validadoPor: {
            uid: row.aprovado_por || '',
            nome: row.aprovado_por_nome || 'Supervisor',
            nif: row.aprovado_por_nif || '',
            email: '',
            validadoEm: row.aprovado_em || row.updated_at,
          },
        }
      : undefined,
    notificacao: {
      emailAberturaEnviado: Boolean(row.email_abertura_enviado),
      emailEnviadoSolicitante: Boolean(row.email_aprovacao_enviado),
      emailEnviadoDirecao: Boolean(row.email_aprovacao_enviado),
      enviadoEm: row.notificado_em || undefined,
    },
    criadoEm: row.created_at,
    atualizadoEm: row.updated_at,
  };
}

async function compressImageFile(
  file: File,
  maxSize = 320,
  quality = 0.82
): Promise<{ blob: Blob; dataUrl: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Não foi possível ler o arquivo de imagem.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Formato de imagem inválido.'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxSize || height > maxSize) {
          if (width >= height) {
            height = Math.round((height * maxSize) / width);
            width = maxSize;
          } else {
            width = Math.round((width * maxSize) / height);
            height = maxSize;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, width);
        canvas.height = Math.max(1, height);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas não disponível para comprimir imagem.'));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        canvas.toBlob(
          (blob) => {
            if (!blob) {
              reject(new Error('Falha ao converter imagem comprimida.'));
              return;
            }
            resolve({ blob, dataUrl });
          },
          'image/jpeg',
          quality
        );
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

async function uploadPhotoToSupabase(
  dataUrl: string,
  ticketId: string,
  etapa: 'ABERTURA' | 'EXECUCAO' | 'CONCLUSAO',
  index: number
): Promise<{ storagePath: string; publicUrl: string }> {
  if (!supabase) {
    return { storagePath: dataUrl, publicUrl: dataUrl };
  }
  const response = await fetch(dataUrl);
  const blob = await response.blob();
  const path = `${ticketId}/${etapa.toLowerCase()}-${Date.now()}-${index}.jpg`;
  const { error } = await supabase.storage
    .from('os-photos')
    .upload(path, blob, { contentType: 'image/jpeg', upsert: false });

  if (error) {
    throw error;
  }

  const { data } = supabase.storage.from('os-photos').getPublicUrl(path);
  return { storagePath: path, publicUrl: data.publicUrl };
}

export const MaintenanceService = {
  isUsingSupabase: isSupabaseConfigured,
  calculateHours: calcHours,
  sumHHT,

  // ===========================================================================
  // SUBSCRIPTIONS EM TEMPO REAL
  // ===========================================================================

  subscribeTickets(callback: (tickets: Ticket[]) => void): () => void {
    if (isSupabaseConfigured && supabase) {
      const fetchAll = async () => {
        const { data, error } = await supabase!
          .from('service_orders')
          .select(
            `*,
             service_order_photos(*),
             service_order_materials(*),
             service_order_quotes(*),
             work_logs(*),
             service_order_assignees(profile_id, papel, profiles!service_order_assignees_profile_id_fkey(nome, nif, avatar_url))`
          )
          .order('created_at', { ascending: false });
        if (!error && data) {
          callback(data.map(mapSupabaseTicket));
        }
      };

      fetchAll();
      let debounceTimer: number | null = null;
      const scheduleFetch = () => {
        if (debounceTimer !== null) window.clearTimeout(debounceTimer);
        debounceTimer = window.setTimeout(() => {
          debounceTimer = null;
          fetchAll();
        }, 300);
      };
      const rt = supabase
        .channel('sigmanu_tickets_rt')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'service_orders' }, scheduleFetch)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'service_order_assignees' }, scheduleFetch)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'service_order_photos' }, scheduleFetch)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'service_order_quotes' }, scheduleFetch)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'work_logs' }, scheduleFetch)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'service_order_materials' }, scheduleFetch)
        .subscribe();

      const onLocalRefresh = () => scheduleFetch();
      window.addEventListener('sigmanu:refresh:tickets', onLocalRefresh);

      return () => {
        if (debounceTimer !== null) window.clearTimeout(debounceTimer);
        supabase!.removeChannel(rt);
        window.removeEventListener('sigmanu:refresh:tickets', onLocalRefresh);
      };
    }

    callback(readStorage<Ticket[]>(KEYS.tickets, INITIAL_TICKETS));
    const onMessage = (event: MessageEvent) => {
      if (event.data?.type === 'TICKETS_UPDATED') {
        callback(event.data.payload);
      }
    };
    // BroadcastChannel não notifica a própria aba; este listener garante refresh em 0ms no modo local
    const onLocalRefresh = () => {
      callback(readStorage<Ticket[]>(KEYS.tickets, INITIAL_TICKETS));
    };
    channel?.addEventListener('message', onMessage);
    window.addEventListener('sigmanu:refresh:tickets', onLocalRefresh);
    return () => {
      channel?.removeEventListener('message', onMessage);
      window.removeEventListener('sigmanu:refresh:tickets', onLocalRefresh);
    };
  },

  subscribeRooms(callback: (rooms: RoomEnvironment[]) => void): () => void {
    if (isSupabaseConfigured && supabase) {
      const fetchRooms = async () => {
        const { data, error } = await supabase!
          .from('environments')
          .select('*')
          .eq('ativo', true)
          .order('codigo', { ascending: true });
        if (!error && data) {
          callback(
            data.map((r: any) => ({
              id: r.id,
              codigo: r.codigo,
              slug: r.slug,
              nome: r.nome,
              bloco: r.bloco,
              setor: r.setor,
              tipo: r.tipo,
              isUnidadeMovel: Boolean(r.is_unidade_movel),
              placaOuId: r.placa_ou_id || undefined,
              localizacaoSap: r.localizacao_sap || undefined,
              observacao: r.observacao || undefined,
              ativo: Boolean(r.ativo),
              criadoEm: r.created_at,
            }))
          );
        }
      };
      fetchRooms();
      const rt = supabase
        .channel('sigmanu_rooms_rt')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'environments' }, fetchRooms)
        .subscribe();
      return () => {
        supabase!.removeChannel(rt);
      };
    }

    callback(readStorage<RoomEnvironment[]>(KEYS.rooms, INITIAL_ROOMS));
    const onMessage = (event: MessageEvent) => {
      if (event.data?.type === 'ROOMS_UPDATED') {
        callback(event.data.payload);
      }
    };
    channel?.addEventListener('message', onMessage);
    return () => channel?.removeEventListener('message', onMessage);
  },

  subscribeNotifications(callback: (items: InAppNotification[]) => void): () => void {
    if (isSupabaseConfigured && supabase) {
      const fetchNotifs = async () => {
        const { data, error } = await supabase!
          .from('in_app_notifications')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(30);
        if (!error && data) {
          callback(
            data.map((n: any) => ({
              id: n.id,
              ticketId: n.service_order_id || undefined,
              targetRole: n.target_role,
              titulo: n.titulo,
              mensagem: n.mensagem,
              tipo: n.tipo,
              lida: Boolean(n.lida),
              criadoEm: n.created_at,
            }))
          );
        }
      };
      fetchNotifs();
      const rt = supabase
        .channel('sigmanu_notif_rt')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'in_app_notifications' }, fetchNotifs)
        .subscribe();
      const onLocalRefresh = () => fetchNotifs();
      window.addEventListener('sigmanu:refresh:notifications', onLocalRefresh);
      return () => {
        supabase!.removeChannel(rt);
        window.removeEventListener('sigmanu:refresh:notifications', onLocalRefresh);
      };
    }

    callback(readStorage<InAppNotification[]>(KEYS.notifications, []));
    const onMessage = (event: MessageEvent) => {
      if (event.data?.type === 'NOTIFICATIONS_UPDATED') {
        callback(event.data.payload);
      }
    };
    const onLocalRefresh = () => {
      callback(readStorage<InAppNotification[]>(KEYS.notifications, []));
    };
    channel?.addEventListener('message', onMessage);
    window.addEventListener('sigmanu:refresh:notifications', onLocalRefresh);
    return () => {
      channel?.removeEventListener('message', onMessage);
      window.removeEventListener('sigmanu:refresh:notifications', onLocalRefresh);
    };
  },

  async getTeamProfiles(): Promise<UserProfile[]> {
    return this.listTeamProfiles(true);
  },

  async listTeamProfiles(onlyActive = true): Promise<UserProfile[]> {
    if (isSupabaseConfigured && supabase) {
      let query = supabase
        .from('profiles')
        .select('*, user_certifications(*, certifications(codigo, nome, exige_arpt))')
        .order('nome', { ascending: true });
      if (onlyActive) {
        query = query.eq('ativo', true);
      }
      const { data, error } = await query;
      if (!error && data) {
        return data.map(mapProfileRow);
      }
      // Fallback caso migration 011 ainda não tenha sido aplicada
      let simpleQuery = supabase.from('profiles').select('*').order('nome', { ascending: true });
      if (onlyActive) {
        simpleQuery = simpleQuery.eq('ativo', true);
      }
      const { data: simpleData } = await simpleQuery;
      if (simpleData) {
        return simpleData.map(mapProfileRow);
      }
    }
    const localUsers = readStorage<UserProfile[]>(KEYS.users, DEFAULT_TEAM_PROFILES);
    return onlyActive ? localUsers.filter((u) => u.ativo !== false) : localUsers;
  },

  async getUrgencyTags(): Promise<UrgencyTag[]> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('urgency_tags')
        .select('*, tag_certifications(certification_id)')
        .eq('ativo', true)
        .order('nivel', { ascending: false });
      if (!error && data && data.length > 0) {
        return data.map(mapTagRow);
      }
      const { data: fallbackData } = await supabase
        .from('urgency_tags')
        .select('*')
        .eq('ativo', true)
        .order('nivel', { ascending: false });
      if (fallbackData && fallbackData.length > 0) {
        return fallbackData.map(mapTagRow);
      }
    }
    return readStorage<UrgencyTag[]>(KEYS.tags, DEFAULT_URGENCY_TAGS.map((t) => ({ ...t, ativo: true })));
  },

  // ===========================================================================
  // ABERTURA PÚBLICA VIA QR CODE
  // ===========================================================================

  async createPublicTicket(input: {
    categoria: OsCategory;
    equipamento?: { nome?: string; patrimonio?: string; serie?: string };
    tipoAtendimento: TipoAtendimento;
    finalidade: FinalidadeServico;
    prioridade: Prioridade;
    solicitante: { nome: string; nif: string; email: string };
    room: RoomEnvironment;
    descricao: string;
    fotosDataUrls: string[];
    residuosTipos?: string[];
    unidadeMovel?: Ticket['unidadeMovel'];
    transporte?: Ticket['transporte'];
    extra?: {
      unidadeMovel?: Ticket['unidadeMovel'];
      transporte?: Ticket['transporte'];
    };
  }): Promise<Ticket> {
    const agora = new Date().toISOString();
    const isColeta = input.categoria === 'COLETA_RESIDUOS';
    const isEquipamento = input.categoria === 'EQUIPAMENTO';
    const isTransporte = input.categoria === 'TRANSPORTE';
    const residuosTipos = isColeta ? (input.residuosTipos || []).map((r) => r.trim()).filter(Boolean) : [];
    const finalidadeEfetiva: FinalidadeServico = isColeta
      ? 'COLETA'
      : isTransporte
      ? 'TRANSPORTE'
      : input.finalidade;
    const descricaoEfetiva = isColeta ? (input.descricao || '').trim() : input.descricao;

    const unidadeMovel = input.unidadeMovel || input.extra?.unidadeMovel;
    const transporte = input.transporte || input.extra?.transporte;
    const initialStatus: TicketStatus = isEquipamento ? 'aguardando_autorizacao' : 'novo';
    const initialAuth = isEquipamento
      ? { status: 'PENDENTE' as EquipmentAuthStatus, quotes: [] }
      : undefined;

    const extraPayload: Record<string, unknown> = {};
    if (unidadeMovel) {
      if (unidadeMovel.local !== undefined) extraPayload.mobile_local = unidadeMovel.local || null;
      if (unidadeMovel.dataChegada !== undefined) extraPayload.mobile_data_chegada = unidadeMovel.dataChegada || null;
      if (unidadeMovel.dataInstalacao !== undefined) extraPayload.mobile_data_instalacao = unidadeMovel.dataInstalacao || null;
      if (unidadeMovel.dataDesinstalacao !== undefined) extraPayload.mobile_data_desinstalacao = unidadeMovel.dataDesinstalacao || null;
      if (unidadeMovel.dataSaida !== undefined) extraPayload.mobile_data_saida = unidadeMovel.dataSaida || null;
    }
    if (transporte) {
      if (transporte.tipoCarga !== undefined) extraPayload.transporte_tipo_carga = transporte.tipoCarga || null;
      if (transporte.descricao !== undefined) extraPayload.transporte_descricao = transporte.descricao || null;
      if (transporte.patrimonio !== undefined) extraPayload.transporte_patrimonio = transporte.patrimonio || null;
      if (transporte.origem !== undefined) extraPayload.transporte_origem = transporte.origem || null;
      if (transporte.destino !== undefined) extraPayload.transporte_destino = transporte.destino || null;
      if (transporte.dataHora !== undefined) extraPayload.transporte_data_hora = transporte.dataHora || null;
    }

    const pushTitle = isColeta
      ? 'Nova Coleta de Resíduos'
      : isEquipamento
      ? 'Equipamento — Autorização Pendente'
      : isTransporte
      ? 'Nova Solicitação de Transporte'
      : 'Nova O.S.';

    if (isSupabaseConfigured && supabase) {
      // Usa RPC SECURITY DEFINER para permitir abertura anônima via QR Code
      // sem liberar SELECT público na tabela service_orders (LGPD/PSI v.05)
      const { data: created, error } = await supabase.rpc('create_public_service_order', {
        p_environment_id: input.room.id,
        p_environment_codigo: input.room.codigo,
        p_environment_nome: input.room.nome,
        p_environment_bloco: input.room.bloco,
        p_environment_setor: input.room.setor,
        p_categoria: input.categoria,
        p_equipamento_nome: input.equipamento?.nome || null,
        p_equipamento_patrimonio: input.equipamento?.patrimonio || null,
        p_equipamento_serie: input.equipamento?.serie || null,
        p_tipo_atendimento: input.tipoAtendimento,
        p_finalidade: finalidadeEfetiva,
        p_prioridade: input.prioridade,
        p_solicitante_nome: input.solicitante.nome,
        p_solicitante_nif: input.solicitante.nif,
        p_solicitante_email: input.solicitante.email,
        p_descricao: descricaoEfetiva,
        p_fotos_count: input.fotosDataUrls.length,
        p_residuos_tipos: residuosTipos,
        p_extra: Object.keys(extraPayload).length > 0 ? extraPayload : null,
      });

      if (error || !created?.id) {
        throw new Error(error?.message || 'Erro ao registrar OS no Supabase.');
      }

      // Upload múltiplo das fotos de abertura no Storage (sem .select() no insert anônimo)
      const uploadedUrls: string[] = [];
      for (let i = 0; i < input.fotosDataUrls.length; i++) {
        const { storagePath, publicUrl } = await uploadPhotoToSupabase(
          input.fotosDataUrls[i],
          created.id,
          'ABERTURA',
          i
        );
        const { error: photoErr } = await supabase.from('service_order_photos').insert({
          service_order_id: created.id,
          etapa: 'ABERTURA',
          storage_path: storagePath,
          public_url: publicUrl,
          mime_type: 'image/jpeg',
          created_by_name: input.solicitante.nome,
        });
        if (photoErr) {
          throw new Error(`OS ${created.numero_os} aberta, mas falha ao vincular foto: ${photoErr.message}`);
        }
        uploadedUrls.push(publicUrl);
      }

      const mapped: Ticket = {
        id: created.id,
        numeroOS: created.numero_os,
        categoria: input.categoria,
        equipamento: input.equipamento,
        tipoAtendimento: input.tipoAtendimento,
        finalidade: finalidadeEfetiva,
        prioridade: input.prioridade,
        status: (created.status as TicketStatus) || initialStatus,
        etiquetas: [],
        residuosTipos,
        solicitante: input.solicitante,
        ambiente: {
          localId: input.room.id,
          codigo: input.room.codigo,
          localNome: input.room.nome,
          bloco: input.room.bloco,
          setor: input.room.setor,
          isUnidadeMovel: input.room.isUnidadeMovel,
        },
        descricao: descricaoEfetiva,
        fotosAvaria: uploadedUrls.length > 0 ? uploadedUrls : input.fotosDataUrls,
        tecnicosDesignados: [],
        autorizacao: initialAuth,
        unidadeMovel,
        transporte,
        materiais: [],
        workLogs: [],
        totalHHT: 0,
        criadoEm: created.created_at || agora,
        atualizadoEm: created.updated_at || agora,
      };

      this.dispatchWebPush({
        targetRoles: ['gestao', 'supervisor', 'admin'],
        title: `${pushTitle} ${mapped.numeroOS}`,
        body: isColeta
          ? `${mapped.ambiente.localNome} — ${residuosTipos.join(', ')}.`
          : isEquipamento
          ? `${mapped.ambiente.localNome} — ${mapped.equipamento?.nome || 'Equipamento'} aguarda autorização da Gestão.`
          : isTransporte
          ? `${transporte?.origem || mapped.ambiente.localNome} → ${transporte?.destino || 'Destino'}`
          : `${mapped.ambiente.localNome} (${mapped.categoria.replace('_', ' ')}) aberta via QR Code.`,
        ticketId: mapped.id,
      });
      this.dispatchOsEmail('ABERTURA', mapped.id);
      return mapped;
    }

    // Fallback local
    const tickets = readStorage<Ticket[]>(KEYS.tickets, INITIAL_TICKETS);
    const nextNum = tickets.length + 1;
    const year = new Date().getFullYear();
    const novo: Ticket = {
      id: `os-${year}-${String(nextNum).padStart(4, '0')}-${Date.now().toString().slice(-3)}`,
      numeroOS: `FR.7.94-36/${year}-${String(nextNum).padStart(4, '0')}`,
      categoria: input.categoria,
      equipamento: input.equipamento,
      tipoAtendimento: input.tipoAtendimento,
      finalidade: finalidadeEfetiva,
      prioridade: input.prioridade,
      status: initialStatus,
      etiquetas: [],
      residuosTipos,
      solicitante: input.solicitante,
      ambiente: {
        localId: input.room.id,
        codigo: input.room.codigo,
        localNome: input.room.nome,
        bloco: input.room.bloco,
        setor: input.room.setor,
        isUnidadeMovel: input.room.isUnidadeMovel,
      },
      descricao: descricaoEfetiva,
      fotosAvaria: input.fotosDataUrls,
      tecnicosDesignados: [],
      autorizacao: initialAuth,
      unidadeMovel,
      transporte,
      materiais: [],
      workLogs: [],
      totalHHT: 0,
      criadoEm: agora,
      atualizadoEm: agora,
    };

    tickets.unshift(novo);
    writeStorage(KEYS.tickets, tickets, 'TICKETS_UPDATED');
    emitRefresh('tickets');

    const notifTitle = `${pushTitle} ${novo.numeroOS}`;
    const notifBodySup = isColeta
      ? `${novo.ambiente.localNome} — ${residuosTipos.join(', ')}.`
      : isEquipamento
      ? `${novo.ambiente.localNome} — ${novo.equipamento?.nome || 'Equipamento'} aguarda autorização da Gestão.`
      : isTransporte
      ? `${transporte?.origem || novo.ambiente.localNome} → ${transporte?.destino || 'Destino'}`
      : `${novo.ambiente.localNome} (${novo.categoria}) — aberta via QR Code.`;
    const notifBodyGestao = isEquipamento
      ? `${novo.ambiente.localNome} — ${novo.equipamento?.nome || 'Equipamento'} (aprovar execução interna ou cotar terceiro).`
      : `${notifBodySup} (aguardando triagem)`;

    this.pushLocalNotification({
      ticketId: novo.id,
      targetRole: 'supervisor',
      titulo: notifTitle,
      mensagem: notifBodySup,
      tipo: 'ABERTURA',
    });
    this.pushLocalNotification({
      ticketId: novo.id,
      targetRole: 'gestao',
      titulo: notifTitle,
      mensagem: notifBodyGestao,
      tipo: 'ABERTURA',
    });

    this.notifyBackendOpened(novo);
    return novo;
  },

  // ===========================================================================
  // TRIAGEM, ETIQUETAS E DESIGNAÇÃO (SUPERVISOR / RESERVA)
  // ===========================================================================

  async triageAndAssignTicket(
    ticketId: string,
    payload: {
      necessidadeAvaliada: string;
      prioridade: Prioridade;
      tipoAtendimento: TipoAtendimento;
      etiquetas: string[];
      dataPlanejada?: string;
      planejadoHoraInicio?: string;
      planejadoHoraFim?: string;
      exigeArpt?: boolean;
      tecnicos: Array<{
        uid: string;
        nome: string;
        nif?: string;
        papel?: AssigneeRole;
        avatarUrl?: string;
      }>;
    },
    supervisor: UserProfile
  ) {
    const agora = new Date().toISOString();
    const effectiveActorRole = getEffectiveActorRole(supervisor);

    if (isSupabaseConfigured && supabase) {
      const updatePayload: Record<string, unknown> = {
        necessidade_avaliada: payload.necessidadeAvaliada,
        prioridade: payload.prioridade,
        tipo_atendimento: payload.tipoAtendimento,
        etiquetas: payload.etiquetas,
        data_planejada: payload.dataPlanejada || null,
        planejado_hora_inicio: payload.planejadoHoraInicio || null,
        planejado_hora_fim: payload.planejadoHoraFim || null,
        status: payload.tecnicos.length > 0 ? 'planejado' : 'novo',
        triado_por: supervisor.uid,
        triado_em: agora,
      };
      if (payload.exigeArpt !== undefined) {
        updatePayload.exige_arpt = Boolean(payload.exigeArpt);
      }

      const { error: updErr } = await supabase
        .from('service_orders')
        .update(updatePayload)
        .eq('id', ticketId);
      if (updErr) throw new Error(updErr.message);

      const { error: delErr } = await supabase
        .from('service_order_assignees')
        .delete()
        .eq('service_order_id', ticketId);
      if (delErr) throw new Error(delErr.message);
      if (payload.tecnicos.length > 0) {
        const { error: insErr } = await supabase.from('service_order_assignees').insert(
          payload.tecnicos.map((t) => ({
            service_order_id: ticketId,
            profile_id: t.uid,
            papel: t.papel || 'EXECUTOR',
            assigned_by: supervisor.uid,
          }))
        );
        if (insErr) throw new Error(insErr.message);
      }

      await insertAuditLog(ticketId, supervisor, 'TRIAGEM_DESIGNACAO', {
        actorRole: effectiveActorRole,
        prioridade: payload.prioridade,
        dataPlanejada: payload.dataPlanejada || null,
        planejadoHoraInicio: payload.planejadoHoraInicio || null,
        planejadoHoraFim: payload.planejadoHoraFim || null,
        tecnicos: payload.tecnicos.map((t) => ({ uid: t.uid, nome: t.nome, papel: t.papel || 'EXECUTOR' })),
        etiquetas: payload.etiquetas,
        exigeArpt: payload.exigeArpt,
      });

      await supabase.from('in_app_notifications').insert({
        service_order_id: ticketId,
        target_role: 'auxiliar',
        titulo: 'Nova OS designada',
        mensagem: `Prioridade ${payload.prioridade} — ${payload.etiquetas.join(', ') || 'Sem etiquetas'}`,
        tipo: 'DESIGNACAO',
      });
      emitRefresh('tickets');
      emitRefresh('notifications');
      if (payload.tecnicos.length > 0) {
        this.dispatchWebPush({
          targetProfileIds: payload.tecnicos.map((t) => t.uid),
          excludeProfileId: supervisor.uid,
          title: 'Nova O.S. designada para você',
          body: `Prioridade ${payload.prioridade} — ${payload.etiquetas.join(', ') || 'Toque para iniciar o serviço.'}`,
          ticketId,
        });
      }
      return;
    }

    const tickets = readStorage<Ticket[]>(KEYS.tickets, INITIAL_TICKETS);
    const idx = tickets.findIndex((t) => t.id === ticketId);
    if (idx === -1) return;

    tickets[idx].necessidadeAvaliada = payload.necessidadeAvaliada;
    tickets[idx].prioridade = payload.prioridade;
    tickets[idx].tipoAtendimento = payload.tipoAtendimento;
    tickets[idx].etiquetas = payload.etiquetas;
    if (payload.exigeArpt !== undefined) {
      tickets[idx].exigeArpt = Boolean(payload.exigeArpt);
    }
    tickets[idx].tecnicosDesignados = payload.tecnicos.map((t) => ({
      uid: t.uid,
      nome: t.nome,
      nif: t.nif,
      papel: t.papel || 'EXECUTOR',
      avatarUrl: t.avatarUrl,
    }));
    tickets[idx].planejamento = {
      ...tickets[idx].planejamento,
      dataPlanejada: payload.dataPlanejada,
      planejadoHoraInicio: payload.planejadoHoraInicio,
      planejadoHoraFim: payload.planejadoHoraFim,
      atribuidoPor: `${supervisor.nome}${effectiveActorRole === 'gestao (supervisor reserva)' ? ' (Supervisor Reserva)' : ''}`,
      triadoEm: agora,
    };
    if (
      (tickets[idx].status === 'novo' || tickets[idx].status === 'aguardando_autorizacao') &&
      payload.tecnicos.length > 0
    ) {
      tickets[idx].status = 'planejado';
    }
    tickets[idx].atualizadoEm = agora;
    writeStorage(KEYS.tickets, tickets, 'TICKETS_UPDATED');
    emitRefresh('tickets');

    if (payload.tecnicos.length > 0) {
      this.pushLocalNotification({
        ticketId,
        targetRole: 'auxiliar',
        titulo: `Demanda Designada (${tickets[idx].numeroOS})`,
        mensagem: `Atribuída para ${payload.tecnicos.map((t) => t.nome).join(', ')}.`,
        tipo: 'DESIGNACAO',
      });
    }
  },

  async updateTicketStatus(ticketId: string, status: TicketStatus) {
    const agora = new Date().toISOString();

    if (isSupabaseConfigured && supabase) {
      await supabase.from('service_orders').update({ status, updated_at: agora }).eq('id', ticketId);
      return;
    }

    const tickets = readStorage<Ticket[]>(KEYS.tickets, INITIAL_TICKETS);
    const idx = tickets.findIndex((t) => t.id === ticketId);
    if (idx === -1) return;
    tickets[idx].status = status;
    tickets[idx].atualizadoEm = agora;
    if (status === 'em_execucao' && !tickets[idx].execucao?.dataInicio) {
      tickets[idx].execucao = {
        ...tickets[idx].execucao,
        dataInicio: agora,
      };
    }
    writeStorage(KEYS.tickets, tickets, 'TICKETS_UPDATED');
  },

  // ===========================================================================
  // APONTAMENTO MANUAL DE HHT (DATA, HORA INÍCIO, HORA TÉRMINO)
  // ===========================================================================

  async addWorkLog(
    ticketId: string,
    input: {
      auxiliarUid?: string;
      auxiliarNome: string;
      dataExecucao: string;
      horaInicio: string;
      horaTermino: string;
      observacao?: string;
    }
  ): Promise<WorkLog> {
    const horas = calcHours(input.horaInicio, input.horaTermino);
    if (horas <= 0) {
      throw new Error('A hora de término deve ser maior que a hora de início.');
    }

    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('work_logs')
        .insert({
          service_order_id: ticketId,
          auxiliar_id: input.auxiliarUid || null,
          auxiliar_nome: input.auxiliarNome,
          data_execucao: input.dataExecucao,
          hora_inicio: input.horaInicio,
          hora_termino: input.horaTermino,
          observacao: input.observacao || null,
        })
        .select('*')
        .single();
      if (error || !data) throw new Error(error?.message || 'Erro ao salvar apontamento de HHT.');
      return {
        id: data.id,
        ticketId: data.service_order_id,
        auxiliarUid: data.auxiliar_id || undefined,
        auxiliarNome: data.auxiliar_nome,
        dataExecucao: data.data_execucao,
        horaInicio: String(data.hora_inicio).slice(0, 5),
        horaTermino: String(data.hora_termino).slice(0, 5),
        horasTrabalhadas: Number(data.horas_trabalhadas),
        observacao: data.observacao || undefined,
      };
    }

    const tickets = readStorage<Ticket[]>(KEYS.tickets, INITIAL_TICKETS);
    const idx = tickets.findIndex((t) => t.id === ticketId);
    if (idx === -1) throw new Error('Ordem de serviço não encontrada.');

    const entry: WorkLog = {
      id: `wl_${Date.now()}`,
      ticketId,
      auxiliarUid: input.auxiliarUid,
      auxiliarNome: input.auxiliarNome,
      dataExecucao: input.dataExecucao,
      horaInicio: input.horaInicio,
      horaTermino: input.horaTermino,
      horasTrabalhadas: horas,
      observacao: input.observacao,
      criadoEm: new Date().toISOString(),
    };

    const logs = [...(tickets[idx].workLogs || []), entry];
    tickets[idx].workLogs = logs;
    tickets[idx].totalHHT = sumHHT(logs);
    if (tickets[idx].status === 'planejado') {
      tickets[idx].status = 'em_execucao';
    }
    tickets[idx].atualizadoEm = new Date().toISOString();
    writeStorage(KEYS.tickets, tickets, 'TICKETS_UPDATED');
    return entry;
  },

  async removeWorkLog(ticketId: string, logId: string) {
    if (isSupabaseConfigured && supabase) {
      await supabase.from('work_logs').delete().eq('id', logId);
      return;
    }
    const tickets = readStorage<Ticket[]>(KEYS.tickets, INITIAL_TICKETS);
    const idx = tickets.findIndex((t) => t.id === ticketId);
    if (idx === -1) return;
    tickets[idx].workLogs = (tickets[idx].workLogs || []).filter((w) => w.id !== logId);
    tickets[idx].totalHHT = sumHHT(tickets[idx].workLogs);
    tickets[idx].atualizadoEm = new Date().toISOString();
    writeStorage(KEYS.tickets, tickets, 'TICKETS_UPDATED');
  },

  // ===========================================================================
  // MATERIAIS E CONCLUSÃO PELO AUXILIAR
  // ===========================================================================

  async addMaterial(ticketId: string, item: Omit<MaterialItem, 'id'>) {
    if (isSupabaseConfigured && supabase) {
      await supabase.from('service_order_materials').insert({
        service_order_id: ticketId,
        descricao: item.descricao,
        quantidade: item.quantidade,
        status_compra: item.statusCompra,
        observacao: item.observacao || null,
      });
      return;
    }

    const tickets = readStorage<Ticket[]>(KEYS.tickets, INITIAL_TICKETS);
    const idx = tickets.findIndex((t) => t.id === ticketId);
    if (idx === -1) return;
    tickets[idx].materiais = [
      ...(tickets[idx].materiais || []),
      { ...item, id: `mat_${Date.now()}` },
    ];
    tickets[idx].atualizadoEm = new Date().toISOString();
    writeStorage(KEYS.tickets, tickets, 'TICKETS_UPDATED');
  },

  // ===========================================================================
  // EXECUÇÃO DIRETA COM CRONÔMETRO AUTOMÁTICO (OFICIAL / SUPERVISOR)
  // ===========================================================================

  async startExecutionSession(ticketId: string, actor: UserProfile): Promise<void> {
    const agora = new Date().toISOString();

    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase
        .from('service_orders')
        .update({
          status: 'em_execucao',
          execucao_iniciada_em: agora,
          execucao_iniciada_por: actor.uid,
          execucao_iniciada_por_nome: actor.nome,
          updated_at: agora,
        })
        .eq('id', ticketId);
      if (error) throw new Error(error.message);
      emitRefresh('tickets');
      return;
    }

    const tickets = readStorage<Ticket[]>(KEYS.tickets, INITIAL_TICKETS);
    const idx = tickets.findIndex((t) => t.id === ticketId);
    if (idx === -1) return;
    tickets[idx].status = 'em_execucao';
    tickets[idx].execucao = {
      ...tickets[idx].execucao,
      dataInicio: tickets[idx].execucao?.dataInicio || agora,
      emAndamentoDesde: agora,
      iniciadoPorUid: actor.uid,
      iniciadoPorNome: actor.nome,
    };
    tickets[idx].atualizadoEm = agora;
    writeStorage(KEYS.tickets, tickets, 'TICKETS_UPDATED');
    emitRefresh('tickets');
  },

  async pauseExecutionSession(
    ticketId: string,
    nextStatus: 'planejado' | 'aguardando_material',
    actor: UserProfile,
    activeStartIso?: string,
    obs?: string,
  ): Promise<number> {
    const agora = new Date().toISOString();
    const intervals = activeStartIso ? buildWorkLogIntervals(activeStartIso, agora) : [];
    const totalAdded = intervals.reduce((acc, i) => acc + i.horasTrabalhadas, 0);

    if (isSupabaseConfigured && supabase) {
      for (const iv of intervals) {
        const { error: wlErr } = await supabase.from('work_logs').insert({
          service_order_id: ticketId,
          auxiliar_id: actor.uid,
          auxiliar_nome: actor.nome,
          data_execucao: iv.dataExecucao,
          hora_inicio: iv.horaInicio,
          hora_termino: iv.horaTermino,
          observacao: obs?.trim() || (nextStatus === 'aguardando_material' ? 'Pausado: aguardando peça/material' : 'Sessão pausada'),
        });
        if (wlErr) throw new Error(`Falha ao contabilizar tempo: ${wlErr.message}`);
      }

      const { error } = await supabase
        .from('service_orders')
        .update({
          status: nextStatus,
          execucao_iniciada_em: null,
          updated_at: agora,
        })
        .eq('id', ticketId);
      if (error) throw new Error(error.message);
      emitRefresh('tickets');
      return totalAdded;
    }

    const tickets = readStorage<Ticket[]>(KEYS.tickets, INITIAL_TICKETS);
    const idx = tickets.findIndex((t) => t.id === ticketId);
    if (idx === -1) return 0;

    const newLogs: WorkLog[] = intervals.map((iv, i) => ({
      id: `wl_${Date.now()}_${i}`,
      ticketId,
      auxiliarUid: actor.uid,
      auxiliarNome: actor.nome,
      dataExecucao: iv.dataExecucao,
      horaInicio: iv.horaInicio.slice(0, 5),
      horaTermino: iv.horaTermino.slice(0, 5),
      horasTrabalhadas: iv.horasTrabalhadas,
      observacao: obs?.trim() || 'Pausado aguardando material',
      criadoEm: agora,
    }));

    const logs = [...(tickets[idx].workLogs || []), ...newLogs];
    tickets[idx].workLogs = logs;
    tickets[idx].totalHHT = sumHHT(logs);
    tickets[idx].status = nextStatus;
    tickets[idx].execucao = {
      ...tickets[idx].execucao,
      emAndamentoDesde: undefined,
    };
    tickets[idx].atualizadoEm = agora;
    writeStorage(KEYS.tickets, tickets, 'TICKETS_UPDATED');
    emitRefresh('tickets');
    return totalAdded;
  },

  async reopenExecutionSession(ticketId: string, actor: UserProfile): Promise<void> {
    const agora = new Date().toISOString();

    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase
        .from('service_orders')
        .update({
          status: 'em_execucao',
          execucao_iniciada_em: agora,
          execucao_iniciada_por: actor.uid,
          execucao_iniciada_por_nome: actor.nome,
          avaliacao_status: null,
          updated_at: agora,
        })
        .eq('id', ticketId);
      if (error) throw new Error(error.message);
      emitRefresh('tickets');
      return;
    }

    const tickets = readStorage<Ticket[]>(KEYS.tickets, INITIAL_TICKETS);
    const idx = tickets.findIndex((t) => t.id === ticketId);
    if (idx === -1) return;
    tickets[idx].status = 'em_execucao';
    tickets[idx].avaliacao = undefined;
    tickets[idx].execucao = {
      ...tickets[idx].execucao,
      emAndamentoDesde: agora,
      iniciadoPorUid: actor.uid,
      iniciadoPorNome: actor.nome,
    };
    tickets[idx].atualizadoEm = agora;
    writeStorage(KEYS.tickets, tickets, 'TICKETS_UPDATED');
    emitRefresh('tickets');
  },

  async completeExecution(
    ticketId: string,
    relato: string,
    fotosConclusao: string[],
    actorNameOrProfile: string | UserProfile,
    activeStartIso?: string,
    options?: { relatoOpcional?: boolean },
  ) {
    const agora = new Date().toISOString();
    const actorNome = typeof actorNameOrProfile === 'string' ? actorNameOrProfile : actorNameOrProfile.nome;
    const actorUid = typeof actorNameOrProfile === 'string' ? undefined : actorNameOrProfile.uid;
    const relatoLimpo = (relato || '').trim();

    // Em coleta de resíduos o relato é opcional, mas a evidência fotográfica permanece obrigatória
    if (!options?.relatoOpcional && !relatoLimpo) {
      throw new Error('Descreva o serviço realizado antes de finalizar.');
    }
    if (!fotosConclusao || fotosConclusao.length === 0) {
      throw new Error('Anexe pelo menos 1 foto do serviço realizado antes de finalizar.');
    }

    const intervals = activeStartIso ? buildWorkLogIntervals(activeStartIso, agora) : [];

    if (isSupabaseConfigured && supabase) {
      // 1) Upload apenas das novas fotos em base64
      for (let i = 0; i < fotosConclusao.length; i++) {
        if (fotosConclusao[i].startsWith('data:')) {
          const { storagePath, publicUrl } = await uploadPhotoToSupabase(
            fotosConclusao[i],
            ticketId,
            'CONCLUSAO',
            i
          );
          const { error: phErr } = await supabase.from('service_order_photos').insert({
            service_order_id: ticketId,
            etapa: 'CONCLUSAO',
            storage_path: storagePath,
            public_url: publicUrl,
            mime_type: 'image/jpeg',
            created_by_name: actorNome,
          });
          if (phErr) throw new Error(`Falha ao salvar foto de conclusão: ${phErr.message}`);
        }
      }

      // 2) Contabiliza automaticamente o tempo do cronômetro em work_logs
      for (const iv of intervals) {
        const { error: wlErr } = await supabase.from('work_logs').insert({
          service_order_id: ticketId,
          auxiliar_id: actorUid || null,
          auxiliar_nome: actorNome,
          data_execucao: iv.dataExecucao,
          hora_inicio: iv.horaInicio,
          hora_termino: iv.horaTermino,
          observacao: 'Contabilizado automaticamente pelo cronômetro',
        });
        if (wlErr) throw new Error(`Falha ao contabilizar HHT: ${wlErr.message}`);
      }

      // 3) Encerra execução e envia para conferência do supervisor
      const { error } = await supabase
        .from('service_orders')
        .update({
          status: 'aguardando_aprovacao',
          relato_tecnico: relatoLimpo || null,
          concluido_em: agora,
          execucao_iniciada_em: null,
          updated_at: agora,
        })
        .eq('id', ticketId);
      if (error) throw new Error(error.message);

      await supabase.from('in_app_notifications').insert({
        service_order_id: ticketId,
        target_role: 'supervisor',
        titulo: 'Execução concluída — Aguardando aprovação',
        mensagem: `${actorNome} finalizou o serviço e enviou para conferência.`,
        tipo: 'EXECUCAO',
      });

      emitRefresh('tickets');
      emitRefresh('notifications');

      this.dispatchWebPush({
        targetRoles: ['supervisor', 'admin'],
        excludeProfileId: actorUid,
        title: 'Serviço concluído — Conferência',
        body: `${actorNome} finalizou uma O.S. com fotos e aguarda sua aprovação.`,
        ticketId,
      });
      this.dispatchOsEmail('EXECUCAO_CONCLUIDA', ticketId);
      return;
    }

    const tickets = readStorage<Ticket[]>(KEYS.tickets, INITIAL_TICKETS);
    const idx = tickets.findIndex((t) => t.id === ticketId);
    if (idx === -1) return;

    const autoLogs: WorkLog[] = intervals.map((iv, i) => ({
      id: `wl_${Date.now()}_${i}`,
      ticketId,
      auxiliarUid: actorUid,
      auxiliarNome: actorNome,
      dataExecucao: iv.dataExecucao,
      horaInicio: iv.horaInicio.slice(0, 5),
      horaTermino: iv.horaTermino.slice(0, 5),
      horasTrabalhadas: iv.horasTrabalhadas,
      observacao: 'Contabilizado automaticamente pelo cronômetro',
      criadoEm: agora,
    }));

    const logs = [...(tickets[idx].workLogs || []), ...autoLogs];
    tickets[idx].workLogs = logs;
    tickets[idx].totalHHT = sumHHT(logs);
    tickets[idx].status = 'aguardando_aprovacao';
    tickets[idx].execucao = {
      ...tickets[idx].execucao,
      dataConclusao: agora,
      relatoTecnico: relatoLimpo,
      fotosConclusao,
      emAndamentoDesde: undefined,
    };
    tickets[idx].atualizadoEm = agora;
    writeStorage(KEYS.tickets, tickets, 'TICKETS_UPDATED');
    emitRefresh('tickets');

    this.pushLocalNotification({
      ticketId,
      targetRole: 'supervisor',
      titulo: `Vistoria Pendente (${tickets[idx].numeroOS})`,
      mensagem: `${actorNome} finalizou a execução. Aguardando aprovação.`,
      tipo: 'EXECUCAO',
    });
  },

  // ===========================================================================
  // APROVAÇÃO / DEVOLUÇÃO FINAL (SUPERVISOR)
  // ===========================================================================

  async validateTicket(
    ticketId: string,
    statusAvaliacao: 'APROVADO' | 'PENDENCIAS' | 'REPROVADO',
    observacoes: string,
    supervisor: UserProfile
  ) {
    const agora = new Date().toISOString();
    const novoStatus: TicketStatus = statusAvaliacao === 'APROVADO' ? 'finalizado' : 'reprovado';

    if (isSupabaseConfigured && supabase) {
      const { error: valErr } = await supabase
        .from('service_orders')
        .update({
          status: novoStatus,
          avaliacao_status: statusAvaliacao,
          avaliacao_observacoes: observacoes,
          aprovado_por: supervisor.uid,
          aprovado_por_nome: supervisor.nome,
          aprovado_por_nif: supervisor.nif,
          aprovado_em: agora,
        })
        .eq('id', ticketId);
      if (valErr) throw new Error(valErr.message);

      await supabase.from('in_app_notifications').insert({
        service_order_id: ticketId,
        target_role: statusAvaliacao === 'APROVADO' ? 'gestao' : 'auxiliar',
        titulo: statusAvaliacao === 'APROVADO' ? 'O.S. Aprovada pela Supervisão' : 'O.S. devolvida com pendências',
        mensagem: observacoes || `Avaliado por ${supervisor.nome}`,
        tipo: statusAvaliacao === 'APROVADO' ? 'APROVACAO' : 'PENDENCIA',
      });

      emitRefresh('tickets');
      emitRefresh('notifications');

      if (statusAvaliacao === 'APROVADO') {
        this.dispatchOsEmail('APROVADA', ticketId);
        this.dispatchWebPush({
          targetRoles: ['gestao', 'admin'],
          excludeProfileId: supervisor.uid,
          title: 'O.S. Aprovada e Finalizada',
          body: observacoes || `Aprovada por ${supervisor.nome}. E-mails encaminhados.`,
          ticketId,
        });
      } else {
        this.dispatchWebPush({
          targetRoles: ['auxiliar'],
          excludeProfileId: supervisor.uid,
          title: 'O.S. devolvida para ajustes',
          body: observacoes || `Supervisor ${supervisor.nome} solicitou ajustes.`,
          ticketId,
        });
      }
    } else {
      const tickets = readStorage<Ticket[]>(KEYS.tickets, INITIAL_TICKETS);
      const idx = tickets.findIndex((t) => t.id === ticketId);
      if (idx === -1) return;

      tickets[idx].status = novoStatus;
      tickets[idx].avaliacao = {
        status: statusAvaliacao,
        observacoes,
        validadoPor: {
          uid: supervisor.uid,
          nome: supervisor.nome,
          nif: supervisor.nif,
          email: supervisor.email,
          validadoEm: agora,
        },
      };
      if (statusAvaliacao === 'APROVADO') {
        tickets[idx].notificacao = {
          ...tickets[idx].notificacao,
          emailEnviadoSolicitante: true,
          emailEnviadoDirecao: true,
          enviadoEm: agora,
        };
      }
      tickets[idx].atualizadoEm = agora;
      writeStorage(KEYS.tickets, tickets, 'TICKETS_UPDATED');

      this.pushLocalNotification({
        ticketId,
        targetRole: statusAvaliacao === 'APROVADO' ? 'gestao' : 'auxiliar',
        titulo:
          statusAvaliacao === 'APROVADO'
            ? `O.S. Aprovada (${tickets[idx].numeroOS})`
            : `O.S. Devolvida (${tickets[idx].numeroOS})`,
        mensagem:
          statusAvaliacao === 'APROVADO'
            ? `Aprovada por ${supervisor.nome}. Aviso enviado ao solicitante e à gestão.`
            : observacoes || 'Ajustes solicitados pelo supervisor.',
        tipo: statusAvaliacao === 'APROVADO' ? 'APROVACAO' : 'PENDENCIA',
      });

      if (statusAvaliacao === 'APROVADO') {
        this.notifyBackendCompletion(tickets[idx]);
      }
    }
  },

  // ===========================================================================
  // NOTIFICAÇÕES POR E-MAIL (BACKEND EXPRESS)
  // ===========================================================================

  async notifyBackendOpened(ticket: Ticket) {
    const settings = this.getSettings();
    if (!settings.enviarNaAbertura) return;

    try {
      await fetch(`${getApiBaseUrl()}/api/notify/ticket-opened`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ticketId: ticket.id,
          numeroOS: ticket.numeroOS,
          categoria: ticket.categoria,
          finalidade: ticket.finalidade,
          prioridade: ticket.prioridade,
          equipamento: ticket.equipamento,
          ambiente: ticket.ambiente,
          solicitante: ticket.solicitante,
          descricao: ticket.descricao,
          quantidadeFotos: ticket.fotosAvaria.length,
          destinatariosSupervisores: settings.emailsSupervisores,
          destinatariosGestao: settings.emailsGestao,
        }),
      });
    } catch {
      console.info('[MaintenanceService] Backend de e-mail offline no momento (modo local).');
    }
  },

  async notifyBackendCompletion(ticket: Ticket) {
    const settings = this.getSettings();
    if (!settings.enviarAoFinalizar) return;

    try {
      await fetch(`${getApiBaseUrl()}/api/notify/ticket-completed`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ticketId: ticket.id,
          numeroOS: ticket.numeroOS,
          categoria: ticket.categoria,
          finalidade: ticket.finalidade,
          tipoAtendimento: ticket.tipoAtendimento,
          equipamento: ticket.equipamento,
          totalHHT: ticket.totalHHT,
          ambiente: ticket.ambiente,
          solicitante: ticket.solicitante,
          descricao: ticket.descricao,
          tecnicos: ticket.tecnicosDesignados || [],
          materiais: ticket.materiais || [],
          execucao: ticket.execucao || { relatoTecnico: 'Concluído' },
          avaliacao: ticket.avaliacao,
          destinatariosDirecao: settings.emailsGestao,
        }),
      });
    } catch {
      console.info('[MaintenanceService] Backend de e-mail offline no momento (modo local).');
    }
  },

  // ===========================================================================
  // NOTIFICAÇÕES IN-APP E AMBIENTES / UNIDADES MÓVEIS
  // ===========================================================================

  pushLocalNotification(input: Omit<InAppNotification, 'id' | 'lida' | 'criadoEm'>) {
    const list = readStorage<InAppNotification[]>(KEYS.notifications, []);
    list.unshift({
      ...input,
      id: `notif_${Date.now()}_${Math.floor(Math.random() * 100)}`,
      lida: false,
      criadoEm: new Date().toISOString(),
    });
    writeStorage(KEYS.notifications, list.slice(0, 40), 'NOTIFICATIONS_UPDATED');
  },

  async markNotificationRead(id: string) {
    if (isSupabaseConfigured && supabase) {
      await supabase.from('in_app_notifications').update({ lida: true }).eq('id', id);
      return;
    }
    const list = readStorage<InAppNotification[]>(KEYS.notifications, []);
    writeStorage(
      KEYS.notifications,
      list.map((n) => (n.id === id ? { ...n, lida: true } : n)),
      'NOTIFICATIONS_UPDATED'
    );
  },

  async markAllNotificationsRead() {
    if (isSupabaseConfigured && supabase) {
      await supabase.from('in_app_notifications').update({ lida: true }).eq('lida', false);
      return;
    }
    const list = readStorage<InAppNotification[]>(KEYS.notifications, []);
    writeStorage(
      KEYS.notifications,
      list.map((n) => ({ ...n, lida: true })),
      'NOTIFICATIONS_UPDATED'
    );
  },

  async createRoom(room: Omit<RoomEnvironment, 'id' | 'criadoEm'>): Promise<RoomEnvironment> {
    const slug =
      room.codigo
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '-')
        .replace(/-+/g, '-') +
      '-' +
      Math.floor(Math.random() * 900 + 100);

    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('environments')
        .insert({
          codigo: room.codigo.toUpperCase(),
          slug,
          nome: room.nome,
          bloco: room.bloco,
          setor: room.setor,
          tipo: room.tipo,
          is_unidade_movel: Boolean(room.isUnidadeMovel),
          placa_ou_id: room.placaOuId || null,
          localizacao_sap: room.localizacaoSap?.trim() || null,
          observacao: room.observacao?.trim() || null,
          ativo: true,
        })
        .select('*')
        .single();
      if (error || !data) throw new Error(error?.message || 'Erro ao cadastrar ambiente.');
      return {
        id: data.id,
        codigo: data.codigo,
        slug: data.slug,
        nome: data.nome,
        bloco: data.bloco,
        setor: data.setor,
        tipo: data.tipo,
        isUnidadeMovel: Boolean(data.is_unidade_movel),
        placaOuId: data.placa_ou_id || undefined,
        localizacaoSap: data.localizacao_sap || undefined,
        observacao: data.observacao || undefined,
        ativo: Boolean(data.ativo),
        criadoEm: data.created_at,
      };
    }

    const rooms = readStorage<RoomEnvironment[]>(KEYS.rooms, INITIAL_ROOMS);
    const novo: RoomEnvironment = {
      ...room,
      codigo: room.codigo.toUpperCase(),
      id: slug,
      slug,
      criadoEm: new Date().toISOString(),
    };
    rooms.push(novo);
    writeStorage(KEYS.rooms, rooms, 'ROOMS_UPDATED');
    return novo;
  },

  subscribeAllRooms(callback: (rooms: RoomEnvironment[]) => void): () => void {
    if (isSupabaseConfigured && supabase) {
      const fetchRooms = async () => {
        const { data, error } = await supabase!
          .from('environments')
          .select('*')
          .order('codigo', { ascending: true });
        if (!error && data) {
          callback(
            data.map((r: any) => ({
              id: r.id,
              codigo: r.codigo,
              slug: r.slug,
              nome: r.nome,
              bloco: r.bloco,
              setor: r.setor,
              tipo: r.tipo,
              isUnidadeMovel: Boolean(r.is_unidade_movel),
              placaOuId: r.placa_ou_id || undefined,
              localizacaoSap: r.localizacao_sap || undefined,
              observacao: r.observacao || undefined,
              ativo: Boolean(r.ativo),
              criadoEm: r.created_at,
            }))
          );
        }
      };
      fetchRooms();
      const rt = supabase
        .channel('sigmanu_all_rooms_rt')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'environments' }, fetchRooms)
        .subscribe();
      return () => {
        supabase!.removeChannel(rt);
      };
    }

    callback(readStorage<RoomEnvironment[]>(KEYS.rooms, INITIAL_ROOMS));
    const onMessage = (event: MessageEvent) => {
      if (event.data?.type === 'ROOMS_UPDATED') callback(event.data.payload);
    };
    channel?.addEventListener('message', onMessage);
    return () => channel?.removeEventListener('message', onMessage);
  },

  async updateRoom(id: string, patch: Partial<RoomEnvironment>): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      const payload: Record<string, unknown> = {};
      if (patch.codigo !== undefined) payload.codigo = patch.codigo.toUpperCase();
      if (patch.nome !== undefined) payload.nome = patch.nome;
      if (patch.bloco !== undefined) payload.bloco = patch.bloco;
      if (patch.setor !== undefined) payload.setor = patch.setor;
      if (patch.tipo !== undefined) payload.tipo = patch.tipo;
      if (patch.isUnidadeMovel !== undefined) payload.is_unidade_movel = patch.isUnidadeMovel;
      if (patch.placaOuId !== undefined) payload.placa_ou_id = patch.placaOuId || null;
      if (patch.localizacaoSap !== undefined) payload.localizacao_sap = patch.localizacaoSap?.trim() || null;
      if (patch.observacao !== undefined) payload.observacao = patch.observacao?.trim() || null;
      if (patch.ativo !== undefined) payload.ativo = patch.ativo;

      const { error } = await supabase.from('environments').update(payload).eq('id', id);
      if (error) throw new Error(error.message);
      return;
    }

    const rooms = readStorage<RoomEnvironment[]>(KEYS.rooms, INITIAL_ROOMS);
    const updated = rooms.map((r) => (r.id === id ? { ...r, ...patch } : r));
    writeStorage(KEYS.rooms, updated, 'ROOMS_UPDATED');
  },

  async deleteRoom(id: string): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.from('environments').delete().eq('id', id);
      if (error) throw new Error(error.message);
      return;
    }
    const rooms = readStorage<RoomEnvironment[]>(KEYS.rooms, INITIAL_ROOMS);
    writeStorage(KEYS.rooms, rooms.filter((r) => r.id !== id), 'ROOMS_UPDATED');
  },

  // ===========================================================================
  // CRUD DE GRAU DE NECESSIDADE / ETIQUETAS DE URGÊNCIA
  // ===========================================================================

  subscribeUrgencyTags(callback: (tags: UrgencyTag[]) => void): () => void {
    if (isSupabaseConfigured && supabase) {
      const fetchTags = async () => {
        const { data, error } = await supabase!
          .from('urgency_tags')
          .select('*, tag_certifications(certification_id)')
          .order('nivel', { ascending: false })
          .order('nome', { ascending: true });
        if (!error && data) {
          callback(data.map(mapTagRow));
          return;
        }
        const { data: fallbackData } = await supabase!
          .from('urgency_tags')
          .select('*')
          .order('nivel', { ascending: false })
          .order('nome', { ascending: true });
        if (fallbackData) {
          callback(fallbackData.map(mapTagRow));
        }
      };
      fetchTags();
      const rt = supabase
        .channel('sigmanu_tags_rt')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'urgency_tags' }, fetchTags)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'tag_certifications' }, fetchTags)
        .subscribe();
      const onLocalRefresh = () => fetchTags();
      window.addEventListener('sigmanu:refresh:tags', onLocalRefresh);
      return () => {
        supabase!.removeChannel(rt);
        window.removeEventListener('sigmanu:refresh:tags', onLocalRefresh);
      };
    }

    callback(readStorage<UrgencyTag[]>(KEYS.tags, DEFAULT_URGENCY_TAGS.map((t) => ({ ...t, ativo: true }))));
    const onMessage = (event: MessageEvent) => {
      if (event.data?.type === 'TAGS_UPDATED') callback(event.data.payload);
    };
    const onLocalRefresh = () =>
      callback(readStorage<UrgencyTag[]>(KEYS.tags, DEFAULT_URGENCY_TAGS.map((t) => ({ ...t, ativo: true }))));
    channel?.addEventListener('message', onMessage);
    window.addEventListener('sigmanu:refresh:tags', onLocalRefresh);
    return () => {
      channel?.removeEventListener('message', onMessage);
      window.removeEventListener('sigmanu:refresh:tags', onLocalRefresh);
    };
  },

  async createUrgencyTag(input: {
    nome: string;
    corHex: string;
    nivel: number;
    slaHoras?: number | null;
    exigeArpt?: boolean;
    requiredCertificationIds?: string[];
  }): Promise<void> {
    const slug = input.nome
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');

    if (isSupabaseConfigured && supabase) {
      const { data: created, error } = await supabase
        .from('urgency_tags')
        .insert({
          nome: input.nome.trim(),
          slug: `${slug}-${Date.now().toString().slice(-3)}`,
          cor_hex: input.corHex,
          nivel: input.nivel,
          sla_horas: input.slaHoras || null,
          exige_arpt: Boolean(input.exigeArpt),
          ativo: true,
        })
        .select('id')
        .single();
      if (error || !created?.id) throw new Error(error?.message || 'Erro ao criar etiqueta.');

      if (input.requiredCertificationIds && input.requiredCertificationIds.length > 0) {
        const { error: linkErr } = await supabase.from('tag_certifications').insert(
          input.requiredCertificationIds.map((certId) => ({
            urgency_tag_id: created.id,
            certification_id: certId,
          }))
        );
        if (linkErr) throw new Error(linkErr.message);
      }
      emitRefresh('tags');
      return;
    }

    const list = readStorage<UrgencyTag[]>(KEYS.tags, DEFAULT_URGENCY_TAGS.map((t) => ({ ...t, ativo: true })));
    list.push({
      id: `tag_${Date.now()}`,
      nome: input.nome.trim(),
      slug,
      corHex: input.corHex,
      nivel: input.nivel,
      slaHoras: input.slaHoras || null,
      exigeArpt: Boolean(input.exigeArpt),
      requiredCertificationIds: input.requiredCertificationIds || [],
      ativo: true,
    });
    writeStorage(KEYS.tags, list, 'TAGS_UPDATED');
    emitRefresh('tags');
  },

  async updateUrgencyTag(id: string, patch: Partial<UrgencyTag>): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      const payload: Record<string, unknown> = {};
      if (patch.nome !== undefined) payload.nome = patch.nome.trim();
      if (patch.corHex !== undefined) payload.cor_hex = patch.corHex;
      if (patch.nivel !== undefined) payload.nivel = patch.nivel;
      if (patch.slaHoras !== undefined) payload.sla_horas = patch.slaHoras || null;
      if (patch.exigeArpt !== undefined) payload.exige_arpt = Boolean(patch.exigeArpt);
      if (patch.ativo !== undefined) payload.ativo = patch.ativo;
      if (Object.keys(payload).length > 0) {
        const { error } = await supabase.from('urgency_tags').update(payload).eq('id', id);
        if (error) throw new Error(error.message);
      }
      if (patch.requiredCertificationIds !== undefined) {
        const { error: delErr } = await supabase
          .from('tag_certifications')
          .delete()
          .eq('urgency_tag_id', id);
        if (delErr) throw new Error(delErr.message);
        if (patch.requiredCertificationIds.length > 0) {
          const { error: insErr } = await supabase.from('tag_certifications').insert(
            patch.requiredCertificationIds.map((certId) => ({
              urgency_tag_id: id,
              certification_id: certId,
            }))
          );
          if (insErr) throw new Error(insErr.message);
        }
      }
      emitRefresh('tags');
      return;
    }

    const list = readStorage<UrgencyTag[]>(KEYS.tags, DEFAULT_URGENCY_TAGS.map((t) => ({ ...t, ativo: true })));
    writeStorage(KEYS.tags, list.map((t) => (t.id === id ? { ...t, ...patch } : t)), 'TAGS_UPDATED');
    emitRefresh('tags');
  },

  async deleteUrgencyTag(id: string): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.from('urgency_tags').delete().eq('id', id);
      if (error) throw new Error(error.message);
      emitRefresh('tags');
      return;
    }
    const list = readStorage<UrgencyTag[]>(KEYS.tags, DEFAULT_URGENCY_TAGS.map((t) => ({ ...t, ativo: true })));
    writeStorage(KEYS.tags, list.filter((t) => t.id !== id), 'TAGS_UPDATED');
    emitRefresh('tags');
  },

  // ===========================================================================
  // CERTIFICAÇÕES / NRs (CRUD + VÍNCULO COM PROFISSIONAIS)
  // ===========================================================================

  subscribeCertifications(callback: (items: Certification[]) => void): () => void {
    if (isSupabaseConfigured && supabase) {
      const fetchCerts = async () => {
        const { data, error } = await supabase!
          .from('certifications')
          .select('*')
          .order('codigo', { ascending: true });
        if (!error && data) {
          callback(
            data.map((c: any) => ({
              id: c.id,
              codigo: c.codigo,
              nome: c.nome,
              descricao: c.descricao || undefined,
              exigeArpt: Boolean(c.exige_arpt),
              ativo: c.ativo !== undefined ? Boolean(c.ativo) : true,
              criadoEm: c.created_at || undefined,
            }))
          );
        }
      };
      fetchCerts();
      const rt = supabase
        .channel('sigmanu_certifications_rt')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'certifications' }, fetchCerts)
        .subscribe();
      const onLocalRefresh = () => fetchCerts();
      window.addEventListener('sigmanu:refresh:certifications', onLocalRefresh);
      return () => {
        supabase!.removeChannel(rt);
        window.removeEventListener('sigmanu:refresh:certifications', onLocalRefresh);
      };
    }

    const loadSorted = () =>
      [...readStorage<Certification[]>(KEYS.certifications, DEFAULT_CERTIFICATIONS)].sort((a, b) =>
        a.codigo.localeCompare(b.codigo, 'pt-BR')
      );
    callback(loadSorted());
    const onMessage = (event: MessageEvent) => {
      if (event.data?.type === 'CERTIFICATIONS_UPDATED') callback(loadSorted());
    };
    const onLocalRefresh = () => callback(loadSorted());
    channel?.addEventListener('message', onMessage);
    window.addEventListener('sigmanu:refresh:certifications', onLocalRefresh);
    return () => {
      channel?.removeEventListener('message', onMessage);
      window.removeEventListener('sigmanu:refresh:certifications', onLocalRefresh);
    };
  },

  async createCertification(input: {
    codigo: string;
    nome: string;
    descricao?: string;
    exigeArpt?: boolean;
    ativo?: boolean;
  }): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.from('certifications').insert({
        codigo: input.codigo.trim().toUpperCase(),
        nome: input.nome.trim(),
        descricao: input.descricao?.trim() || null,
        exige_arpt: Boolean(input.exigeArpt),
        ativo: input.ativo !== undefined ? Boolean(input.ativo) : true,
      });
      if (error) throw new Error(error.message);
      emitRefresh('certifications');
      return;
    }

    const list = readStorage<Certification[]>(KEYS.certifications, DEFAULT_CERTIFICATIONS);
    list.push({
      id: `cert_${Date.now()}`,
      codigo: input.codigo.trim().toUpperCase(),
      nome: input.nome.trim(),
      descricao: input.descricao?.trim() || undefined,
      exigeArpt: Boolean(input.exigeArpt),
      ativo: input.ativo !== undefined ? Boolean(input.ativo) : true,
      criadoEm: new Date().toISOString(),
    });
    writeStorage(KEYS.certifications, list, 'CERTIFICATIONS_UPDATED');
    emitRefresh('certifications');
  },

  async updateCertification(id: string, patch: Partial<Certification>): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      const payload: Record<string, unknown> = {};
      if (patch.codigo !== undefined) payload.codigo = patch.codigo.trim().toUpperCase();
      if (patch.nome !== undefined) payload.nome = patch.nome.trim();
      if (patch.descricao !== undefined) payload.descricao = patch.descricao?.trim() || null;
      if (patch.exigeArpt !== undefined) payload.exige_arpt = Boolean(patch.exigeArpt);
      if (patch.ativo !== undefined) payload.ativo = Boolean(patch.ativo);
      const { error } = await supabase.from('certifications').update(payload).eq('id', id);
      if (error) throw new Error(error.message);
      emitRefresh('certifications');
      return;
    }

    const list = readStorage<Certification[]>(KEYS.certifications, DEFAULT_CERTIFICATIONS);
    writeStorage(
      KEYS.certifications,
      list.map((c) => (c.id === id ? { ...c, ...patch } : c)),
      'CERTIFICATIONS_UPDATED'
    );
    emitRefresh('certifications');
  },

  async deleteCertification(id: string): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.from('certifications').delete().eq('id', id);
      if (error) throw new Error(error.message);
      emitRefresh('certifications');
      return;
    }

    const list = readStorage<Certification[]>(KEYS.certifications, DEFAULT_CERTIFICATIONS);
    writeStorage(
      KEYS.certifications,
      list.filter((c) => c.id !== id),
      'CERTIFICATIONS_UPDATED'
    );
    emitRefresh('certifications');
  },

  async saveUserCertifications(
    profileId: string,
    certs: Array<{
      certificationId: string;
      validade?: string | null;
      numeroRegistro?: string | null;
    }>
  ): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      const { error: delErr } = await supabase
        .from('user_certifications')
        .delete()
        .eq('profile_id', profileId);
      if (delErr) throw new Error(delErr.message);

      if (certs.length > 0) {
        const { error: insErr } = await supabase.from('user_certifications').insert(
          certs.map((c) => ({
            profile_id: profileId,
            certification_id: c.certificationId,
            validade: c.validade || null,
            numero_registro: c.numeroRegistro?.trim() || null,
          }))
        );
        if (insErr) throw new Error(insErr.message);
      }
      emitRefresh('users');
      return;
    }

    const allCerts = readStorage<Certification[]>(KEYS.certifications, DEFAULT_CERTIFICATIONS);
    const certMap = new Map(allCerts.map((c) => [c.id, c]));
    const users = readStorage<UserProfile[]>(KEYS.users, DEFAULT_TEAM_PROFILES);
    writeStorage(
      KEYS.users,
      users.map((u) => {
        if (u.uid !== profileId) return u;
        return {
          ...u,
          certifications: certs.map((c) => {
            const meta = certMap.get(c.certificationId);
            return {
              profileId,
              certificationId: c.certificationId,
              certificationCodigo: meta?.codigo,
              certificationNome: meta?.nome,
              exigeArpt: meta?.exigeArpt,
              validade: c.validade || null,
              numeroRegistro: c.numeroRegistro?.trim() || null,
            };
          }),
        };
      }),
      'USERS_UPDATED'
    );
    emitRefresh('users');
  },

  // ===========================================================================
  // CONFIGURAÇÃO DE COLETA DE RESÍDUOS (CRONOGRAMA / DIAS / HORÁRIOS)
  // ===========================================================================

  subscribeWasteCollectionSettings(
    callback: (settings: WasteCollectionSettings) => void
  ): () => void {
    if (isSupabaseConfigured && supabase) {
      const fetchSettings = async () => {
        const { data, error } = await supabase!
          .from('waste_collection_settings')
          .select('*')
          .eq('id', 1)
          .maybeSingle();
        if (!error && data) {
          const mapped: WasteCollectionSettings = {
            id: Number(data.id ?? 1),
            diasSemana: Array.isArray(data.dias_semana) ? data.dias_semana : [],
            horarioInicio: String(data.horario_inicio || '08:00').slice(0, 5),
            horarioFim: String(data.horario_fim || '16:00').slice(0, 5),
            janelasExtras: data.janelas_extras || undefined,
            observacoes: data.observacoes || undefined,
            updatedAt: data.updated_at || undefined,
          };
          localStorage.setItem(KEYS.wasteSettings, JSON.stringify(mapped));
          callback(mapped);
          return;
        }
        callback(readStorage<WasteCollectionSettings>(KEYS.wasteSettings, DEFAULT_WASTE_COLLECTION_SETTINGS));
      };
      fetchSettings();
      const rt = supabase
        .channel('sigmanu_waste_settings_rt')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'waste_collection_settings' }, fetchSettings)
        .subscribe();
      const onLocalRefresh = () => fetchSettings();
      window.addEventListener('sigmanu:refresh:wasteSettings', onLocalRefresh);
      return () => {
        supabase!.removeChannel(rt);
        window.removeEventListener('sigmanu:refresh:wasteSettings', onLocalRefresh);
      };
    }

    callback(readStorage<WasteCollectionSettings>(KEYS.wasteSettings, DEFAULT_WASTE_COLLECTION_SETTINGS));
    const onMessage = (event: MessageEvent) => {
      if (event.data?.type === 'WASTE_SETTINGS_UPDATED') callback(event.data.payload);
    };
    const onLocalRefresh = () =>
      callback(readStorage<WasteCollectionSettings>(KEYS.wasteSettings, DEFAULT_WASTE_COLLECTION_SETTINGS));
    channel?.addEventListener('message', onMessage);
    window.addEventListener('sigmanu:refresh:wasteSettings', onLocalRefresh);
    return () => {
      channel?.removeEventListener('message', onMessage);
      window.removeEventListener('sigmanu:refresh:wasteSettings', onLocalRefresh);
    };
  },

  async saveWasteCollectionSettings(
    settings: Omit<WasteCollectionSettings, 'id' | 'updatedAt'> & { id?: number }
  ): Promise<WasteCollectionSettings> {
    const agora = new Date().toISOString();
    const mapped: WasteCollectionSettings = {
      id: 1,
      diasSemana: settings.diasSemana,
      horarioInicio: settings.horarioInicio,
      horarioFim: settings.horarioFim,
      janelasExtras: settings.janelasExtras?.trim() || undefined,
      observacoes: settings.observacoes?.trim() || undefined,
      updatedAt: agora,
    };

    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.from('waste_collection_settings').upsert({
        id: 1,
        dias_semana: mapped.diasSemana,
        horario_inicio: mapped.horarioInicio,
        horario_fim: mapped.horarioFim,
        janelas_extras: mapped.janelasExtras || null,
        observacoes: mapped.observacoes || null,
        updated_at: agora,
      });
      if (error) throw new Error(error.message);
      localStorage.setItem(KEYS.wasteSettings, JSON.stringify(mapped));
      emitRefresh('wasteSettings');
      return mapped;
    }

    writeStorage(KEYS.wasteSettings, mapped, 'WASTE_SETTINGS_UPDATED');
    emitRefresh('wasteSettings');
    return mapped;
  },

  // ===========================================================================
  // GOVERNANÇA DE EQUIPAMENTOS, COTAÇÕES DE TERCEIROS E ARPT
  // ===========================================================================

  async addServiceOrderQuote(
    serviceOrderId: string,
    input: {
      fornecedor: string;
      cnpj?: string;
      valor: number;
      prazoExecucao?: string;
      observacoes?: string;
      selecionada?: boolean;
    },
    actor?: UserProfile
  ): Promise<ServiceOrderQuote> {
    const agora = new Date().toISOString();
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('service_order_quotes')
        .insert({
          service_order_id: serviceOrderId,
          fornecedor: input.fornecedor.trim(),
          cnpj: input.cnpj?.trim() || null,
          valor: Number(input.valor || 0),
          prazo_execucao: input.prazoExecucao?.trim() || null,
          observacoes: input.observacoes?.trim() || null,
          selecionada: Boolean(input.selecionada),
          created_by: actor?.uid || null,
        })
        .select('*')
        .single();
      if (error || !data) throw new Error(error?.message || 'Erro ao adicionar cotação.');
      emitRefresh('tickets');
      return mapQuoteRow(data);
    }

    const quote: ServiceOrderQuote = {
      id: `qt_${Date.now()}`,
      serviceOrderId,
      fornecedor: input.fornecedor.trim(),
      cnpj: input.cnpj?.trim() || undefined,
      valor: Number(input.valor || 0),
      prazoExecucao: input.prazoExecucao?.trim() || undefined,
      observacoes: input.observacoes?.trim() || undefined,
      selecionada: Boolean(input.selecionada),
      createdBy: actor?.uid,
      criadoEm: agora,
    };

    const tickets = readStorage<Ticket[]>(KEYS.tickets, INITIAL_TICKETS);
    const idx = tickets.findIndex((t) => t.id === serviceOrderId);
    if (idx !== -1) {
      const currentAuth = tickets[idx].autorizacao || { status: 'EM_COTACAO' as EquipmentAuthStatus, quotes: [] };
      tickets[idx].autorizacao = {
        ...currentAuth,
        quotes: [...(currentAuth.quotes || []), quote],
      };
      tickets[idx].atualizadoEm = agora;
      writeStorage(KEYS.tickets, tickets, 'TICKETS_UPDATED');
      emitRefresh('tickets');
    }
    return quote;
  },

  async deleteServiceOrderQuote(quoteId: string, serviceOrderId?: string): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.from('service_order_quotes').delete().eq('id', quoteId);
      if (error) throw new Error(error.message);
      emitRefresh('tickets');
      return;
    }

    const tickets = readStorage<Ticket[]>(KEYS.tickets, INITIAL_TICKETS);
    const updated = tickets.map((t) => {
      if (serviceOrderId && t.id !== serviceOrderId) return t;
      if (!t.autorizacao?.quotes) return t;
      return {
        ...t,
        autorizacao: {
          ...t.autorizacao,
          quotes: t.autorizacao.quotes.filter((q) => q.id !== quoteId),
        },
        atualizadoEm: new Date().toISOString(),
      };
    });
    writeStorage(KEYS.tickets, updated, 'TICKETS_UPDATED');
    emitRefresh('tickets');
  },

  async authorizeEquipmentInternal(
    ticketId: string,
    actor: UserProfile,
    obs?: string
  ): Promise<void> {
    const agora = new Date().toISOString();
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase
        .from('service_orders')
        .update({
          status: 'novo',
          tipo_atendimento: 'INTERNO',
          autorizacao_status: 'APROVADO_INTERNO',
          autorizado_por: actor.uid,
          autorizado_por_nome: actor.nome,
          autorizado_em: agora,
          autorizacao_observacoes: obs?.trim() || null,
          updated_at: agora,
        })
        .eq('id', ticketId);
      if (error) throw new Error(error.message);

      await insertAuditLog(ticketId, actor, 'AUTORIZACAO_EQUIPAMENTO_INTERNO', {
        observacoes: obs?.trim() || null,
      });

      await supabase.from('in_app_notifications').insert({
        service_order_id: ticketId,
        target_role: 'supervisor',
        titulo: 'Equipamento autorizado para manutenção interna',
        mensagem: obs?.trim() || `Liberado por ${actor.nome} para triagem e designação.`,
        tipo: 'APROVACAO',
      });

      emitRefresh('tickets');
      emitRefresh('notifications');
      this.dispatchWebPush({
        targetRoles: ['supervisor', 'admin'],
        excludeProfileId: actor.uid,
        title: 'Equipamento autorizado (Interno)',
        body: obs?.trim() || `${actor.nome} liberou a O.S. para execução interna.`,
        ticketId,
      });
      return;
    }

    const tickets = readStorage<Ticket[]>(KEYS.tickets, INITIAL_TICKETS);
    const idx = tickets.findIndex((t) => t.id === ticketId);
    if (idx === -1) return;
    tickets[idx].status = 'novo';
    tickets[idx].tipoAtendimento = 'INTERNO';
    tickets[idx].autorizacao = {
      ...tickets[idx].autorizacao,
      status: 'APROVADO_INTERNO',
      autorizadoPor: actor.uid,
      autorizadoPorNome: actor.nome,
      autorizadoEm: agora,
      observacoes: obs?.trim() || undefined,
    };
    tickets[idx].atualizadoEm = agora;
    writeStorage(KEYS.tickets, tickets, 'TICKETS_UPDATED');
    emitRefresh('tickets');

    this.pushLocalNotification({
      ticketId,
      targetRole: 'supervisor',
      titulo: `Equipamento Autorizado (${tickets[idx].numeroOS})`,
      mensagem: obs?.trim() || `Liberado por ${actor.nome} para manutenção interna.`,
      tipo: 'APROVACAO',
    });
  },

  async startEquipmentQuoting(
    ticketId: string,
    actor: UserProfile,
    obs?: string
  ): Promise<void> {
    const agora = new Date().toISOString();
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase
        .from('service_orders')
        .update({
          status: 'em_cotacao_terceiro',
          tipo_atendimento: 'EXTERNO',
          autorizacao_status: 'EM_COTACAO',
          autorizado_por: actor.uid,
          autorizado_por_nome: actor.nome,
          autorizado_em: agora,
          autorizacao_observacoes: obs?.trim() || null,
          updated_at: agora,
        })
        .eq('id', ticketId);
      if (error) throw new Error(error.message);

      await insertAuditLog(ticketId, actor, 'INICIO_COTACAO_TERCEIRO', {
        observacoes: obs?.trim() || null,
      });

      await supabase.from('in_app_notifications').insert({
        service_order_id: ticketId,
        target_role: 'gestao',
        titulo: 'Equipamento encaminhado para cotação externa',
        mensagem: obs?.trim() || `${actor.nome} iniciou cotação com fornecedores.`,
        tipo: 'INFO',
      });

      emitRefresh('tickets');
      emitRefresh('notifications');
      return;
    }

    const tickets = readStorage<Ticket[]>(KEYS.tickets, INITIAL_TICKETS);
    const idx = tickets.findIndex((t) => t.id === ticketId);
    if (idx === -1) return;
    tickets[idx].status = 'em_cotacao_terceiro';
    tickets[idx].tipoAtendimento = 'EXTERNO';
    tickets[idx].autorizacao = {
      ...tickets[idx].autorizacao,
      status: 'EM_COTACAO',
      autorizadoPor: actor.uid,
      autorizadoPorNome: actor.nome,
      autorizadoEm: agora,
      observacoes: obs?.trim() || undefined,
    };
    tickets[idx].atualizadoEm = agora;
    writeStorage(KEYS.tickets, tickets, 'TICKETS_UPDATED');
    emitRefresh('tickets');
  },

  async finalizeEquipmentThirdParty(
    ticketId: string,
    actor: UserProfile,
    input: {
      empresa: string;
      sapProcesso: string;
      valorFinal: number;
      periodoInicio?: string;
      periodoFim?: string;
      quoteId?: string;
      observacoes?: string;
    }
  ): Promise<void> {
    const agora = new Date().toISOString();
    if (isSupabaseConfigured && supabase) {
      if (input.quoteId) {
        await supabase
          .from('service_order_quotes')
          .update({ selecionada: false })
          .eq('service_order_id', ticketId);
        await supabase
          .from('service_order_quotes')
          .update({ selecionada: true })
          .eq('id', input.quoteId);
      }

      const { error } = await supabase
        .from('service_orders')
        .update({
          status: 'finalizado',
          tipo_atendimento: 'EXTERNO',
          autorizacao_status: 'APROVADO_TERCEIRO',
          autorizado_por: actor.uid,
          autorizado_por_nome: actor.nome,
          autorizado_em: agora,
          autorizacao_observacoes: input.observacoes?.trim() || null,
          terceiro_empresa: input.empresa.trim(),
          terceiro_sap_processo: input.sapProcesso.trim(),
          terceiro_valor_final: Number(input.valorFinal || 0),
          terceiro_periodo_inicio: input.periodoInicio || null,
          terceiro_periodo_fim: input.periodoFim || null,
          avaliacao_status: 'APROVADO',
          avaliacao_observacoes:
            input.observacoes?.trim() ||
            `Execução terceirizada aprovada — ${input.empresa.trim()} (SAP: ${input.sapProcesso.trim()}).`,
          aprovado_por: actor.uid,
          aprovado_por_nome: actor.nome,
          aprovado_por_nif: actor.nif,
          aprovado_em: agora,
          updated_at: agora,
        })
        .eq('id', ticketId);
      if (error) throw new Error(error.message);

      await insertAuditLog(ticketId, actor, 'FINALIZACAO_TERCEIRO_EQUIPAMENTO', {
        empresa: input.empresa.trim(),
        sapProcesso: input.sapProcesso.trim(),
        valorFinal: Number(input.valorFinal || 0),
        periodoInicio: input.periodoInicio || null,
        periodoFim: input.periodoFim || null,
        quoteId: input.quoteId || null,
      });

      await supabase.from('in_app_notifications').insert({
        service_order_id: ticketId,
        target_role: 'supervisor',
        titulo: 'O.S. de Equipamento finalizada por terceiro',
        mensagem: `${input.empresa.trim()} • SAP ${input.sapProcesso.trim()} • R$ ${Number(input.valorFinal || 0).toFixed(2)}`,
        tipo: 'APROVACAO',
      });

      emitRefresh('tickets');
      emitRefresh('notifications');
      this.dispatchWebPush({
        targetRoles: ['supervisor', 'gestao', 'admin'],
        excludeProfileId: actor.uid,
        title: 'Equipamento finalizado (Terceiro)',
        body: `${input.empresa.trim()} — Processo SAP ${input.sapProcesso.trim()}.`,
        ticketId,
      });
      return;
    }

    const tickets = readStorage<Ticket[]>(KEYS.tickets, INITIAL_TICKETS);
    const idx = tickets.findIndex((t) => t.id === ticketId);
    if (idx === -1) return;
    const prevQuotes = tickets[idx].autorizacao?.quotes || [];
    const updatedQuotes = input.quoteId
      ? prevQuotes.map((q) => ({ ...q, selecionada: q.id === input.quoteId }))
      : prevQuotes;
    tickets[idx].status = 'finalizado';
    tickets[idx].tipoAtendimento = 'EXTERNO';
    tickets[idx].autorizacao = {
      ...tickets[idx].autorizacao,
      status: 'APROVADO_TERCEIRO',
      autorizadoPor: actor.uid,
      autorizadoPorNome: actor.nome,
      autorizadoEm: agora,
      observacoes: input.observacoes?.trim() || undefined,
      terceiroEmpresa: input.empresa.trim(),
      terceiroSapProcesso: input.sapProcesso.trim(),
      terceiroValorFinal: Number(input.valorFinal || 0),
      terceiroPeriodoInicio: input.periodoInicio || undefined,
      terceiroPeriodoFim: input.periodoFim || undefined,
      quotes: updatedQuotes,
    };
    tickets[idx].avaliacao = {
      status: 'APROVADO',
      observacoes:
        input.observacoes?.trim() ||
        `Execução terceirizada aprovada — ${input.empresa.trim()} (SAP: ${input.sapProcesso.trim()}).`,
      validadoPor: {
        uid: actor.uid,
        nome: actor.nome,
        nif: actor.nif,
        email: actor.email,
        validadoEm: agora,
      },
    };
    tickets[idx].atualizadoEm = agora;
    writeStorage(KEYS.tickets, tickets, 'TICKETS_UPDATED');
    emitRefresh('tickets');
  },

  async rejectEquipmentAuthorization(
    ticketId: string,
    actor: UserProfile,
    motivo: string
  ): Promise<void> {
    const agora = new Date().toISOString();
    const motivoLimpo = (motivo || '').trim() || 'Solicitação recusada pela Gestão.';

    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase
        .from('service_orders')
        .update({
          status: 'cancelado',
          autorizacao_status: 'RECUSADO',
          autorizado_por: actor.uid,
          autorizado_por_nome: actor.nome,
          autorizado_em: agora,
          autorizacao_observacoes: motivoLimpo,
          updated_at: agora,
        })
        .eq('id', ticketId);
      if (error) throw new Error(error.message);

      await insertAuditLog(ticketId, actor, 'RECUSA_AUTORIZACAO_EQUIPAMENTO', {
        motivo: motivoLimpo,
      });

      await supabase.from('in_app_notifications').insert({
        service_order_id: ticketId,
        target_role: 'supervisor',
        titulo: 'Autorização de equipamento recusada',
        mensagem: motivoLimpo,
        tipo: 'PENDENCIA',
      });

      emitRefresh('tickets');
      emitRefresh('notifications');
      this.dispatchWebPush({
        targetRoles: ['supervisor', 'admin'],
        excludeProfileId: actor.uid,
        title: 'Equipamento recusado pela Gestão',
        body: motivoLimpo,
        ticketId,
      });
      return;
    }

    const tickets = readStorage<Ticket[]>(KEYS.tickets, INITIAL_TICKETS);
    const idx = tickets.findIndex((t) => t.id === ticketId);
    if (idx === -1) return;
    tickets[idx].status = 'cancelado';
    tickets[idx].autorizacao = {
      ...tickets[idx].autorizacao,
      status: 'RECUSADO',
      autorizadoPor: actor.uid,
      autorizadoPorNome: actor.nome,
      autorizadoEm: agora,
      observacoes: motivoLimpo,
    };
    tickets[idx].atualizadoEm = agora;
    writeStorage(KEYS.tickets, tickets, 'TICKETS_UPDATED');
    emitRefresh('tickets');
  },

  async saveArptData(
    ticketId: string,
    arpt: ArptData,
    exigeArpt?: boolean
  ): Promise<void> {
    const agora = new Date().toISOString();
    const arptPayload: ArptData = { ...arpt, atualizadoEm: agora };

    if (isSupabaseConfigured && supabase) {
      const updatePayload: Record<string, unknown> = {
        arpt_dados: arptPayload,
        updated_at: agora,
      };
      if (exigeArpt !== undefined) {
        updatePayload.exige_arpt = Boolean(exigeArpt);
      }
      const { error } = await supabase
        .from('service_orders')
        .update(updatePayload)
        .eq('id', ticketId);
      if (error) throw new Error(error.message);
      emitRefresh('tickets');
      return;
    }

    const tickets = readStorage<Ticket[]>(KEYS.tickets, INITIAL_TICKETS);
    const idx = tickets.findIndex((t) => t.id === ticketId);
    if (idx === -1) return;
    tickets[idx].arptDados = arptPayload;
    if (exigeArpt !== undefined) {
      tickets[idx].exigeArpt = Boolean(exigeArpt);
    }
    tickets[idx].atualizadoEm = agora;
    writeStorage(KEYS.tickets, tickets, 'TICKETS_UPDATED');
    emitRefresh('tickets');
  },

  async setTicketRequiresArpt(ticketId: string, exigeArpt: boolean): Promise<void> {
    const agora = new Date().toISOString();
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase
        .from('service_orders')
        .update({ exige_arpt: Boolean(exigeArpt), updated_at: agora })
        .eq('id', ticketId);
      if (error) throw new Error(error.message);
      emitRefresh('tickets');
      return;
    }

    const tickets = readStorage<Ticket[]>(KEYS.tickets, INITIAL_TICKETS);
    const idx = tickets.findIndex((t) => t.id === ticketId);
    if (idx === -1) return;
    tickets[idx].exigeArpt = Boolean(exigeArpt);
    tickets[idx].atualizadoEm = agora;
    writeStorage(KEYS.tickets, tickets, 'TICKETS_UPDATED');
    emitRefresh('tickets');
  },

  async uploadUserAvatar(file: File, userId: string): Promise<string> {
    const { blob, dataUrl } = await compressImageFile(file, 320, 0.82);

    if (isSupabaseConfigured && supabase) {
      const path = `avatars/${userId}-${Date.now()}.jpg`;
      const { error } = await supabase.storage
        .from('os-photos')
        .upload(path, blob, { contentType: 'image/jpeg', upsert: true });
      if (error) throw new Error(`Falha ao enviar avatar: ${error.message}`);

      const { data } = supabase.storage.from('os-photos').getPublicUrl(path);
      return data.publicUrl;
    }

    return dataUrl;
  },

  // ===========================================================================
  // CRUD DE TIPOS DE RESÍDUO (COLETA DE RESÍDUOS)
  // ===========================================================================

  subscribeWasteTypes(callback: (items: WasteType[]) => void): () => void {
    if (isSupabaseConfigured && supabase) {
      const fetchWasteTypes = async () => {
        const { data, error } = await supabase!
          .from('waste_types')
          .select('*')
          .order('ordem', { ascending: true })
          .order('nome', { ascending: true });
        if (!error && data) {
          callback(
            data.map((w: any) => ({
              id: w.id,
              nome: w.nome,
              slug: w.slug,
              corHex: w.cor_hex,
              perigoso: Boolean(w.perigoso),
              ordem: Number(w.ordem ?? 10),
              ativo: Boolean(w.ativo),
            }))
          );
        }
      };
      fetchWasteTypes();
      const rt = supabase
        .channel('sigmanu_waste_types_rt')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'waste_types' }, fetchWasteTypes)
        .subscribe();
      const onLocalRefresh = () => fetchWasteTypes();
      window.addEventListener('sigmanu:refresh:wasteTypes', onLocalRefresh);
      return () => {
        supabase!.removeChannel(rt);
        window.removeEventListener('sigmanu:refresh:wasteTypes', onLocalRefresh);
      };
    }

    const loadSorted = () =>
      [...readStorage<WasteType[]>(KEYS.wasteTypes, DEFAULT_WASTE_TYPES)].sort(
        (a, b) => a.ordem - b.ordem || a.nome.localeCompare(b.nome, 'pt-BR')
      );
    callback(loadSorted());
    const onMessage = (event: MessageEvent) => {
      if (event.data?.type === 'WASTE_TYPES_UPDATED') {
        callback(loadSorted());
      }
    };
    const onLocalRefresh = () => callback(loadSorted());
    channel?.addEventListener('message', onMessage);
    window.addEventListener('sigmanu:refresh:wasteTypes', onLocalRefresh);
    return () => {
      channel?.removeEventListener('message', onMessage);
      window.removeEventListener('sigmanu:refresh:wasteTypes', onLocalRefresh);
    };
  },

  async createWasteType(input: {
    nome: string;
    corHex: string;
    perigoso?: boolean;
    ordem?: number;
  }): Promise<void> {
    const slug = input.nome
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');

    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.from('waste_types').insert({
        nome: input.nome.trim(),
        slug: `${slug}-${Date.now().toString().slice(-3)}`,
        cor_hex: input.corHex,
        perigoso: Boolean(input.perigoso),
        ordem: input.ordem ?? 10,
        ativo: true,
      });
      if (error) throw new Error(error.message);
      emitRefresh('wasteTypes');
      return;
    }

    const list = readStorage<WasteType[]>(KEYS.wasteTypes, DEFAULT_WASTE_TYPES);
    list.push({
      id: `res_${Date.now()}`,
      nome: input.nome.trim(),
      slug: `${slug}-${Date.now().toString().slice(-3)}`,
      corHex: input.corHex,
      perigoso: Boolean(input.perigoso),
      ordem: input.ordem ?? 10,
      ativo: true,
    });
    writeStorage(KEYS.wasteTypes, list, 'WASTE_TYPES_UPDATED');
    emitRefresh('wasteTypes');
  },

  async updateWasteType(id: string, patch: Partial<WasteType>): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      const payload: Record<string, unknown> = {};
      if (patch.nome !== undefined) payload.nome = patch.nome.trim();
      if (patch.corHex !== undefined) payload.cor_hex = patch.corHex;
      if (patch.perigoso !== undefined) payload.perigoso = Boolean(patch.perigoso);
      if (patch.ordem !== undefined) payload.ordem = patch.ordem;
      if (patch.ativo !== undefined) payload.ativo = Boolean(patch.ativo);
      const { error } = await supabase.from('waste_types').update(payload).eq('id', id);
      if (error) throw new Error(error.message);
      emitRefresh('wasteTypes');
      return;
    }

    const list = readStorage<WasteType[]>(KEYS.wasteTypes, DEFAULT_WASTE_TYPES);
    writeStorage(
      KEYS.wasteTypes,
      list.map((w) => (w.id === id ? { ...w, ...patch } : w)),
      'WASTE_TYPES_UPDATED'
    );
    emitRefresh('wasteTypes');
  },

  async deleteWasteType(id: string): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.from('waste_types').delete().eq('id', id);
      if (error) throw new Error(error.message);
      emitRefresh('wasteTypes');
      return;
    }

    const list = readStorage<WasteType[]>(KEYS.wasteTypes, DEFAULT_WASTE_TYPES);
    writeStorage(
      KEYS.wasteTypes,
      list.filter((w) => w.id !== id),
      'WASTE_TYPES_UPDATED'
    );
    emitRefresh('wasteTypes');
  },

  // ===========================================================================
  // CRUD DE USUÁRIOS (EQUIPE: SUPERVISOR, AUXILIAR, GESTÃO)
  // ===========================================================================

  subscribeTeamProfiles(callback: (users: UserProfile[]) => void): () => void {
    if (isSupabaseConfigured && supabase) {
      const fetchUsers = async () => {
        const { data, error } = await supabase!
          .from('profiles')
          .select('*, user_certifications(*, certifications(codigo, nome, exige_arpt))')
          .order('nome', { ascending: true });
        if (!error && data) {
          callback(data.map(mapProfileRow));
          return;
        }
        const { data: simpleData } = await supabase!
          .from('profiles')
          .select('*')
          .order('nome', { ascending: true });
        if (simpleData) {
          callback(simpleData.map(mapProfileRow));
        }
      };
      fetchUsers();
      const rt = supabase
        .channel('sigmanu_profiles_rt')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, fetchUsers)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'user_certifications' }, fetchUsers)
        .subscribe();
      const onLocalRefresh = () => fetchUsers();
      window.addEventListener('sigmanu:refresh:users', onLocalRefresh);
      return () => {
        supabase!.removeChannel(rt);
        window.removeEventListener('sigmanu:refresh:users', onLocalRefresh);
      };
    }

    callback(readStorage<UserProfile[]>(KEYS.users, DEFAULT_TEAM_PROFILES));
    const onMessage = (event: MessageEvent) => {
      if (event.data?.type === 'USERS_UPDATED') callback(event.data.payload);
    };
    const onLocalRefresh = () => callback(readStorage<UserProfile[]>(KEYS.users, DEFAULT_TEAM_PROFILES));
    channel?.addEventListener('message', onMessage);
    window.addEventListener('sigmanu:refresh:users', onLocalRefresh);
    return () => {
      channel?.removeEventListener('message', onMessage);
      window.removeEventListener('sigmanu:refresh:users', onLocalRefresh);
    };
  },

  async createTeamUser(input: {
    nome: string;
    username?: string;
    cargo?: string;
    email: string;
    nif: string;
    role: 'admin' | 'gestao' | 'supervisor' | 'auxiliar' | 'limpeza';
    setor?: string;
    especialidade?: string;
    password: string;
    podeAprovarEquipamento?: boolean;
    supervisorReserva?: boolean;
    avatarUrl?: string;
  }): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.rpc('admin_create_user', {
        p_nome: input.nome,
        p_username: input.username?.trim().toLowerCase() || null,
        p_cargo: input.cargo || null,
        p_email: input.email,
        p_nif: input.nif,
        p_role: input.role,
        p_setor: input.setor || null,
        p_especialidade: input.especialidade || null,
        p_password: input.password,
        p_pode_aprovar_equipamento: Boolean(input.podeAprovarEquipamento),
        p_supervisor_reserva: Boolean(input.supervisorReserva),
        p_avatar_url: input.avatarUrl || null,
      });
      if (error) throw new Error(error.message);
      emitRefresh('users');
      return;
    }

    const list = readStorage<UserProfile[]>(KEYS.users, DEFAULT_TEAM_PROFILES);
    list.push({
      uid: `usr_${Date.now()}`,
      nome: input.nome.trim(),
      username: input.username?.trim().toLowerCase() || undefined,
      cargo: input.cargo?.trim() || undefined,
      email: input.email.trim().toLowerCase(),
      nif: input.nif.trim(),
      role: input.role,
      setor: input.setor?.trim() || undefined,
      especialidade: input.especialidade?.trim() || undefined,
      podeAprovarEquipamento: Boolean(input.podeAprovarEquipamento),
      supervisorReserva: Boolean(input.supervisorReserva),
      avatarUrl: input.avatarUrl || undefined,
      certifications: [],
      ativo: true,
    });
    writeStorage(KEYS.users, list, 'USERS_UPDATED');
    emitRefresh('users');
  },

  async updateTeamUser(
    uid: string,
    input: {
      nome: string;
      username?: string;
      cargo?: string;
      nif: string;
      role: 'admin' | 'gestao' | 'supervisor' | 'auxiliar' | 'limpeza';
      setor?: string;
      especialidade?: string;
      ativo: boolean;
      newPassword?: string;
      podeAprovarEquipamento?: boolean;
      supervisorReserva?: boolean;
      avatarUrl?: string;
    }
  ): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.rpc('admin_update_user', {
        p_user_id: uid,
        p_nome: input.nome,
        p_username: input.username !== undefined ? input.username.trim().toLowerCase() : null,
        p_cargo: input.cargo || null,
        p_nif: input.nif,
        p_role: input.role,
        p_setor: input.setor || null,
        p_especialidade: input.especialidade || null,
        p_ativo: input.ativo,
        p_new_password: input.newPassword?.trim() || null,
        p_pode_aprovar_equipamento:
          input.podeAprovarEquipamento !== undefined ? Boolean(input.podeAprovarEquipamento) : null,
        p_supervisor_reserva:
          input.supervisorReserva !== undefined ? Boolean(input.supervisorReserva) : null,
        p_avatar_url: input.avatarUrl !== undefined ? input.avatarUrl || null : null,
      });
      if (error) throw new Error(error.message);
      emitRefresh('users');
      return;
    }

    const list = readStorage<UserProfile[]>(KEYS.users, DEFAULT_TEAM_PROFILES);
    writeStorage(
      KEYS.users,
      list.map((u) =>
        u.uid === uid
          ? {
              ...u,
              nome: input.nome.trim(),
              username: input.username !== undefined ? input.username.trim().toLowerCase() || undefined : u.username,
              cargo: input.cargo?.trim() || undefined,
              nif: input.nif.trim(),
              role: input.role,
              setor: input.setor?.trim() || undefined,
              especialidade: input.especialidade?.trim() || undefined,
              podeAprovarEquipamento:
                input.podeAprovarEquipamento !== undefined
                  ? Boolean(input.podeAprovarEquipamento)
                  : u.podeAprovarEquipamento,
              supervisorReserva:
                input.supervisorReserva !== undefined
                  ? Boolean(input.supervisorReserva)
                  : u.supervisorReserva,
              avatarUrl: input.avatarUrl !== undefined ? input.avatarUrl || undefined : u.avatarUrl,
              ativo: input.ativo,
            }
          : u
      ),
      'USERS_UPDATED'
    );
    emitRefresh('users');
  },

  async changeOwnPassword(currentPassword: string, newPassword: string): Promise<void> {
    const cleanNew = newPassword.trim();
    if (cleanNew.length < 3) {
      throw new Error('A nova senha deve ter pelo menos 3 caracteres.');
    }
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.rpc('change_own_password', {
        p_current_password: currentPassword,
        p_new_password: cleanNew,
      });
      if (error) throw new Error(error.message);
      return;
    }
  },

  // ===========================================================================
  // CRUD DE CARGOS (EXCLUSIVO DO ADMIN)
  // ===========================================================================

  subscribeRoleDefinitions(callback: (roles: RoleDefinition[]) => void): () => void {
    if (isSupabaseConfigured && supabase) {
      const fetchRoles = async () => {
        const { data, error } = await supabase!
          .from('role_definitions')
          .select('*')
          .order('hierarchy_level', { ascending: false });
        if (!error && data && data.length > 0) {
          callback(
            data.map((r: any) => ({
              code: r.code,
              displayName: r.display_name,
              description: r.description || undefined,
              corHex: r.cor_hex,
              hierarchyLevel: r.hierarchy_level,
              isSystem: Boolean(r.is_system),
              ativo: Boolean(r.ativo),
            }))
          );
        } else {
          callback(DEFAULT_ROLE_DEFINITIONS);
        }
      };
      fetchRoles();
      const rt = supabase
        .channel(`sigmanu_roles_rt_${Date.now()}`)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'role_definitions' }, fetchRoles)
        .subscribe();
      const onLocalRefresh = () => fetchRoles();
      window.addEventListener('sigmanu:refresh:roles', onLocalRefresh);
      return () => {
        supabase!.removeChannel(rt);
        window.removeEventListener('sigmanu:refresh:roles', onLocalRefresh);
      };
    }

    callback(readStorage<RoleDefinition[]>(KEYS.roles, DEFAULT_ROLE_DEFINITIONS));
    const onMessage = (event: MessageEvent) => {
      if (event.data?.type === 'ROLES_UPDATED') callback(event.data.payload);
    };
    channel?.addEventListener('message', onMessage);
    return () => channel?.removeEventListener('message', onMessage);
  },

  async updateRoleDefinition(code: string, patch: Partial<RoleDefinition>): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      const payload: Record<string, unknown> = {};
      if (patch.displayName !== undefined) payload.display_name = patch.displayName.trim();
      if (patch.description !== undefined) payload.description = patch.description.trim() || null;
      if (patch.corHex !== undefined) payload.cor_hex = patch.corHex;
      if (patch.hierarchyLevel !== undefined) payload.hierarchy_level = patch.hierarchyLevel;
      if (patch.ativo !== undefined) payload.ativo = patch.ativo;
      const { error } = await supabase.from('role_definitions').update(payload).eq('code', code);
      if (error) throw new Error(error.message);
      emitRefresh('roles');
      return;
    }

    const list = readStorage<RoleDefinition[]>(KEYS.roles, DEFAULT_ROLE_DEFINITIONS);
    writeStorage(KEYS.roles, list.map((r) => (r.code === code ? { ...r, ...patch } : r)), 'ROLES_UPDATED');
    emitRefresh('roles');
  },

  async createRoleDefinition(input: {
    code: string;
    displayName: string;
    description?: string;
    corHex: string;
    hierarchyLevel: number;
  }): Promise<void> {
    const normalizedCode = input.code
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9_]+/g, '_');

    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.from('role_definitions').insert({
        code: normalizedCode,
        display_name: input.displayName.trim(),
        description: input.description?.trim() || null,
        cor_hex: input.corHex,
        hierarchy_level: input.hierarchyLevel,
        is_system: false,
        ativo: true,
      });
      if (error) throw new Error(error.message);
      emitRefresh('roles');
      return;
    }

    const list = readStorage<RoleDefinition[]>(KEYS.roles, DEFAULT_ROLE_DEFINITIONS);
    list.push({
      code: normalizedCode,
      displayName: input.displayName.trim(),
      description: input.description?.trim(),
      corHex: input.corHex,
      hierarchyLevel: input.hierarchyLevel,
      isSystem: false,
      ativo: true,
    });
    writeStorage(KEYS.roles, list, 'ROLES_UPDATED');
    emitRefresh('roles');
  },

  // ===========================================================================
  // MÓDULO LIMPEZA (INÍCIO / FIM / CANCELAMENTO VIA QR CODE)
  // ===========================================================================

  subscribeCleaningLogs(callback: (logs: CleaningLog[]) => void): () => void {
    if (isSupabaseConfigured && supabase) {
      const fetchLogs = async () => {
        const { data, error } = await supabase!
          .from('cleaning_logs')
          .select('*')
          .order('iniciado_em', { ascending: false })
          .limit(300);
        if (!error && data) {
          callback(
            data.map((c: any) => ({
              id: c.id,
              environmentId: c.environment_id || undefined,
              environmentCodigo: c.environment_codigo,
              environmentNome: c.environment_nome,
              environmentBloco: c.environment_bloco,
              environmentSetor: c.environment_setor,
              profissionalId: c.profissional_id,
              profissionalNome: c.profissional_nome,
              profissionalNif: c.profissional_nif,
              status: c.status,
              iniciadoEm: c.iniciado_em,
              finalizadoEm: c.finalizado_em || undefined,
              canceladoEm: c.cancelado_em || undefined,
              motivoCancelamento: c.motivo_cancelamento || undefined,
              duracaoMinutos: c.duracao_minutos !== null ? Number(c.duracao_minutos) : undefined,
              observacao: c.observacao || undefined,
            }))
          );
        }
      };
      fetchLogs();
      const rt = supabase
        .channel(`sigmanu_cleanings_rt_${Date.now()}`)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'cleaning_logs' }, fetchLogs)
        .subscribe();
      const onLocalRefresh = () => fetchLogs();
      window.addEventListener('sigmanu:refresh:cleanings', onLocalRefresh);
      return () => {
        supabase!.removeChannel(rt);
        window.removeEventListener('sigmanu:refresh:cleanings', onLocalRefresh);
      };
    }

    callback(readStorage<CleaningLog[]>(KEYS.cleanings, []));
    const onMessage = (event: MessageEvent) => {
      if (event.data?.type === 'CLEANINGS_UPDATED') callback(event.data.payload);
    };
    const onLocalRefresh = () => {
      callback(readStorage<CleaningLog[]>(KEYS.cleanings, []));
    };
    channel?.addEventListener('message', onMessage);
    window.addEventListener('sigmanu:refresh:cleanings', onLocalRefresh);
    return () => {
      channel?.removeEventListener('message', onMessage);
      window.removeEventListener('sigmanu:refresh:cleanings', onLocalRefresh);
    };
  },

  async startCleaning(room: RoomEnvironment, user: UserProfile): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.from('cleaning_logs').insert({
        environment_id: room.id,
        environment_codigo: room.codigo,
        environment_nome: room.nome,
        environment_bloco: room.bloco,
        environment_setor: room.setor,
        profissional_id: user.uid,
        profissional_nome: user.nome,
        profissional_nif: user.nif,
        status: 'em_andamento',
      });
      if (error) throw new Error(error.message);
      emitRefresh('cleanings');
      return;
    }

    const list = readStorage<CleaningLog[]>(KEYS.cleanings, []);
    list.unshift({
      id: `cl_${Date.now()}`,
      environmentId: room.id,
      environmentCodigo: room.codigo,
      environmentNome: room.nome,
      environmentBloco: room.bloco,
      environmentSetor: room.setor,
      profissionalId: user.uid,
      profissionalNome: user.nome,
      profissionalNif: user.nif,
      status: 'em_andamento',
      iniciadoEm: new Date().toISOString(),
    });
    writeStorage(KEYS.cleanings, list, 'CLEANINGS_UPDATED');
    emitRefresh('cleanings');
  },

  async finishCleaning(cleaningId: string, observacao?: string): Promise<void> {
    const agora = new Date().toISOString();
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase
        .from('cleaning_logs')
        .update({
          status: 'concluida',
          finalizado_em: agora,
          observacao: observacao?.trim() || null,
        })
        .eq('id', cleaningId);
      if (error) throw new Error(error.message);
      emitRefresh('cleanings');
      return;
    }

    const list = readStorage<CleaningLog[]>(KEYS.cleanings, []);
    writeStorage(
      KEYS.cleanings,
      list.map((c) => {
        if (c.id !== cleaningId) return c;
        const durMin = Math.max(
          0.1,
          Math.round(((Date.now() - new Date(c.iniciadoEm).getTime()) / 60000) * 100) / 100
        );
        return {
          ...c,
          status: 'concluida',
          finalizadoEm: agora,
          duracaoMinutos: durMin,
          observacao: observacao?.trim() || undefined,
        };
      }),
      'CLEANINGS_UPDATED'
    );
    emitRefresh('cleanings');
  },

  async cancelCleaning(cleaningId: string, motivo?: string): Promise<void> {
    const agora = new Date().toISOString();
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase
        .from('cleaning_logs')
        .update({
          status: 'cancelada',
          cancelado_em: agora,
          motivo_cancelamento: motivo?.trim() || 'Cancelada antes da conclusão',
        })
        .eq('id', cleaningId);
      if (error) throw new Error(error.message);
      emitRefresh('cleanings');
      return;
    }

    const list = readStorage<CleaningLog[]>(KEYS.cleanings, []);
    writeStorage(
      KEYS.cleanings,
      list.map((c) =>
        c.id === cleaningId
          ? {
              ...c,
              status: 'cancelada',
              canceladoEm: agora,
              motivoCancelamento: motivo?.trim() || 'Cancelada antes da conclusão',
            }
          : c
      ),
      'CLEANINGS_UPDATED'
    );
    emitRefresh('cleanings');
  },

  // ===========================================================================
  // SUPABASE EDGE FUNCTIONS: WEB PUSH & E-MAIL
  // ===========================================================================

  async dispatchWebPush(payload: {
    targetRoles?: string[];
    targetProfileIds?: string[];
    excludeProfileId?: string;
    title: string;
    body: string;
    url?: string;
    ticketId?: string;
  }): Promise<void> {
    if (!isSupabaseConfigured || !supabase) return;
    try {
      await supabase.functions.invoke('send-web-push', { body: payload });
    } catch {
      console.info('[SIG-Manut] Edge Function send-web-push indisponível no momento.');
    }
  },

  /**
   * Envia push real de teste via Edge Function diretamente para o próprio usuário
   * (sem excludeProfileId).
   */
  async sendServerTestPush(profileId: string): Promise<{
    ok: boolean;
    sent: number;
    failed: number;
    totalTargets: number;
    message: string;
  }> {
    if (!isSupabaseConfigured || !supabase) {
      return {
        ok: false,
        sent: 0,
        failed: 0,
        totalTargets: 0,
        message: 'Push real do servidor requer conexão ativa com o Supabase.',
      };
    }

    try {
      const { data, error } = await supabase.functions.invoke('send-web-push', {
        body: {
          targetProfileIds: [profileId],
          title: 'SIG-Manut — Teste Push do Servidor',
          body: 'Notificação real recebida! Alertas em segundo plano ativos neste aparelho.',
          url: '/',
          tag: `sig-manut-server-test-${Date.now()}`,
        },
      });
      if (error) {
        return {
          ok: false,
          sent: 0,
          failed: 0,
          totalTargets: 0,
          message: error.message || 'Falha ao invocar send-web-push.',
        };
      }
      const sent = Number(data?.sent ?? 0);
      const failed = Number(data?.failed ?? 0);
      const totalTargets = Number(data?.totalTargets ?? 0);
      if (totalTargets === 0) {
        return {
          ok: false,
          sent,
          failed,
          totalTargets,
          message: 'Nenhum aparelho registrado para este perfil em push_subscriptions.',
        };
      }
      return {
        ok: sent > 0,
        sent,
        failed,
        totalTargets,
        message:
          sent > 0
            ? `Push enviado para ${sent} de ${totalTargets} aparelho(s)!`
            : `Falha ao entregar push (${failed} erro(s) em ${totalTargets} alvo(s)).`,
      };
    } catch (err: any) {
      return {
        ok: false,
        sent: 0,
        failed: 0,
        totalTargets: 0,
        message: err?.message || 'Erro ao acionar send-web-push.',
      };
    }
  },

  async dispatchOsEmail(
    evento: 'ABERTURA' | 'EXECUCAO_CONCLUIDA' | 'APROVADA',
    ticketId: string,
  ): Promise<{ ok: boolean; status?: string; message?: string }> {
    if (!isSupabaseConfigured || !supabase) {
      return { ok: false, status: 'offline', message: 'Modo demonstração local.' };
    }
    try {
      const { data, error } = await supabase.functions.invoke('send-os-email', {
        body: { evento, ticketId },
      });
      if (error) return { ok: false, status: 'error', message: error.message };
      return data || { ok: true };
    } catch (err: any) {
      return { ok: false, status: 'error', message: err?.message || 'Erro ao acionar send-os-email.' };
    }
  },

  async sendTestEmail(testEmail?: string): Promise<{ ok: boolean; status: string; message: string }> {
    if (!isSupabaseConfigured || !supabase) {
      return { ok: false, status: 'offline', message: 'Disponível apenas conectado ao Supabase.' };
    }
    try {
      const { data, error } = await supabase.functions.invoke('send-os-email', {
        body: { evento: 'TESTE', testEmail },
      });
      if (error) return { ok: false, status: 'error', message: error.message };
      return {
        ok: Boolean(data?.ok),
        status: String(data?.status || 'ok'),
        message: String(data?.message || data?.error || 'Solicitação processada.'),
      };
    } catch (err: any) {
      return { ok: false, status: 'error', message: err?.message || 'Edge Function indisponível.' };
    }
  },

  async loadSettingsFromSupabase(): Promise<NotificationSettings> {
    const fallback = this.getSettings();
    if (!isSupabaseConfigured || !supabase) return fallback;
    try {
      const { data, error } = await supabase
        .from('notification_settings')
        .select('*')
        .eq('id', 1)
        .maybeSingle();
      if (!error && data) {
        const mapped: NotificationSettings = {
          emailsGestao: Array.isArray(data.emails_gestao) ? data.emails_gestao : [],
          emailsSupervisores: Array.isArray(data.emails_supervisores) ? data.emails_supervisores : [],
          enviarNaAbertura: Boolean(data.enviar_na_abertura),
          enviarAoFinalizar: Boolean(data.enviar_ao_finalizar),
          notificarAuxiliaresNaDesignacao: Boolean(data.notificar_auxiliares_na_designacao),
        };
        localStorage.setItem(KEYS.settings, JSON.stringify(mapped));
        return mapped;
      }
    } catch {
      // ignora
    }
    return fallback;
  },

  async getEmailDispatchLogs(): Promise<EmailDispatchLog[]> {
    if (!isSupabaseConfigured || !supabase) return [];
    const { data, error } = await supabase
      .from('email_dispatch_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(12);
    if (error || !data) return [];
    return data.map((row: any) => ({
      id: row.id,
      serviceOrderId: row.service_order_id || undefined,
      evento: row.evento,
      destinatarios: Array.isArray(row.destinatarios) ? row.destinatarios : [],
      assunto: row.assunto,
      status: row.status,
      provider: row.provider || undefined,
      detalhe: row.detalhe || undefined,
      criadoEm: row.created_at,
    }));
  },

  getSettings(): NotificationSettings {
    return readStorage<NotificationSettings>(KEYS.settings, INITIAL_SETTINGS);
  },

  async saveSettings(settings: NotificationSettings): Promise<{ ok: boolean; error?: string }> {
    localStorage.setItem(KEYS.settings, JSON.stringify(settings));
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.from('notification_settings').upsert({
        id: 1,
        emails_gestao: settings.emailsGestao,
        emails_supervisores: settings.emailsSupervisores,
        enviar_na_abertura: settings.enviarNaAbertura,
        enviar_ao_finalizar: settings.enviarAoFinalizar,
        notificar_auxiliares_na_designacao: settings.notificarAuxiliaresNaDesignacao,
      });
      if (error) {
        return { ok: false, error: error.message };
      }
    }
    return { ok: true };
  },

  // ===========================================================================
  // MODO APRESENTAÇÃO: RESET E SEED EXECUTIVO (EXCLUSIVO ADMIN AUTORIZADO)
  // ===========================================================================

  async resetOperationalData(): Promise<{
    deletedOrders: number;
    deletedCleanings: number;
    message: string;
  }> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.rpc('admin_reset_demo_data');
      if (error) throw new Error(error.message || 'Falha ao zerar dados operacionais.');
      emitRefresh('tickets');
      emitRefresh('cleanings');
      emitRefresh('notifications');
      return {
        deletedOrders: Number(data?.deleted_orders ?? 0),
        deletedCleanings: Number(data?.deleted_cleanings ?? 0),
        message: String(data?.message || 'Banco zerado com sucesso!'),
      };
    }

    const deletedOrders = readStorage<Ticket[]>(KEYS.tickets, INITIAL_TICKETS).length;
    const deletedCleanings = readStorage<CleaningLog[]>(KEYS.cleanings, []).length;
    writeStorage(KEYS.tickets, [], 'TICKETS_UPDATED');
    writeStorage(KEYS.cleanings, [], 'CLEANINGS_UPDATED');
    writeStorage(KEYS.notifications, [], 'NOTIFICATIONS_UPDATED');
    emitRefresh('tickets');
    emitRefresh('cleanings');
    emitRefresh('notifications');

    return {
      deletedOrders,
      deletedCleanings,
      message: `Banco zerado com sucesso! ${deletedOrders} O.S. e ${deletedCleanings} registro(s) de limpeza removidos. Numeração reiniciada em 0001.`,
    };
  },

  async seedDemoPresentationData(): Promise<{
    insertedOrders: number;
    insertedCleanings: number;
    message: string;
  }> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.rpc('admin_seed_demo_data');
      if (error) throw new Error(error.message || 'Falha ao inserir dados de exemplo.');
      emitRefresh('tickets');
      emitRefresh('cleanings');
      emitRefresh('notifications');
      return {
        insertedOrders: Number(data?.inserted_orders ?? 0),
        insertedCleanings: Number(data?.inserted_cleanings ?? 0),
        message: String(data?.message || 'Dados de exemplo inseridos com sucesso!'),
      };
    }

    // Fallback local: gera pacote executivo equivalente ao da migration 010
    const rooms = readStorage<RoomEnvironment[]>(KEYS.rooms, INITIAL_ROOMS).filter((r) => r.ativo !== false);
    const roomPool = rooms.length > 0 ? rooms : INITIAL_ROOMS;
    const mobileRoom = roomPool.find((r) => r.isUnidadeMovel) || roomPool[0];
    const users = readStorage<UserProfile[]>(KEYS.users, DEFAULT_TEAM_PROFILES).filter((u) => u.ativo !== false);
    const auxPool = users.filter((u) => u.role === 'auxiliar');
    const techPool = auxPool.length > 0 ? auxPool : DEFAULT_TEAM_PROFILES;
    const limpPool = users.filter((u) => u.role === 'limpeza');
    const cleanActorPool = limpPool.length > 0 ? limpPool : [{ uid: 'limp_01', nome: 'Equipe Limpeza 01', nif: '40001' }];
    const cleanRoomPool = roomPool.length >= 4 ? roomPool.slice(0, roomPool.length - 1) : roomPool;
    const nowMs = Date.now();
    const year = new Date().getFullYear();
    const agoIso = (days: number, hours = 0, mins = 0) =>
      new Date(nowMs - days * 86_400_000 - hours * 3_600_000 - mins * 60_000).toISOString();
    const dayStr = (iso: string) => iso.split('T')[0];

    const specs: Array<{
      categoria: OsCategory;
      finalidade: FinalidadeServico;
      prioridade: Prioridade;
      status: TicketStatus;
      daysAgo: number;
      solNome: string;
      solEmail: string;
      descricao: string;
      necessidade?: string;
      etiquetas: string[];
      residuosTipos?: string[];
      equipamento?: { nome: string; patrimonio: string };
      tipoAtendimento?: TipoAtendimento;
      hIni?: string;
      hFim?: string;
      relato?: string;
      evalStatus?: 'APROVADO' | 'PENDENCIAS';
      evalObs?: string;
      material?: Omit<MaterialItem, 'id'>;
    }> = [
      { categoria: 'PREDIAL', finalidade: 'CORRETIVA', prioridade: 'ALTA', status: 'novo', daysAgo: 1, solNome: 'Docente Demo (Automação)', solEmail: 'docente.automacao.exemplo@sp.senai.br', descricao: 'Infiltração próxima ao quadro de distribuição da parede oeste após chuva forte.', etiquetas: ['Elétrica', 'Risco de Segurança'] },
      { categoria: 'EQUIPAMENTO', finalidade: 'PREVENTIVA', prioridade: 'MEDIA', status: 'planejado', daysAgo: 3, equipamento: { nome: 'Torno CNC Romi GL240', patrimonio: 'PAT-40821' }, solNome: 'Docente Demo (Usinagem)', solEmail: 'docente.usinagem.exemplo@sp.senai.br', descricao: 'Revisão preventiva de lubrificação automática e limpeza do trocador de calor.', necessidade: 'Agendado fora do horário das turmas.', etiquetas: ['Preventiva Programada', 'Equipamento Crítico'] },
      { categoria: 'UNIDADE_MOVEL', finalidade: 'CORRETIVA', prioridade: 'URGENTE', status: 'em_execucao', daysAgo: 4, solNome: 'Instrutor Demo (Unidades Móveis)', solEmail: 'instrutor.um.exemplo@sp.senai.br', descricao: 'Tomada industrial trifásica 380V com folga e 2 luminárias LED piscando na cabine.', necessidade: 'Substituição do plugue industrial e reatores LED.', etiquetas: ['Elétrica', 'Parada de Aula'], hIni: '08:00', hFim: '10:30', material: { descricao: 'Plugue Industrial 3P+T 32A 380V', quantidade: 1, statusCompra: 'COMPRADO' } },
      { categoria: 'PREDIAL', finalidade: 'CORRETIVA', prioridade: 'MEDIA', status: 'aguardando_material', daysAgo: 7, solNome: 'Coordenação Demo (Bloco B)', solEmail: 'coordenacao.b.exemplo@sp.senai.br', descricao: 'Fechadura antipânico da porta de acesso ao pátio travando ao fechar.', necessidade: 'Troca do cilindro e mola aérea hidráulica.', etiquetas: ['Predial / Estrutural', 'Aguardando Compra'], hIni: '13:30', hFim: '15:00', material: { descricao: 'Mola aérea hidráulica 80kg', quantidade: 1, statusCompra: 'EM_COTACAO' } },
      { categoria: 'EQUIPAMENTO', finalidade: 'CORRETIVA', prioridade: 'ALTA', status: 'aguardando_material', daysAgo: 9, equipamento: { nome: 'Centro de Usinagem Vertical', patrimonio: 'PAT-41209' }, tipoAtendimento: 'EXTERNO', solNome: 'Docente Demo (CNC)', solEmail: 'docente.cnc.exemplo@sp.senai.br', descricao: 'Sensor indutivo de fim de curso do eixo X com leitura intermitente.', necessidade: 'Substituição do sensor PNP M12.', etiquetas: ['Equipamento Crítico', 'Aguardando Compra'], hIni: '09:00', hFim: '10:15', material: { descricao: 'Sensor indutivo M12 PNP NA', quantidade: 2, statusCompra: 'SOLICITADO' } },
      { categoria: 'PREDIAL', finalidade: 'MELHORIA', prioridade: 'MEDIA', status: 'aguardando_aprovacao', daysAgo: 11, solNome: 'Coordenação Demo (Pedagógica)', solEmail: 'coordenacao.ped.exemplo@sp.senai.br', descricao: 'Instalação de 4 pontos de tomada 20A na bancada auxiliar da sala dos docentes.', necessidade: 'Adequação NBR 5410.', etiquetas: ['Elétrica'], hIni: '08:00', hFim: '11:30', relato: 'Infraestrutura de eletrodutos concluída e tomadas testadas sob carga.', material: { descricao: 'Conjunto tomada 20A padrão NBR', quantidade: 4, statusCompra: 'UTILIZADO' } },
      { categoria: 'PREDIAL', finalidade: 'CORRETIVA', prioridade: 'MEDIA', status: 'finalizado', daysAgo: 16, solNome: 'Docente Demo (Eletroeletrônica)', solEmail: 'docente.eletro.exemplo@sp.senai.br', descricao: 'Vazamento contínuo na torneira da pia de apoio do laboratório.', necessidade: 'Troca de reparo cerâmico.', etiquetas: ['Hidráulica'], hIni: '14:00', hFim: '15:15', relato: 'Reparo substituído, vedação testada e bancada higienizada.', evalStatus: 'APROVADO', evalObs: 'Serviço conferido e sem vazamentos.', material: { descricao: 'Reparo MVS 1/4 de volta', quantidade: 1, statusCompra: 'UTILIZADO' } },
      { categoria: 'PREDIAL', finalidade: 'PREVENTIVA', prioridade: 'BAIXA', status: 'finalizado', daysAgo: 34, solNome: 'Supervisor Demo (Predial)', solEmail: 'predial.exemplo@sp.senai.br', descricao: 'Limpeza de calhas e verificação de rufos na cobertura do bloco principal.', necessidade: 'Manutenção preventiva trimestral.', etiquetas: ['Predial / Estrutural', 'Preventiva Programada'], hIni: '07:30', hFim: '11:00', relato: 'Calhas desobstruídas e vazão normalizada.', evalStatus: 'APROVADO', evalObs: 'Área inspecionada e liberada.' },
      { categoria: 'PREDIAL', finalidade: 'PREDITIVA', prioridade: 'MEDIA', status: 'finalizado', daysAgo: 41, solNome: 'Docente Demo (Elétrica)', solEmail: 'docente.eletrica.exemplo@sp.senai.br', descricao: 'Termografia preventiva nos quadros gerais de baixa tensão (QGBT).', necessidade: 'Identificar pontos quentes.', etiquetas: ['Elétrica', 'Preventiva Programada'], hIni: '13:00', hFim: '16:00', relato: 'Termografia executada; realizado reaperto em dois bornes do circuito 4.', evalStatus: 'APROVADO', evalObs: 'Relatório térmico arquivado.' },
      { categoria: 'EQUIPAMENTO', finalidade: 'PREVENTIVA', prioridade: 'BAIXA', status: 'finalizado', daysAgo: 19, equipamento: { nome: 'Ar-Condicionado Split 24.000 BTUs', patrimonio: 'PAT-31904' }, solNome: 'Docente Demo (TI)', solEmail: 'docente.ti.exemplo@sp.senai.br', descricao: 'Higienização preventiva de filtros, serpentina e bandeja de drenagem.', necessidade: 'Rotina semestral.', etiquetas: ['Climatização', 'Preventiva Programada'], hIni: '08:00', hFim: '10:00', relato: 'Filtros higienizados e temperatura estabilizada em 22°C.', evalStatus: 'APROVADO', evalObs: 'Climatização operando normalmente.', material: { descricao: 'Bactericida spray para serpentina', quantidade: 1, statusCompra: 'UTILIZADO' } },
      { categoria: 'EQUIPAMENTO', finalidade: 'CORRETIVA', prioridade: 'ALTA', status: 'finalizado', daysAgo: 38, equipamento: { nome: 'Compressor de Ar Parafuso 15HP', patrimonio: 'PAT-29811' }, solNome: 'Instrutor Demo (Manutenção)', solEmail: 'instrutor.manut.exemplo@sp.senai.br', descricao: 'Queda de pressão na linha pneumática durante aulas simultâneas.', necessidade: 'Troca do elemento separador e filtro.', etiquetas: ['Equipamento Crítico'], hIni: '09:00', hFim: '12:30', relato: 'Elemento filtrante substituído; pressão estabilizada em 8 bar.', evalStatus: 'APROVADO', evalObs: 'Teste de estanqueidade aprovado.', material: { descricao: 'Kit filtro de ar e separador', quantidade: 1, statusCompra: 'UTILIZADO' } },
      { categoria: 'UNIDADE_MOVEL', finalidade: 'PREVENTIVA', prioridade: 'MEDIA', status: 'finalizado', daysAgo: 14, solNome: 'Instrutor Demo (Unidades Móveis)', solEmail: 'instrutor.um2.exemplo@sp.senai.br', descricao: 'Checklist elétrico e revisão do sistema de aterramento antes de viagem.', necessidade: 'Validação pré-deslocamento.', etiquetas: ['Elétrica', 'Preventiva Programada'], hIni: '08:30', hFim: '11:00', relato: 'Continuidade do aterramento validada e cabos inspecionados.', evalStatus: 'APROVADO', evalObs: 'Unidade Móvel liberada.' },
      { categoria: 'UNIDADE_MOVEL', finalidade: 'CORRETIVA', prioridade: 'EMERGENCIA', status: 'finalizado', daysAgo: 43, solNome: 'Coordenação Demo (Unidades Móveis)', solEmail: 'coord.um.exemplo@sp.senai.br', descricao: 'Disjuntor geral desarmando com máquina de solda MIG ligada.', necessidade: 'Substituição imediata do disjuntor.', etiquetas: ['Elétrica', 'Risco de Segurança', 'Parada de Aula'], hIni: '13:00', hFim: '16:30', relato: 'Disjuntor tripolar 63A substituído e circuito balanceado.', evalStatus: 'APROVADO', evalObs: 'Testado com 2 máquinas.', material: { descricao: 'Disjuntor Tripolar DIN 63A Curva C', quantidade: 1, statusCompra: 'UTILIZADO' } },
      { categoria: 'EQUIPAMENTO', finalidade: 'CORRETIVA', prioridade: 'MEDIA', status: 'reprovado', daysAgo: 18, equipamento: { nome: 'Retífica Plana Tangencial', patrimonio: 'PAT-33450' }, solNome: 'Docente Demo (Ferramentaria)', solEmail: 'docente.ferr.exemplo@sp.senai.br', descricao: 'Ruído anormal no mancal da bomba de fluido refrigerante.', necessidade: 'Lubrificação e alinhamento.', etiquetas: ['Equipamento Crítico'], hIni: '10:00', hFim: '11:30', relato: 'Realizado ajuste de alinhamento e limpeza do reservatório.', evalStatus: 'PENDENCIAS', evalObs: 'Ruído persistiu sob carga máxima; substituir rolamento e reenviar foto.' },
      { categoria: 'COLETA_RESIDUOS', finalidade: 'COLETA', prioridade: 'MEDIA', status: 'novo', daysAgo: 2, solNome: 'Instrutor Demo (Oficina)', solEmail: 'instrutor.oficina.exemplo@sp.senai.br', descricao: 'Aparas de cobre e sobras de fios separadas na caçamba azul.', etiquetas: [], residuosTipos: ['Cobre', 'Fios de cobre'] },
      { categoria: 'COLETA_RESIDUOS', finalidade: 'COLETA', prioridade: 'BAIXA', status: 'planejado', daysAgo: 5, solNome: 'Docente Demo (Usinagem)', solEmail: 'docente.cavaco.exemplo@sp.senai.br', descricao: 'Recipientes cheios de cavaco de latão e bronze.', necessidade: 'Coleta programada na rota da tarde.', etiquetas: [], residuosTipos: ['Latão', 'Bronze'] },
      { categoria: 'COLETA_RESIDUOS', finalidade: 'COLETA', prioridade: 'URGENTE', status: 'em_execucao', daysAgo: 8, solNome: 'Instrutor Demo (Soldagem)', solEmail: 'instrutor.solda.exemplo@sp.senai.br', descricao: 'Estopas contaminadas com óleo e EPIs de couro desgastados para descarte.', necessidade: 'Utilizar luva nitrílica e tambor homologado.', etiquetas: [], residuosTipos: ['Resíduos contaminados e perigosos', 'Avental e luva de couro'], hIni: '09:00', hFim: '09:45' },
      { categoria: 'COLETA_RESIDUOS', finalidade: 'COLETA', prioridade: 'MEDIA', status: 'aguardando_aprovacao', daysAgo: 12, solNome: 'Docente Demo (Metalmecânica)', solEmail: 'docente.metal.exemplo@sp.senai.br', descricao: '', necessidade: 'Retirada das caixas identificadas junto ao almoxarifado.', etiquetas: [], residuosTipos: ['Alumínio', 'Aço carbono'], hIni: '14:00', hFim: '14:40', relato: 'Resíduos metálicos coletados e segregados na central de reciclagem.' },
      { categoria: 'COLETA_RESIDUOS', finalidade: 'COLETA', prioridade: 'MEDIA', status: 'finalizado', daysAgo: 22, solNome: 'Instrutor Demo (Solda)', solEmail: 'instrutor.solda2.exemplo@sp.senai.br', descricao: 'Descarte de consumíveis gastos das cabines de solda e corte.', necessidade: 'Remoção semanal dos coletores.', etiquetas: [], residuosTipos: ['Ponta de eletrodo', 'Disco de corte'], hIni: '15:00', hFim: '15:45', relato: 'Coletores esvaziados e material acondicionado no abrigo externo.', evalStatus: 'APROVADO', evalObs: 'Coleta conferida e área liberada.' },
      { categoria: 'COLETA_RESIDUOS', finalidade: 'COLETA', prioridade: 'ALTA', status: 'finalizado', daysAgo: 36, solNome: 'Docente Demo (Usinagem)', solEmail: 'docente.cnc2.exemplo@sp.senai.br', descricao: 'Recipientes com óleo solúvel contaminado e aparas de cobre oxidadas.', necessidade: 'Segregação prioritária por periculosidade.', etiquetas: [], residuosTipos: ['Resíduos contaminados e perigosos', 'Cobre'], hIni: '10:00', hFim: '11:00', relato: 'Acondicionamento concluído conforme procedimento ambiental.', evalStatus: 'APROVADO', evalObs: 'Destinação controlada validada.' },
    ];

    const demoTickets: Ticket[] = specs.map((s, idx) => {
      const num = idx + 1;
      const room = s.categoria === 'UNIDADE_MOVEL' ? mobileRoom : roomPool[idx % roomPool.length];
      const tech = techPool[idx % techPool.length];
      const created = agoIso(s.daysAgo, (num % 6) + 1);
      const concluded = ['aguardando_aprovacao', 'finalizado', 'reprovado'].includes(s.status)
        ? agoIso(Math.max(0, s.daysAgo - 1), 2)
        : undefined;
      const approved = s.status === 'finalizado' ? agoIso(Math.max(0, s.daysAgo - 1), 0) : undefined;
      const workLogs: WorkLog[] =
        s.hIni && s.hFim
          ? [
              {
                id: `wl_seed_${num}`,
                ticketId: `os-seed-${String(num).padStart(4, '0')}`,
                auxiliarUid: tech.uid,
                auxiliarNome: tech.nome,
                dataExecucao: dayStr(created),
                horaInicio: s.hIni,
                horaTermino: s.hFim,
                horasTrabalhadas: calcHours(s.hIni, s.hFim),
                observacao: s.categoria === 'COLETA_RESIDUOS' ? 'Coleta e segregação de resíduos.' : 'Execução técnica registrada.',
              },
            ]
          : [];

      return {
        id: `os-seed-${String(num).padStart(4, '0')}`,
        numeroOS: `FR.7.94-36/${year}-${String(num).padStart(4, '0')}`,
        categoria: s.categoria,
        equipamento: s.equipamento,
        tipoAtendimento: s.tipoAtendimento || 'INTERNO',
        finalidade: s.finalidade,
        prioridade: s.prioridade,
        status: s.status,
        etiquetas: s.etiquetas,
        residuosTipos: s.residuosTipos || [],
        necessidadeAvaliada: s.necessidade,
        solicitante: {
          nome: s.solNome,
          nif: String(48000 + num),
          email: s.solEmail,
        },
        ambiente: {
          localId: room.id,
          codigo: room.codigo,
          localNome: room.nome,
          bloco: room.bloco,
          setor: room.setor,
          isUnidadeMovel: room.isUnidadeMovel,
        },
        descricao: s.descricao,
        fotosAvaria: [],
        planejamento:
          s.status !== 'novo'
            ? {
                dataPlanejada: dayStr(created),
                tempoEstimadoHoras: Number((1 + (num % 4) * 0.5).toFixed(2)),
                atribuidoPor: 'Supervisor de Manutenção',
                triadoEm: created,
              }
            : undefined,
        tecnicosDesignados:
          s.status !== 'novo'
            ? [{ uid: tech.uid, nome: tech.nome, nif: tech.nif }]
            : [],
        materiais: s.material ? [{ id: `mat_seed_${num}`, ...s.material }] : [],
        workLogs,
        totalHHT: sumHHT(workLogs),
        execucao:
          s.status === 'em_execucao' || s.relato || concluded
            ? {
                dataInicio: created,
                dataConclusao: concluded,
                relatoTecnico: s.relato,
                fotosConclusao: [],
                emAndamentoDesde: s.status === 'em_execucao' ? agoIso(0, 0, 20 + num) : undefined,
                iniciadoPorUid: s.status === 'em_execucao' ? tech.uid : undefined,
                iniciadoPorNome: s.status === 'em_execucao' ? tech.nome : undefined,
              }
            : undefined,
        avaliacao:
          s.evalStatus && (approved || concluded)
            ? {
                status: s.evalStatus,
                observacoes: s.evalObs,
                validadoPor: {
                  uid: 'sup_01',
                  nome: 'Supervisor de Manutenção',
                  nif: '10002',
                  email: 'manutencao.ourinhos@sp.senai.br',
                  validadoEm: approved || concluded || created,
                },
              }
            : undefined,
        notificacao: {
          emailAberturaEnviado: true,
          emailEnviadoSolicitante: s.status === 'finalizado',
          emailEnviadoDirecao: s.status === 'finalizado',
          enviadoEm: approved,
        },
        criadoEm: created,
        atualizadoEm: approved || concluded || created,
      };
    });

    const demoCleanings: CleaningLog[] = Array.from({ length: 16 }, (_, idx) => {
      const n = idx + 1;
      const room = cleanRoomPool[idx % cleanRoomPool.length];
      const actor = cleanActorPool[idx % cleanActorPool.length];
      if (n <= 12) {
        const durMin = 15 + ((n * 7) % 31);
        const startMs = nowMs - ((n * 3 - 2) * 86_400_000 + (2 + (n % 5)) * 3_600_000);
        return {
          id: `cl-seed-${String(n).padStart(2, '0')}`,
          environmentId: room.id,
          environmentCodigo: room.codigo,
          environmentNome: room.nome,
          environmentBloco: room.bloco,
          environmentSetor: room.setor,
          profissionalId: actor.uid,
          profissionalNome: actor.nome,
          profissionalNif: actor.nif,
          status: 'concluida',
          iniciadoEm: new Date(startMs).toISOString(),
          finalizadoEm: new Date(startMs + durMin * 60_000).toISOString(),
          duracaoMinutos: durMin,
          observacao: 'Higienização completa de bancadas, pisos e coletores.',
        };
      }
      if (n <= 14) {
        return {
          id: `cl-seed-${String(n).padStart(2, '0')}`,
          environmentId: room.id,
          environmentCodigo: room.codigo,
          environmentNome: room.nome,
          environmentBloco: room.bloco,
          environmentSetor: room.setor,
          profissionalId: actor.uid,
          profissionalNome: actor.nome,
          profissionalNif: actor.nif,
          status: 'em_andamento',
          iniciadoEm: agoIso(0, 0, n === 13 ? 14 : 29),
          observacao: 'Limpeza em andamento (Modo Apresentação).',
        };
      }
      const cancelStartMs = nowMs - ((n === 15 ? 4 : 17) * 86_400_000 + 3 * 3_600_000);
      return {
        id: `cl-seed-${String(n).padStart(2, '0')}`,
        environmentId: room.id,
        environmentCodigo: room.codigo,
        environmentNome: room.nome,
        environmentBloco: room.bloco,
        environmentSetor: room.setor,
        profissionalId: actor.uid,
        profissionalNome: actor.nome,
        profissionalNif: actor.nif,
        status: 'cancelada',
        iniciadoEm: new Date(cancelStartMs).toISOString(),
        canceladoEm: new Date(cancelStartMs + 8 * 60_000).toISOString(),
        motivoCancelamento: n === 15 ? 'Ambiente em uso por aula prática.' : 'Reagendada pela coordenação pedagógica.',
      };
    });

    const demoNotifications: InAppNotification[] = [
      {
        id: 'notif-seed-01',
        ticketId: 'os-seed-0017',
        targetRole: 'supervisor',
        titulo: 'Nova Coleta de Resíduos (Perigoso)',
        mensagem: 'Resíduos contaminados e perigosos, Avental e luva de couro aguardando conclusão.',
        tipo: 'ABERTURA',
        lida: false,
        criadoEm: agoIso(0, 0, 25),
      },
      {
        id: 'notif-seed-02',
        ticketId: 'os-seed-0006',
        targetRole: 'supervisor',
        titulo: 'Execução concluída — Aguardando aprovação',
        mensagem: 'Instalação de tomadas concluída e enviada para conferência da Supervisão.',
        tipo: 'EXECUCAO',
        lida: false,
        criadoEm: agoIso(0, 2),
      },
      {
        id: 'notif-seed-03',
        ticketId: 'os-seed-0007',
        targetRole: 'gestao',
        titulo: 'O.S. Aprovada pela Supervisão',
        mensagem: 'Reparo hidráulico finalizado e aprovado com evidência fotográfica.',
        tipo: 'APROVACAO',
        lida: true,
        criadoEm: agoIso(1),
      },
    ];

    writeStorage(KEYS.tickets, demoTickets, 'TICKETS_UPDATED');
    writeStorage(KEYS.cleanings, demoCleanings, 'CLEANINGS_UPDATED');
    writeStorage(KEYS.notifications, demoNotifications, 'NOTIFICATIONS_UPDATED');
    emitRefresh('tickets');
    emitRefresh('cleanings');
    emitRefresh('notifications');

    return {
      insertedOrders: demoTickets.length,
      insertedCleanings: demoCleanings.length,
      message: `Dados de exemplo inseridos! ${demoTickets.length} O.S. e ${demoCleanings.length} registro(s) de limpeza carregados.`,
    };
  },

  // ===========================================================================
  // AUDITORIA OPERACIONAL 360° (SIG-MANUT v4.2.0)
  // ===========================================================================

  async logOperationalEvent(input: {
    acao: string;
    modulo?: AuditModule;
    entidade?: string;
    entidadeId?: string;
    entidadeLabel?: string;
    serviceOrderId?: string;
    severidade?: AuditSeverity;
    detalhes?: Record<string, unknown>;
  }): Promise<void> {
    const modulo: AuditModule = input.modulo ?? 'SISTEMA';
    const entidade = input.entidade ?? 'system';
    const severidade: AuditSeverity = input.severidade ?? 'INFO';
    const detalhes = input.detalhes ?? {};

    if (!isSupabaseConfigured || !supabase) {
      appendDemoAuditLog({
        ticketId: input.serviceOrderId || undefined,
        actorNome: String(detalhes.actorNome ?? 'Usuário Demo'),
        actorRole: String(detalhes.actorRole ?? 'admin'),
        modulo,
        entidade,
        entidadeId: input.entidadeId || undefined,
        entidadeLabel: input.entidadeLabel || undefined,
        operacao: 'ACTION',
        severidade,
        acao: input.acao,
        detalhes,
        origem: 'app',
      });
      return;
    }

    try {
      await supabase.rpc('log_operational_event', {
        p_acao: input.acao,
        p_modulo: modulo,
        p_entidade: entidade,
        p_entidade_id: input.entidadeId ?? null,
        p_entidade_label: input.entidadeLabel ?? null,
        p_service_order_id: input.serviceOrderId ?? null,
        p_severidade: severidade,
        p_detalhes: detalhes,
      });
    } catch {
      // Auditoria não deve interromper o fluxo operacional
    }
  },

  async queryAuditLogs(filters: AuditLogFilters): Promise<AuditLogQueryResult> {
    const pSearch = normalizeFilterText(filters.search);
    const pModulo =
      filters.modulo && filters.modulo !== 'TODOS' ? filters.modulo : null;
    const pOperacao =
      filters.operacao && filters.operacao !== 'TODAS' ? filters.operacao : null;
    const pSeveridade =
      filters.severidade && filters.severidade !== 'TODAS' ? filters.severidade : null;
    const pActorId = normalizeFilterText(filters.actorId);
    const pDateFrom = normalizeAuditDateBoundary(filters.dateFrom, false);
    const pDateTo = normalizeAuditDateBoundary(filters.dateTo, true);
    const pLimit = Math.max(1, Math.min(2000, filters.limit ?? 50));
    const pOffset = Math.max(0, filters.offset ?? 0);

    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.rpc('list_audit_logs', {
        p_search: pSearch,
        p_modulo: pModulo,
        p_operacao: pOperacao,
        p_severidade: pSeveridade,
        p_actor_id: pActorId,
        p_date_from: pDateFrom,
        p_date_to: pDateTo,
        p_limit: pLimit,
        p_offset: pOffset,
      });

      if (error) {
        throw new Error(error.message);
      }

      const rawItems = Array.isArray(data?.items) ? data.items : [];
      const items = rawItems.map(mapAuditLogRow);
      const rawStats = data?.stats ?? {};
      const stats: AuditLogStats = {
        totalPeriodo: Number(rawStats.total_periodo ?? rawStats.totalPeriodo ?? 0),
        criticos: Number(rawStats.criticos ?? 0),
        alertas: Number(rawStats.alertas ?? 0),
        atoresUnicos: Number(rawStats.atores_unicos ?? rawStats.atoresUnicos ?? 0),
        porModulo:
          (rawStats.por_modulo ?? rawStats.porModulo) &&
          typeof (rawStats.por_modulo ?? rawStats.porModulo) === 'object'
            ? ((rawStats.por_modulo ?? rawStats.porModulo) as Record<string, number>)
            : {},
      };

      return {
        items,
        total: Number(data?.total ?? items.length),
        stats,
      };
    }

    const searchLower = pSearch?.toLowerCase() ?? null;
    const fromMs = pDateFrom ? new Date(pDateFrom).getTime() : null;
    const toMs = pDateTo ? new Date(pDateTo).getTime() : null;

    const filtered = readDemoAuditLogs().filter((entry) => {
      if (pModulo && entry.modulo !== pModulo) return false;
      if (pOperacao && entry.operacao !== pOperacao) return false;
      if (pSeveridade && entry.severidade !== pSeveridade) return false;
      if (pActorId && entry.actorId !== pActorId) return false;

      if (fromMs !== null || toMs !== null) {
        const entryMs = new Date(entry.criadoEm).getTime();
        if (fromMs !== null && !Number.isNaN(fromMs) && entryMs < fromMs) return false;
        if (toMs !== null && !Number.isNaN(toMs) && entryMs > toMs) return false;
      }

      if (searchLower) {
        const haystack = [
          entry.acao,
          entry.actorNome,
          entry.actorRole,
          entry.modulo,
          entry.entidade,
          entry.entidadeLabel,
          entry.entidadeId,
          entry.ticketId,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(searchLower)) return false;
      }

      return true;
    });

    return {
      items: filtered.slice(pOffset, pOffset + pLimit),
      total: filtered.length,
      stats: buildAuditStats(filtered),
    };
  },

  async verifyAuditChain(): Promise<AuditChainVerification> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.rpc('verify_audit_chain');
      if (error) {
        throw new Error(error.message);
      }

      const rawFirstBrokenSeq = data?.first_broken_seq ?? data?.firstBrokenSeq;
      return {
        valid: Boolean(data?.valid),
        totalChecked: Number(data?.total_checked ?? data?.totalChecked ?? 0),
        brokenCount: Number(data?.broken_count ?? data?.brokenCount ?? 0),
        firstBrokenId: data?.first_broken_id ?? data?.firstBrokenId ?? null,
        firstBrokenSeq: rawFirstBrokenSeq != null ? Number(rawFirstBrokenSeq) : null,
        checkedAt: String(data?.checked_at ?? data?.checkedAt ?? new Date().toISOString()),
      };
    }

    const logs = readDemoAuditLogs();
    return {
      valid: true,
      totalChecked: logs.length,
      brokenCount: 0,
      firstBrokenId: null,
      firstBrokenSeq: null,
      checkedAt: new Date().toISOString(),
    };
  },

  async getServiceOrderAuditTrail(ticketId: string): Promise<AuditLogEntry[]> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.rpc('get_service_order_audit_trail', {
        p_service_order_id: ticketId,
      });
      if (error) {
        throw new Error(error.message);
      }
      return Array.isArray(data) ? data.map(mapAuditLogRow) : [];
    }

    return readDemoAuditLogs().filter(
      (entry) => entry.ticketId === ticketId || (entry.modulo === 'OS' && entry.entidadeId === ticketId)
    );
  },

  subscribeAuditLogs(onInsert: () => void): () => void {
    let debounceTimer: number | null = null;
    const schedule = () => {
      if (debounceTimer !== null) window.clearTimeout(debounceTimer);
      debounceTimer = window.setTimeout(() => {
        debounceTimer = null;
        onInsert();
      }, 400);
    };

    if (isSupabaseConfigured && supabase) {
      const rt = supabase
        .channel('sigmanu_audit_logs_rt')
        .on(
          'postgres_changes',
          { event: 'INSERT', schema: 'public', table: 'audit_logs' },
          schedule
        )
        .subscribe();

      const onLocalRefresh = () => schedule();
      window.addEventListener('sigmanu:refresh:audit', onLocalRefresh);

      return () => {
        if (debounceTimer !== null) window.clearTimeout(debounceTimer);
        supabase!.removeChannel(rt);
        window.removeEventListener('sigmanu:refresh:audit', onLocalRefresh);
      };
    }

    const onLocalRefresh = () => schedule();
    window.addEventListener('sigmanu:refresh:audit', onLocalRefresh);
    const onBcMessage = (event: MessageEvent) => {
      if (event.data?.type === 'AUDIT_UPDATED') schedule();
    };
    channel?.addEventListener('message', onBcMessage);

    return () => {
      if (debounceTimer !== null) window.clearTimeout(debounceTimer);
      window.removeEventListener('sigmanu:refresh:audit', onLocalRefresh);
      channel?.removeEventListener('message', onBcMessage);
    };
  },
};
