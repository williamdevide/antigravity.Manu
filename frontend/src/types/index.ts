export type UserRole =
  | 'admin'
  | 'gestao'
  | 'supervisor'
  | 'auxiliar'
  | 'limpeza'
  | 'solicitante';

export type AppSection =
  | 'kanban'
  | 'tabela'
  | 'minhas_os'
  | 'conferencia'
  | 'bi_central'
  | 'indicadores'
  | 'calendario'
  | 'limpeza_painel'
  | 'limpeza_dash'
  | 'residuos_dash'
  | 'residuos_tipos'
  | 'residuos_config'
  | 'certificacoes'
  | 'qrcodes'
  | 'ambientes'
  | 'etiquetas'
  | 'usuarios'
  | 'cargos'
  | 'auditoria';

export interface RoleDefinition {
  code: string;
  displayName: string;
  description?: string;
  corHex: string;
  hierarchyLevel: number;
  isSystem?: boolean;
  ativo?: boolean;
}

export interface CleaningLog {
  id: string;
  environmentId?: string;
  environmentCodigo: string;
  environmentNome: string;
  environmentBloco: string;
  environmentSetor: string;
  profissionalId: string;
  profissionalNome: string;
  profissionalNif: string;
  status: 'em_andamento' | 'concluida' | 'cancelada';
  iniciadoEm: string;
  finalizadoEm?: string;
  canceladoEm?: string;
  motivoCancelamento?: string;
  duracaoMinutos?: number;
  observacao?: string;
}

export type OsCategory =
  | 'PREDIAL'
  | 'EQUIPAMENTO'
  | 'UNIDADE_MOVEL'
  | 'TRANSPORTE'
  | 'COLETA_RESIDUOS';

export type TicketStatus =
  | 'novo'
  | 'aguardando_autorizacao'
  | 'em_cotacao_terceiro'
  | 'planejado'
  | 'em_execucao'
  | 'aguardando_material'
  | 'aguardando_aprovacao'
  | 'finalizado'
  | 'reprovado'
  | 'cancelado';

export type AssigneeRole = 'EXECUTOR' | 'AUXILIAR';

export type EquipmentAuthStatus =
  | 'NAO_APLICAVEL'
  | 'PENDENTE'
  | 'EM_COTACAO'
  | 'APROVADO_INTERNO'
  | 'APROVADO_TERCEIRO'
  | 'RECUSADO';

export type TipoAtendimento = 'INTERNO' | 'EXTERNO';

export type FinalidadeServico =
  | 'PREDITIVA'
  | 'PREVENTIVA'
  | 'CORRETIVA'
  | 'MELHORIA'
  | 'COLETA'
  | 'INSTALACAO'
  | 'DESINSTALACAO'
  | 'TRANSPORTE';

export type Prioridade = 'BAIXA' | 'MEDIA' | 'ALTA' | 'URGENTE' | 'EMERGENCIA';

export type StatusMaterial =
  | 'SOLICITADO'
  | 'EM_COTACAO'
  | 'COMPRADO'
  | 'DISPONIVEL_ESTOQUE'
  | 'UTILIZADO';

export interface Certification {
  id: string;
  codigo: string;
  nome: string;
  descricao?: string;
  exigeArpt: boolean;
  ativo: boolean;
  criadoEm?: string;
}

export interface UserCertification {
  id?: string;
  profileId?: string;
  certificationId: string;
  certificationCodigo?: string;
  certificationNome?: string;
  exigeArpt?: boolean;
  validade?: string | null;
  numeroRegistro?: string | null;
}

export interface WasteCollectionSettings {
  id: number;
  diasSemana: string[];
  horarioInicio: string;
  horarioFim: string;
  janelasExtras?: string;
  observacoes?: string;
  updatedAt?: string;
}

export interface ServiceOrderQuote {
  id: string;
  serviceOrderId: string;
  fornecedor: string;
  cnpj?: string;
  valor: number;
  prazoExecucao?: string;
  observacoes?: string;
  selecionada: boolean;
  createdBy?: string;
  criadoEm?: string;
}

export interface ArptData {
  responsavelNome?: string;
  dataEmissao?: string;
  nrsAplicaveis: string[];
  etapasTarefa: string;
  riscosIdentificados: string[];
  episObrigatorios: string[];
  medidasPreventivas: string[];
  bloqueiosEnergia?: string;
  observacoes?: string;
  assinaturas?: {
    executor?: string;
    supervisor?: string;
    sst?: string;
  };
  atualizadoEm?: string;
}

export interface UserProfile {
  uid: string;
  nome: string;
  username?: string;
  cargo?: string;
  email: string;
  nif: string;
  role: UserRole;
  setor?: string;
  especialidade?: string;
  avatarUrl?: string;
  podeAprovarEquipamento?: boolean;
  supervisorReserva?: boolean;
  certifications?: UserCertification[];
  ativo?: boolean;
}

export interface RoomEnvironment {
  id: string;
  codigo: string;
  slug?: string;
  nome: string;
  bloco: string;
  setor: string;
  tipo: string;
  isUnidadeMovel?: boolean;
  placaOuId?: string;
  localizacaoSap?: string;
  observacao?: string;
  qrCodeUrl?: string;
  ativo: boolean;
  criadoEm?: string;
}

export interface UrgencyTag {
  id: string;
  nome: string;
  slug: string;
  corHex: string;
  nivel: number;
  slaHoras?: number | null;
  exigeArpt?: boolean;
  requiredCertificationIds?: string[];
  ativo?: boolean;
}

export interface WasteType {
  id: string;
  nome: string;
  slug: string;
  corHex: string;
  perigoso: boolean;
  ordem: number;
  ativo?: boolean;
}

export interface MaterialItem {
  id: string;
  descricao: string;
  quantidade: number;
  statusCompra: StatusMaterial;
  observacao?: string;
}

export interface WorkLog {
  id: string;
  ticketId: string;
  auxiliarUid?: string;
  auxiliarNome: string;
  dataExecucao: string; // YYYY-MM-DD
  horaInicio: string; // HH:mm
  horaTermino: string; // HH:mm
  horasTrabalhadas: number;
  observacao?: string;
  criadoEm?: string;
}

export interface TicketPhoto {
  id: string;
  etapa: 'ABERTURA' | 'EXECUCAO' | 'CONCLUSAO';
  url: string;
  criadoEm: string;
}

export interface InAppNotification {
  id: string;
  ticketId?: string;
  targetRole: UserRole | 'todos';
  titulo: string;
  mensagem: string;
  tipo: 'ABERTURA' | 'DESIGNACAO' | 'EXECUCAO' | 'APROVACAO' | 'PENDENCIA' | 'INFO';
  lida: boolean;
  criadoEm: string;
}

export type AuditModule =
  | 'OS'
  | 'LIMPEZA'
  | 'RESIDUOS'
  | 'USUARIOS'
  | 'AMBIENTES'
  | 'CADASTROS'
  | 'SEGURANCA'
  | 'DOCUMENTOS'
  | 'SISTEMA';

export type AuditOperation = 'INSERT' | 'UPDATE' | 'DELETE' | 'ACTION';

export type AuditSeverity = 'INFO' | 'WARN' | 'CRITICAL';

export interface AuditLogEntry {
  id: string;
  seqNum?: number;
  ticketId?: string;
  actorId?: string;
  actorNome: string;
  actorRole: string;
  modulo: AuditModule;
  entidade: string;
  entidadeId?: string;
  entidadeLabel?: string;
  operacao: AuditOperation;
  severidade: AuditSeverity;
  acao: string;
  dadosAnteriores?: Record<string, unknown> | null;
  dadosNovos?: Record<string, unknown> | null;
  camposAlterados?: string[];
  detalhes?: Record<string, unknown>;
  origem?: string;
  prevHash?: string;
  eventHash?: string;
  criadoEm: string;
}

export interface AuditLogFilters {
  search?: string;
  modulo?: AuditModule | 'TODOS';
  operacao?: AuditOperation | 'TODAS';
  severidade?: AuditSeverity | 'TODAS';
  actorId?: string;
  dateFrom?: string;
  dateTo?: string;
  limit?: number;
  offset?: number;
}

export interface AuditLogStats {
  totalPeriodo: number;
  criticos: number;
  alertas: number;
  atoresUnicos: number;
  porModulo: Record<string, number>;
}

export interface AuditLogQueryResult {
  items: AuditLogEntry[];
  total: number;
  stats: AuditLogStats;
}

export interface AuditChainVerification {
  valid: boolean;
  totalChecked: number;
  brokenCount: number;
  firstBrokenId?: string | null;
  firstBrokenSeq?: number | null;
  checkedAt: string;
}

export interface Ticket {
  id: string;
  numeroOS: string;
  categoria: OsCategory;
  equipamento?: {
    nome?: string;
    patrimonio?: string;
    serie?: string;
  };
  tipoAtendimento: TipoAtendimento;
  finalidade: FinalidadeServico;
  prioridade: Prioridade;
  status: TicketStatus;
  etiquetas: string[];
  // Lista de nomes dos tipos de resíduo selecionados em demandas COLETA_RESIDUOS
  residuosTipos?: string[];
  necessidadeAvaliada?: string;

  // Solicitante (abertura pública via QR Code)
  solicitante: {
    uid?: string;
    nome: string;
    nif: string;
    email: string;
  };

  // Localização (Ambiente ou Unidade Móvel)
  ambiente: {
    localId: string;
    codigo?: string;
    localNome: string;
    bloco: string;
    setor: string;
    isUnidadeMovel?: boolean;
    localizacaoSap?: string;
  };

  // Descrição e evidências de abertura
  descricao: string;
  fotosAvaria: string[];

  // Triagem / Planejamento do Supervisor
  planejamento?: {
    dataPlanejada?: string;
    planejadoHoraInicio?: string;
    planejadoHoraFim?: string;
    tempoEstimadoHoras?: number;
    atribuidoPor?: string;
    triadoEm?: string;
  };

  // Auxiliares de manutenção designados
  tecnicosDesignados: Array<{
    uid: string;
    nome: string;
    nif?: string;
    papel?: AssigneeRole;
    avatarUrl?: string;
  }>;

  // Governança de Autorização (Equipamentos / Terceiros / Cotações)
  autorizacao?: {
    status: EquipmentAuthStatus;
    autorizadoPor?: string;
    autorizadoPorNome?: string;
    autorizadoEm?: string;
    observacoes?: string;
    terceiroEmpresa?: string;
    terceiroSapProcesso?: string;
    terceiroValorFinal?: number;
    terceiroPeriodoInicio?: string;
    terceiroPeriodoFim?: string;
    quotes?: ServiceOrderQuote[];
  };

  // Cronograma de Unidade Móvel
  unidadeMovel?: {
    local?: string;
    dataChegada?: string;
    dataInstalacao?: string;
    dataDesinstalacao?: string;
    dataSaida?: string;
  };

  // Dados de Transporte (Material / Equipamento)
  transporte?: {
    tipoCarga?: 'MATERIAL' | 'EQUIPAMENTO';
    descricao?: string;
    patrimonio?: string;
    origem?: string;
    destino?: string;
    dataHora?: string;
  };

  // SST / Análise de Risco (ARPT)
  exigeArpt?: boolean;
  arptDados?: ArptData | null;

  // Materiais e insumos
  materiais: MaterialItem[];

  // Apontamentos manuais de HHT (Data, Hora Início, Hora Término)
  workLogs: WorkLog[];
  totalHHT: number;

  // Execução técnica
  execucao?: {
    dataInicio?: string;
    dataConclusao?: string;
    relatoTecnico?: string;
    fotosConclusao?: string[];
    emAndamentoDesde?: string;
    iniciadoPorUid?: string;
    iniciadoPorNome?: string;
  };

  // Avaliação e Aprovação final do Supervisor
  avaliacao?: {
    status: 'APROVADO' | 'PENDENCIAS' | 'REPROVADO';
    observacoes?: string;
    validadoPor: {
      uid: string;
      nome: string;
      nif: string;
      email: string;
      validadoEm: string;
    };
  };

  // Controle de notificações por e-mail
  notificacao?: {
    emailAberturaEnviado?: boolean;
    emailEnviadoSolicitante: boolean;
    emailEnviadoDirecao: boolean;
    enviadoEm?: string;
  };

  criadoEm: string;
  atualizadoEm: string;
}

export interface EmailDispatchLog {
  id: string;
  serviceOrderId?: string;
  evento: string;
  destinatarios: string[];
  assunto: string;
  status: 'sent' | 'awaiting_provider' | 'error';
  provider?: string;
  detalhe?: string;
  criadoEm: string;
}

export interface NotificationSettings {
  emailsGestao: string[];
  emailsSupervisores: string[];
  enviarNaAbertura: boolean;
  enviarAoFinalizar: boolean;
  notificarAuxiliaresNaDesignacao: boolean;
}
