import React, { useMemo, useState } from 'react';
import {
  FileCheck2,
  Printer,
  Search,
  MapPin,
  Clock,
  CheckCircle2,
  UserCheck,
  Package,
  Camera,
  X,
  ExternalLink,
  AlertTriangle,
  Wrench,
  Building2,
  Truck,
  Recycle,
  SlidersHorizontal,
  RotateCcw,
  ChevronDown,
  ShieldAlert,
  ArrowRight,
  Briefcase,
} from 'lucide-react';
import {
  Ticket,
  OsCategory,
  TicketStatus,
  FinalidadeServico,
  Prioridade,
  TipoAtendimento,
  EquipmentAuthStatus,
  StatusMaterial,
  RoomEnvironment,
  UserProfile,
  UrgencyTag,
  WasteType,
} from '../types';
import { MaintenanceService } from '../services/maintenanceService';

interface ExecutedServicesReportProps {
  tickets: Ticket[];
  rooms?: RoomEnvironment[];
  teamProfiles?: UserProfile[];
  urgencyTags?: UrgencyTag[];
  wasteTypes?: WasteType[];
  onSelectTicket: (ticket: Ticket) => void;
}

type StatusFiltro = 'conferiveis' | 'todas' | TicketStatus;
type PeriodoFiltro = '7' | '30' | '90' | 'todos' | 'personalizado';
type DateFieldKey = 'criadoEm' | 'conclusao' | 'aprovacao' | 'planejada';
type AvaliacaoFiltro = 'TODAS' | 'APROVADO' | 'PENDENCIAS' | 'REPROVADO' | 'SEM_AVALIACAO';
type ArptFiltro = 'TODOS' | 'EXIGE' | 'PREENCHIDA' | 'NAO_EXIGE';
type BinaryFiltro = 'TODOS' | 'COM' | 'SEM';
type MateriaisFiltro = 'TODOS' | 'COM' | 'SEM' | StatusMaterial;
type SortOption =
  | 'recentes'
  | 'antigas'
  | 'numero_asc'
  | 'numero_desc'
  | 'hht_desc'
  | 'hht_asc'
  | 'prioridade_desc'
  | 'ambiente_asc';

interface ReportFilters {
  search: string;
  status: StatusFiltro;
  categoria: 'TODAS' | OsCategory;
  periodo: PeriodoFiltro;
  dateField: DateFieldKey;
  dateFrom: string;
  dateTo: string;
  finalidade: 'TODAS' | FinalidadeServico;
  prioridade: 'TODAS' | Prioridade;
  tipoAtendimento: 'TODOS' | TipoAtendimento;
  etiqueta: string;
  residuo: string;
  autorizacao: 'TODAS' | EquipmentAuthStatus;
  avaliacao: AvaliacaoFiltro;
  ambiente: string;
  bloco: string;
  setor: string;
  localizacaoSap: string;
  solicitante: string;
  tecnico: string;
  aprovador: string;
  equipamento: string;
  terceiroSap: string;
  arpt: ArptFiltro;
  fotosAntes: BinaryFiltro;
  fotosDepois: BinaryFiltro;
  materiais: MateriaisFiltro;
  hhtMin: string;
  hhtMax: string;
  ordenacao: SortOption;
}

const DEFAULT_FILTERS: ReportFilters = {
  search: '',
  status: 'conferiveis',
  categoria: 'TODAS',
  periodo: 'todos',
  dateField: 'criadoEm',
  dateFrom: '',
  dateTo: '',
  finalidade: 'TODAS',
  prioridade: 'TODAS',
  tipoAtendimento: 'TODOS',
  etiqueta: 'TODAS',
  residuo: 'TODOS',
  autorizacao: 'TODAS',
  avaliacao: 'TODAS',
  ambiente: 'TODOS',
  bloco: 'TODOS',
  setor: 'TODOS',
  localizacaoSap: '',
  solicitante: 'TODOS',
  tecnico: 'TODOS',
  aprovador: 'TODOS',
  equipamento: '',
  terceiroSap: '',
  arpt: 'TODOS',
  fotosAntes: 'TODOS',
  fotosDepois: 'TODOS',
  materiais: 'TODOS',
  hhtMin: '',
  hhtMax: '',
  ordenacao: 'recentes',
};

const STATUS_BADGE: Record<TicketStatus, { label: string; cls: string }> = {
  novo: { label: 'Novo', cls: 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300' },
  aguardando_autorizacao: {
    label: 'Aguard. Autorização',
    cls: 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300',
  },
  em_cotacao_terceiro: {
    label: 'Em Cotação (Terceiro)',
    cls: 'bg-sky-100 text-sky-900 dark:bg-sky-950 dark:text-sky-300',
  },
  planejado: { label: 'Planejado', cls: 'bg-sky-100 text-sky-900 dark:bg-sky-950 dark:text-sky-300' },
  em_execucao: {
    label: 'Em Execução',
    cls: 'bg-slate-200 text-slate-900 dark:bg-slate-800 dark:text-slate-200',
  },
  aguardando_material: {
    label: 'Aguard. Material',
    cls: 'bg-orange-100 text-orange-900 dark:bg-orange-950 dark:text-orange-300',
  },
  aguardando_aprovacao: {
    label: 'Aguard. Conferência',
    cls: 'bg-sky-100 text-[#004B8D] dark:bg-sky-950 dark:text-sky-300',
  },
  finalizado: {
    label: 'Aprovado / Finalizado',
    cls: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-300',
  },
  reprovado: {
    label: 'Devolvido / Pendência',
    cls: 'bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-300',
  },
  cancelado: {
    label: 'Cancelado',
    cls: 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-400',
  },
};

const CATEGORY_LABELS: Record<OsCategory, string> = {
  PREDIAL: 'Predial',
  EQUIPAMENTO: 'Equipamento',
  UNIDADE_MOVEL: 'Unidade Móvel',
  TRANSPORTE: 'Transporte',
  COLETA_RESIDUOS: 'Coleta de Resíduos',
};

const FINALIDADE_LABELS: Record<FinalidadeServico, string> = {
  CORRETIVA: 'Corretiva',
  PREVENTIVA: 'Preventiva',
  PREDITIVA: 'Preditiva',
  MELHORIA: 'Melhoria',
  INSTALACAO: 'Instalação',
  DESINSTALACAO: 'Desinstalação',
  COLETA: 'Coleta',
  TRANSPORTE: 'Transporte',
};

const PRIORIDADE_WEIGHT: Record<Prioridade, number> = {
  EMERGENCIA: 5,
  URGENTE: 4,
  ALTA: 3,
  MEDIA: 2,
  BAIXA: 1,
};

const AUTH_LABELS: Record<EquipmentAuthStatus, string> = {
  NAO_APLICAVEL: 'Não aplicável',
  PENDENTE: 'Pendente',
  EM_COTACAO: 'Em cotação',
  APROVADO_INTERNO: 'Aprovado (Interno)',
  APROVADO_TERCEIRO: 'Aprovado (Terceiro)',
  RECUSADO: 'Recusado',
};

const MATERIAL_STATUS_LABELS: Record<StatusMaterial, string> = {
  SOLICITADO: 'Solicitado',
  EM_COTACAO: 'Em cotação',
  COMPRADO: 'Comprado',
  DISPONIVEL_ESTOQUE: 'Disponível em estoque',
  UTILIZADO: 'Utilizado',
};

const DATE_FIELD_LABELS: Record<DateFieldKey, string> = {
  criadoEm: 'Abertura',
  conclusao: 'Conclusão',
  aprovacao: 'Aprovação',
  planejada: 'Data Planejada',
};

const SORT_LABELS: Record<SortOption, string> = {
  recentes: 'Mais recentes',
  antigas: 'Mais antigas',
  numero_asc: 'Nº O.S. (crescente)',
  numero_desc: 'Nº O.S. (decrescente)',
  hht_desc: 'Maior HHT',
  hht_asc: 'Menor HHT',
  prioridade_desc: 'Maior prioridade',
  ambiente_asc: 'Ambiente (A–Z)',
};

const getReferenceDateMs = (ticket: Ticket, field: DateFieldKey): number | null => {
  let raw: string | undefined;
  if (field === 'criadoEm') raw = ticket.criadoEm;
  else if (field === 'conclusao') raw = ticket.execucao?.dataConclusao;
  else if (field === 'aprovacao') raw = ticket.avaliacao?.validadoPor?.validadoEm;
  else if (field === 'planejada') raw = ticket.planejamento?.dataPlanejada;

  if (!raw) return null;
  const parsed = /^\d{4}-\d{2}-\d{2}$/.test(raw)
    ? new Date(`${raw}T12:00:00`).getTime()
    : new Date(raw).getTime();
  return Number.isNaN(parsed) ? null : parsed;
};

const startOfLocalDayMs = (dateStr: string): number => new Date(`${dateStr}T00:00:00`).getTime();
const endOfLocalDayMs = (dateStr: string): number => new Date(`${dateStr}T23:59:59.999`).getTime();

export const ExecutedServicesReport: React.FC<ExecutedServicesReportProps> = ({
  tickets,
  rooms = [],
  teamProfiles = [],
  urgencyTags = [],
  wasteTypes = [],
  onSelectTicket,
}) => {
  const [filters, setFilters] = useState<ReportFilters>(DEFAULT_FILTERS);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [referenceNowMs] = useState<number>(() => Date.now());
  const [emittedAt, setEmittedAt] = useState<string>(() => new Date().toLocaleString('pt-BR'));

  const updateFilter = <K extends keyof ReportFilters>(key: K, value: ReportFilters[K]) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const resetAllFilters = () => {
    setFilters(DEFAULT_FILTERS);
  };

  // Opções dinâmicas combinando catálogos + valores reais presentes nas O.S.
  const filterOptions = useMemo(() => {
    const envMap = new Map<string, string>();
    const blocos = new Set<string>();
    const setores = new Set<string>();
    const etiquetas = new Set<string>();
    const residuos = new Set<string>();
    const solicitantes = new Map<string, string>();
    const tecnicos = new Set<string>();
    const aprovadores = new Set<string>();

    rooms.forEach((r) => {
      const code = r.codigo?.trim();
      if (code) envMap.set(code, `${code} — ${r.nome}`);
      if (r.bloco?.trim()) blocos.add(r.bloco.trim());
      if (r.setor?.trim()) setores.add(r.setor.trim());
    });

    urgencyTags.forEach((tag) => {
      if (tag.nome?.trim()) etiquetas.add(tag.nome.trim());
    });

    wasteTypes.forEach((wt) => {
      if (wt.nome?.trim()) residuos.add(wt.nome.trim());
    });

    teamProfiles.forEach((p) => {
      if (p.nome?.trim()) tecnicos.add(p.nome.trim());
    });

    tickets.forEach((t) => {
      const code = t.ambiente.codigo?.trim() || t.ambiente.localId;
      if (code && !envMap.has(code)) {
        envMap.set(code, t.ambiente.codigo ? `${t.ambiente.codigo} — ${t.ambiente.localNome}` : t.ambiente.localNome);
      }
      if (t.ambiente.bloco?.trim()) blocos.add(t.ambiente.bloco.trim());
      if (t.ambiente.setor?.trim()) setores.add(t.ambiente.setor.trim());
      (t.etiquetas || []).forEach((et) => {
        if (et?.trim()) etiquetas.add(et.trim());
      });
      (t.residuosTipos || []).forEach((res) => {
        if (res?.trim()) residuos.add(res.trim());
      });
      const solNome = t.solicitante?.nome?.trim();
      if (solNome) {
        const key = `${solNome}::${t.solicitante?.nif || ''}`;
        solicitantes.set(key, t.solicitante?.nif ? `${solNome} — NIF ${t.solicitante.nif}` : solNome);
      }
      (t.tecnicosDesignados || []).forEach((d) => {
        if (d.nome?.trim()) tecnicos.add(d.nome.trim());
      });
      (t.workLogs || []).forEach((wl) => {
        if (wl.auxiliarNome?.trim()) tecnicos.add(wl.auxiliarNome.trim());
      });
      if (t.avaliacao?.validadoPor?.nome?.trim()) {
        aprovadores.add(t.avaliacao.validadoPor.nome.trim());
      }
    });

    const sortPt = (a: string, b: string) => a.localeCompare(b, 'pt-BR', { sensitivity: 'base' });

    return {
      ambientes: Array.from(envMap.entries()).sort((a, b) => sortPt(a[1], b[1])),
      blocos: Array.from(blocos).sort(sortPt),
      setores: Array.from(setores).sort(sortPt),
      etiquetas: Array.from(etiquetas).sort(sortPt),
      residuos: Array.from(residuos).sort(sortPt),
      solicitantes: Array.from(solicitantes.entries()).sort((a, b) => sortPt(a[1], b[1])),
      tecnicos: Array.from(tecnicos).sort(sortPt),
      aprovadores: Array.from(aprovadores).sort(sortPt),
    };
  }, [tickets, rooms, teamProfiles, urgencyTags, wasteTypes]);

  const filtrados = useMemo(() => {
    const q = filters.search.trim().toLowerCase();
    const sapQ = filters.localizacaoSap.trim().toLowerCase();
    const equipQ = filters.equipamento.trim().toLowerCase();
    const tercQ = filters.terceiroSap.trim().toLowerCase();

    const periodoDays =
      filters.periodo === '7' || filters.periodo === '30' || filters.periodo === '90'
        ? Number(filters.periodo)
        : null;
    const periodoCutoff = periodoDays ? referenceNowMs - periodoDays * 86400000 : null;
    const fromMs = filters.dateFrom ? startOfLocalDayMs(filters.dateFrom) : null;
    const toMs = filters.dateTo ? endOfLocalDayMs(filters.dateTo) : null;
    const minHht = filters.hhtMin.trim() !== '' ? Number(filters.hhtMin) : null;
    const maxHht = filters.hhtMax.trim() !== '' ? Number(filters.hhtMax) : null;

    const list = tickets.filter((t) => {
      // Status
      const okStatus =
        filters.status === 'todas'
          ? true
          : filters.status === 'conferiveis'
          ? t.status === 'aguardando_aprovacao' || t.status === 'finalizado'
          : t.status === filters.status;
      if (!okStatus) return false;

      // Categoria / Finalidade / Prioridade / Atendimento
      if (filters.categoria !== 'TODAS' && t.categoria !== filters.categoria) return false;
      if (filters.finalidade !== 'TODAS' && t.finalidade !== filters.finalidade) return false;
      if (filters.prioridade !== 'TODAS' && t.prioridade !== filters.prioridade) return false;
      if (filters.tipoAtendimento !== 'TODOS' && t.tipoAtendimento !== filters.tipoAtendimento) return false;

      // Etiqueta / Resíduo
      if (filters.etiqueta !== 'TODAS' && !(t.etiquetas || []).includes(filters.etiqueta)) return false;
      if (filters.residuo !== 'TODOS' && !(t.residuosTipos || []).includes(filters.residuo)) return false;

      // Autorização / Avaliação
      const authStatus: EquipmentAuthStatus = t.autorizacao?.status || 'NAO_APLICAVEL';
      if (filters.autorizacao !== 'TODAS' && authStatus !== filters.autorizacao) return false;

      if (filters.avaliacao === 'SEM_AVALIACAO') {
        if (t.avaliacao) return false;
      } else if (filters.avaliacao !== 'TODAS') {
        if (t.avaliacao?.status !== filters.avaliacao) return false;
      }

      // Data / Período
      if (periodoCutoff !== null || fromMs !== null || toMs !== null) {
        const refMs = getReferenceDateMs(t, filters.dateField);
        if (refMs === null) return false;
        if (filters.periodo !== 'personalizado' && periodoCutoff !== null && refMs < periodoCutoff) return false;
        if (fromMs !== null && refMs < fromMs) return false;
        if (toMs !== null && refMs > toMs) return false;
      }

      // Localização
      if (filters.ambiente !== 'TODOS') {
        const code = t.ambiente.codigo?.trim() || t.ambiente.localId;
        if (code !== filters.ambiente) return false;
      }
      if (filters.bloco !== 'TODOS' && (t.ambiente.bloco || '').trim() !== filters.bloco) return false;
      if (filters.setor !== 'TODOS' && (t.ambiente.setor || '').trim() !== filters.setor) return false;
      if (sapQ && !(t.ambiente.localizacaoSap || '').toLowerCase().includes(sapQ)) return false;

      // Pessoas
      if (filters.solicitante !== 'TODOS') {
        const key = `${(t.solicitante?.nome || '').trim()}::${t.solicitante?.nif || ''}`;
        if (key !== filters.solicitante) return false;
      }
      if (filters.tecnico === 'SEM_DESIGNADO') {
        if ((t.tecnicosDesignados || []).length > 0) return false;
      } else if (filters.tecnico !== 'TODOS') {
        const hasTech =
          (t.tecnicosDesignados || []).some((d) => d.nome?.trim() === filters.tecnico) ||
          (t.workLogs || []).some((wl) => wl.auxiliarNome?.trim() === filters.tecnico);
        if (!hasTech) return false;
      }
      if (filters.aprovador !== 'TODOS') {
        if (t.avaliacao?.validadoPor?.nome?.trim() !== filters.aprovador) return false;
      }

      // Equipamento / Patrimônio / Série
      if (equipQ) {
        const equipText = [
          t.equipamento?.nome || '',
          t.equipamento?.patrimonio || '',
          t.equipamento?.serie || '',
          t.transporte?.patrimonio || '',
        ]
          .join(' ')
          .toLowerCase();
        if (!equipText.includes(equipQ)) return false;
      }

      // Terceiro / Processo SAP
      if (tercQ) {
        const tercText = [
          t.autorizacao?.terceiroEmpresa || '',
          t.autorizacao?.terceiroSapProcesso || '',
          ...(t.autorizacao?.quotes || []).map((qt) => qt.fornecedor || ''),
        ]
          .join(' ')
          .toLowerCase();
        if (!tercText.includes(tercQ)) return false;
      }

      // ARPT
      if (filters.arpt === 'EXIGE' && !t.exigeArpt) return false;
      if (filters.arpt === 'NAO_EXIGE' && t.exigeArpt) return false;
      if (filters.arpt === 'PREENCHIDA' && !t.arptDados) return false;

      // Fotos Antes / Depois
      const qtdAntes = (t.fotosAvaria || []).length;
      const qtdDepois = (t.execucao?.fotosConclusao || []).length;
      if (filters.fotosAntes === 'COM' && qtdAntes === 0) return false;
      if (filters.fotosAntes === 'SEM' && qtdAntes > 0) return false;
      if (filters.fotosDepois === 'COM' && qtdDepois === 0) return false;
      if (filters.fotosDepois === 'SEM' && qtdDepois > 0) return false;

      // Materiais
      const mats = t.materiais || [];
      if (filters.materiais === 'COM' && mats.length === 0) return false;
      if (filters.materiais === 'SEM' && mats.length > 0) return false;
      if (
        filters.materiais !== 'TODOS' &&
        filters.materiais !== 'COM' &&
        filters.materiais !== 'SEM'
      ) {
        if (!mats.some((m) => m.statusCompra === filters.materiais)) return false;
      }

      // Faixa de HHT
      const hht = t.totalHHT || 0;
      if (minHht !== null && !Number.isNaN(minHht) && hht < minHht) return false;
      if (maxHht !== null && !Number.isNaN(maxHht) && hht > maxHht) return false;

      // Busca textual global em todos os campos
      if (q) {
        const haystack = [
          t.numeroOS,
          t.descricao,
          t.necessidadeAvaliada,
          t.ambiente.localNome,
          t.ambiente.codigo,
          t.ambiente.bloco,
          t.ambiente.setor,
          t.ambiente.localizacaoSap,
          t.solicitante.nome,
          t.solicitante.nif,
          t.solicitante.email,
          t.equipamento?.nome,
          t.equipamento?.patrimonio,
          t.equipamento?.serie,
          (t.residuosTipos || []).join(' '),
          (t.etiquetas || []).join(' '),
          (t.tecnicosDesignados || []).map((d) => d.nome).join(' '),
          t.execucao?.relatoTecnico,
          t.avaliacao?.validadoPor?.nome,
          t.avaliacao?.observacoes,
          t.autorizacao?.terceiroEmpresa,
          t.autorizacao?.terceiroSapProcesso,
          t.transporte?.descricao,
          t.transporte?.origem,
          t.transporte?.destino,
          t.transporte?.patrimonio,
          t.unidadeMovel?.local,
          (t.materiais || []).map((m) => m.descricao).join(' '),
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });

    // Ordenação
    const sorted = [...list];
    sorted.sort((a, b) => {
      switch (filters.ordenacao) {
        case 'antigas':
          return new Date(a.criadoEm).getTime() - new Date(b.criadoEm).getTime();
        case 'numero_asc':
          return a.numeroOS.localeCompare(b.numeroOS, 'pt-BR', { numeric: true });
        case 'numero_desc':
          return b.numeroOS.localeCompare(a.numeroOS, 'pt-BR', { numeric: true });
        case 'hht_desc':
          return (b.totalHHT || 0) - (a.totalHHT || 0);
        case 'hht_asc':
          return (a.totalHHT || 0) - (b.totalHHT || 0);
        case 'prioridade_desc':
          return (PRIORIDADE_WEIGHT[b.prioridade] || 0) - (PRIORIDADE_WEIGHT[a.prioridade] || 0);
        case 'ambiente_asc':
          return `${a.ambiente.codigo || ''} ${a.ambiente.localNome}`.localeCompare(
            `${b.ambiente.codigo || ''} ${b.ambiente.localNome}`,
            'pt-BR',
          );
        case 'recentes':
        default:
          return new Date(b.criadoEm).getTime() - new Date(a.criadoEm).getTime();
      }
    });

    return sorted;
  }, [tickets, filters, referenceNowMs]);

  // Chips removíveis de filtros ativos (diferentes do padrão)
  const activeFilterChips = useMemo(() => {
    const chips: Array<{ key: string; label: string; onClear: () => void }> = [];

    if (filters.search.trim()) {
      chips.push({
        key: 'search',
        label: `Busca: "${filters.search.trim()}"`,
        onClear: () => updateFilter('search', ''),
      });
    }
    if (filters.status !== DEFAULT_FILTERS.status) {
      const label =
        filters.status === 'todas'
          ? 'Status: Todas'
          : `Status: ${STATUS_BADGE[filters.status as TicketStatus]?.label || filters.status}`;
      chips.push({
        key: 'status',
        label,
        onClear: () => updateFilter('status', DEFAULT_FILTERS.status),
      });
    }
    if (filters.categoria !== 'TODAS') {
      chips.push({
        key: 'categoria',
        label: `Categoria: ${CATEGORY_LABELS[filters.categoria]}`,
        onClear: () => updateFilter('categoria', 'TODAS'),
      });
    }
    if (filters.periodo !== 'todos') {
      chips.push({
        key: 'periodo',
        label:
          filters.periodo === 'personalizado'
            ? `Período (${DATE_FIELD_LABELS[filters.dateField]}): personalizado`
            : `Período (${DATE_FIELD_LABELS[filters.dateField]}): ${filters.periodo} dias`,
        onClear: () =>
          setFilters((prev) => ({
            ...prev,
            periodo: 'todos',
            dateFrom: '',
            dateTo: '',
          })),
      });
    }
    if (filters.dateField !== 'criadoEm' && (filters.periodo !== 'todos' || filters.dateFrom || filters.dateTo)) {
      chips.push({
        key: 'dateField',
        label: `Data ref.: ${DATE_FIELD_LABELS[filters.dateField]}`,
        onClear: () => updateFilter('dateField', 'criadoEm'),
      });
    }
    if (filters.dateFrom) {
      chips.push({
        key: 'dateFrom',
        label: `De: ${filters.dateFrom}`,
        onClear: () => updateFilter('dateFrom', ''),
      });
    }
    if (filters.dateTo) {
      chips.push({
        key: 'dateTo',
        label: `Até: ${filters.dateTo}`,
        onClear: () => updateFilter('dateTo', ''),
      });
    }
    if (filters.finalidade !== 'TODAS') {
      chips.push({
        key: 'finalidade',
        label: `Finalidade: ${FINALIDADE_LABELS[filters.finalidade]}`,
        onClear: () => updateFilter('finalidade', 'TODAS'),
      });
    }
    if (filters.prioridade !== 'TODAS') {
      chips.push({
        key: 'prioridade',
        label: `Prioridade: ${filters.prioridade}`,
        onClear: () => updateFilter('prioridade', 'TODAS'),
      });
    }
    if (filters.tipoAtendimento !== 'TODOS') {
      chips.push({
        key: 'tipoAtendimento',
        label: `Atendimento: ${filters.tipoAtendimento}`,
        onClear: () => updateFilter('tipoAtendimento', 'TODOS'),
      });
    }
    if (filters.etiqueta !== 'TODAS') {
      chips.push({
        key: 'etiqueta',
        label: `Etiqueta: ${filters.etiqueta}`,
        onClear: () => updateFilter('etiqueta', 'TODAS'),
      });
    }
    if (filters.residuo !== 'TODOS') {
      chips.push({
        key: 'residuo',
        label: `Resíduo: ${filters.residuo}`,
        onClear: () => updateFilter('residuo', 'TODOS'),
      });
    }
    if (filters.autorizacao !== 'TODAS') {
      chips.push({
        key: 'autorizacao',
        label: `Autorização: ${AUTH_LABELS[filters.autorizacao]}`,
        onClear: () => updateFilter('autorizacao', 'TODAS'),
      });
    }
    if (filters.avaliacao !== 'TODAS') {
      chips.push({
        key: 'avaliacao',
        label: `Avaliação: ${filters.avaliacao === 'SEM_AVALIACAO' ? 'Sem avaliação' : filters.avaliacao}`,
        onClear: () => updateFilter('avaliacao', 'TODAS'),
      });
    }
    if (filters.ambiente !== 'TODOS') {
      chips.push({
        key: 'ambiente',
        label: `Ambiente: ${filters.ambiente}`,
        onClear: () => updateFilter('ambiente', 'TODOS'),
      });
    }
    if (filters.bloco !== 'TODOS') {
      chips.push({
        key: 'bloco',
        label: `Bloco: ${filters.bloco}`,
        onClear: () => updateFilter('bloco', 'TODOS'),
      });
    }
    if (filters.setor !== 'TODOS') {
      chips.push({
        key: 'setor',
        label: `Setor: ${filters.setor}`,
        onClear: () => updateFilter('setor', 'TODOS'),
      });
    }
    if (filters.localizacaoSap.trim()) {
      chips.push({
        key: 'localizacaoSap',
        label: `Localiz. SAP: "${filters.localizacaoSap.trim()}"`,
        onClear: () => updateFilter('localizacaoSap', ''),
      });
    }
    if (filters.solicitante !== 'TODOS') {
      const label = filters.solicitante.split('::')[0] || filters.solicitante;
      chips.push({
        key: 'solicitante',
        label: `Solicitante: ${label}`,
        onClear: () => updateFilter('solicitante', 'TODOS'),
      });
    }
    if (filters.tecnico !== 'TODOS') {
      chips.push({
        key: 'tecnico',
        label: `Técnico: ${filters.tecnico === 'SEM_DESIGNADO' ? 'Sem designado' : filters.tecnico}`,
        onClear: () => updateFilter('tecnico', 'TODOS'),
      });
    }
    if (filters.aprovador !== 'TODOS') {
      chips.push({
        key: 'aprovador',
        label: `Aprovador: ${filters.aprovador}`,
        onClear: () => updateFilter('aprovador', 'TODOS'),
      });
    }
    if (filters.equipamento.trim()) {
      chips.push({
        key: 'equipamento',
        label: `Equip./Patrimônio: "${filters.equipamento.trim()}"`,
        onClear: () => updateFilter('equipamento', ''),
      });
    }
    if (filters.terceiroSap.trim()) {
      chips.push({
        key: 'terceiroSap',
        label: `Terceiro/SAP: "${filters.terceiroSap.trim()}"`,
        onClear: () => updateFilter('terceiroSap', ''),
      });
    }
    if (filters.arpt !== 'TODOS') {
      const arptLabel =
        filters.arpt === 'EXIGE' ? 'Exige ARPT' : filters.arpt === 'PREENCHIDA' ? 'ARPT preenchida' : 'Não exige';
      chips.push({
        key: 'arpt',
        label: `ARPT: ${arptLabel}`,
        onClear: () => updateFilter('arpt', 'TODOS'),
      });
    }
    if (filters.fotosAntes !== 'TODOS') {
      chips.push({
        key: 'fotosAntes',
        label: `Fotos Antes: ${filters.fotosAntes === 'COM' ? 'Com' : 'Sem'}`,
        onClear: () => updateFilter('fotosAntes', 'TODOS'),
      });
    }
    if (filters.fotosDepois !== 'TODOS') {
      chips.push({
        key: 'fotosDepois',
        label: `Fotos Depois: ${filters.fotosDepois === 'COM' ? 'Com' : 'Sem'}`,
        onClear: () => updateFilter('fotosDepois', 'TODOS'),
      });
    }
    if (filters.materiais !== 'TODOS') {
      const matLabel =
        filters.materiais === 'COM'
          ? 'Com materiais'
          : filters.materiais === 'SEM'
          ? 'Sem materiais'
          : MATERIAL_STATUS_LABELS[filters.materiais];
      chips.push({
        key: 'materiais',
        label: `Materiais: ${matLabel}`,
        onClear: () => updateFilter('materiais', 'TODOS'),
      });
    }
    if (filters.hhtMin.trim() !== '') {
      chips.push({
        key: 'hhtMin',
        label: `HHT ≥ ${filters.hhtMin}h`,
        onClear: () => updateFilter('hhtMin', ''),
      });
    }
    if (filters.hhtMax.trim() !== '') {
      chips.push({
        key: 'hhtMax',
        label: `HHT ≤ ${filters.hhtMax}h`,
        onClear: () => updateFilter('hhtMax', ''),
      });
    }
    if (filters.ordenacao !== DEFAULT_FILTERS.ordenacao) {
      chips.push({
        key: 'ordenacao',
        label: `Ordem: ${SORT_LABELS[filters.ordenacao]}`,
        onClear: () => updateFilter('ordenacao', DEFAULT_FILTERS.ordenacao),
      });
    }

    return chips;
  }, [filters]);

  const totalHHTFiltrado = filtrados.reduce((acc, t) => acc + (t.totalHHT || 0), 0);
  const advancedActiveCount = activeFilterChips.filter(
    (c) => !['search', 'status', 'categoria', 'periodo'].includes(c.key),
  ).length;

  const handlePrintReport = () => {
    setEmittedAt(new Date().toLocaleString('pt-BR'));
    void MaintenanceService.logOperationalEvent({
      acao: 'IMPRESSAO_RELATORIO_CONFERENCIA',
      modulo: 'DOCUMENTOS',
      entidade: 'service_orders',
      severidade: 'INFO',
      detalhes: {
        total_listado: filtrados.length,
        filtros_ativos: activeFilterChips.map((c) => c.label),
      },
    });
    window.setTimeout(() => window.print(), 60);
  };

  return (
    <div className="space-y-5">
      {/* Barra de Filtros e Impressão */}
      <div className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3 print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-[#b01020]/10 dark:bg-red-500/15 text-[#b01020] dark:text-red-400 flex items-center justify-center">
              <FileCheck2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-extrabold text-base">
                Relatório de Conferência dos Serviços Executados
              </h2>
              <p className="text-xs text-[#4b5563] dark:text-slate-400">
                {filtrados.length} de {tickets.length} O.S. listada(s) • Total HHT:{' '}
                <strong>{totalHHTFiltrado.toFixed(2)}h</strong>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setAdvancedOpen((prev) => !prev)}
              aria-expanded={advancedOpen}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                advancedOpen || advancedActiveCount > 0
                  ? 'border-[#004B8D] bg-[#004B8D]/10 text-[#004B8D] dark:text-sky-300 dark:border-sky-700'
                  : 'border-[#d8d9e0] dark:border-slate-700 text-[#374151] dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span>Filtros Avançados</span>
              {advancedActiveCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-[#004B8D] text-white text-[10px] font-mono leading-none">
                  {advancedActiveCount}
                </span>
              )}
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform ${advancedOpen ? 'rotate-180' : ''}`}
              />
            </button>

            {activeFilterChips.length > 0 && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#d8d9e0] dark:border-slate-700 text-[#4b5563] dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Limpar</span>
              </button>
            )}

            <button
              type="button"
              onClick={handlePrintReport}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[#b01020] hover:bg-[#8f0d19] text-white text-xs font-bold shadow-xs cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Imprimir / Salvar PDF</span>
            </button>
          </div>
        </div>

        {/* Linha principal de filtros (sempre visível) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-xs">
          <div className="relative">
            <Search className="w-4 h-4 text-[#4b5563] dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={filters.search}
              onChange={(e) => updateFilter('search', e.target.value)}
              placeholder="Buscar em todos os campos..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-slate-50 dark:bg-slate-900 outline-none focus:ring-2 focus:ring-[#b01020]"
            />
          </div>

          <select
            value={filters.status}
            onChange={(e) => updateFilter('status', e.target.value as StatusFiltro)}
            className="px-3 py-2 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold"
          >
            <option value="conferiveis">Aguard. Conferência + Finalizadas</option>
            <option value="todas">Todas as O.S. (qualquer status)</option>
            <option value="novo">Novo</option>
            <option value="aguardando_autorizacao">Aguard. Autorização (Equip.)</option>
            <option value="em_cotacao_terceiro">Em Cotação (Terceiro)</option>
            <option value="planejado">Planejado</option>
            <option value="em_execucao">Em Execução</option>
            <option value="aguardando_material">Aguard. Material</option>
            <option value="aguardando_aprovacao">Somente Aguard. Conferência</option>
            <option value="finalizado">Somente Aprovadas / Finalizadas</option>
            <option value="reprovado">Devolvido / Pendência</option>
            <option value="cancelado">Cancelado</option>
          </select>

          <select
            value={filters.categoria}
            onChange={(e) => updateFilter('categoria', e.target.value as 'TODAS' | OsCategory)}
            className="px-3 py-2 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold"
          >
            <option value="TODAS">Todas Categorias</option>
            <option value="PREDIAL">Predial</option>
            <option value="EQUIPAMENTO">Equipamento</option>
            <option value="UNIDADE_MOVEL">Unidade Móvel</option>
            <option value="TRANSPORTE">Transporte</option>
            <option value="COLETA_RESIDUOS">Coleta de Resíduos</option>
          </select>

          <select
            value={filters.periodo}
            onChange={(e) => {
              const val = e.target.value as PeriodoFiltro;
              setFilters((prev) => ({
                ...prev,
                periodo: val,
                ...(val !== 'personalizado' ? { dateFrom: '', dateTo: '' } : {}),
              }));
            }}
            className="px-3 py-2 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold"
          >
            <option value="7">Últimos 7 dias</option>
            <option value="30">Últimos 30 dias</option>
            <option value="90">Últimos 90 dias</option>
            <option value="todos">Todo o período</option>
            <option value="personalizado">Período personalizado</option>
          </select>
        </div>

        {/* Painel de Filtros Avançados */}
        {advancedOpen && (
          <div className="pt-3 border-t border-[#d8d9e0] dark:border-slate-800 space-y-4 text-xs">
            {/* Grupo 1: Período, Classificação & Fluxo */}
            <div className="space-y-2">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#b01020] dark:text-red-400">
                1. Período, Classificação &amp; Fluxo
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
                <div>
                  <label className="block text-[10px] font-bold text-[#4b5563] dark:text-slate-400 mb-0.5">
                    Data de referência
                  </label>
                  <select
                    value={filters.dateField}
                    onChange={(e) => updateFilter('dateField', e.target.value as DateFieldKey)}
                    className="w-full px-2.5 py-2 rounded-lg border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    <option value="criadoEm">Abertura</option>
                    <option value="planejada">Data Planejada</option>
                    <option value="conclusao">Conclusão</option>
                    <option value="aprovacao">Aprovação</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-[#4b5563] dark:text-slate-400 mb-0.5">
                    Data inicial
                  </label>
                  <input
                    type="date"
                    value={filters.dateFrom}
                    onChange={(e) =>
                      setFilters((prev) => ({
                        ...prev,
                        dateFrom: e.target.value,
                        periodo: e.target.value || prev.dateTo ? 'personalizado' : prev.periodo,
                      }))
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-[#4b5563] dark:text-slate-400 mb-0.5">
                    Data final
                  </label>
                  <input
                    type="date"
                    value={filters.dateTo}
                    onChange={(e) =>
                      setFilters((prev) => ({
                        ...prev,
                        dateTo: e.target.value,
                        periodo: prev.dateFrom || e.target.value ? 'personalizado' : prev.periodo,
                      }))
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-[#4b5563] dark:text-slate-400 mb-0.5">
                    Finalidade
                  </label>
                  <select
                    value={filters.finalidade}
                    onChange={(e) =>
                      updateFilter('finalidade', e.target.value as 'TODAS' | FinalidadeServico)
                    }
                    className="w-full px-2.5 py-2 rounded-lg border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    <option value="TODAS">Todas</option>
                    {(Object.keys(FINALIDADE_LABELS) as FinalidadeServico[]).map((fin) => (
                      <option key={fin} value={fin}>
                        {FINALIDADE_LABELS[fin]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-[#4b5563] dark:text-slate-400 mb-0.5">
                    Prioridade
                  </label>
                  <select
                    value={filters.prioridade}
                    onChange={(e) =>
                      updateFilter('prioridade', e.target.value as 'TODAS' | Prioridade)
                    }
                    className="w-full px-2.5 py-2 rounded-lg border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    <option value="TODAS">Todas</option>
                    <option value="BAIXA">Baixa</option>
                    <option value="MEDIA">Média</option>
                    <option value="ALTA">Alta</option>
                    <option value="URGENTE">Urgente</option>
                    <option value="EMERGENCIA">Emergência</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-[#4b5563] dark:text-slate-400 mb-0.5">
                    Tipo de atendimento
                  </label>
                  <select
                    value={filters.tipoAtendimento}
                    onChange={(e) =>
                      updateFilter('tipoAtendimento', e.target.value as 'TODOS' | TipoAtendimento)
                    }
                    className="w-full px-2.5 py-2 rounded-lg border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    <option value="TODOS">Todos</option>
                    <option value="INTERNO">Equipe Interna</option>
                    <option value="EXTERNO">Empresa Terceira</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-[#4b5563] dark:text-slate-400 mb-0.5">
                    Etiqueta de classificação
                  </label>
                  <select
                    value={filters.etiqueta}
                    onChange={(e) => updateFilter('etiqueta', e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    <option value="TODAS">Todas</option>
                    {filterOptions.etiquetas.map((et) => (
                      <option key={et} value={et}>
                        {et}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-[#4b5563] dark:text-slate-400 mb-0.5">
                    Tipo de resíduo
                  </label>
                  <select
                    value={filters.residuo}
                    onChange={(e) => updateFilter('residuo', e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    <option value="TODOS">Todos</option>
                    {filterOptions.residuos.map((res) => (
                      <option key={res} value={res}>
                        {res}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-[#4b5563] dark:text-slate-400 mb-0.5">
                    Autorização (Equip.)
                  </label>
                  <select
                    value={filters.autorizacao}
                    onChange={(e) =>
                      updateFilter('autorizacao', e.target.value as 'TODAS' | EquipmentAuthStatus)
                    }
                    className="w-full px-2.5 py-2 rounded-lg border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    <option value="TODAS">Todas</option>
                    {(Object.keys(AUTH_LABELS) as EquipmentAuthStatus[]).map((st) => (
                      <option key={st} value={st}>
                        {AUTH_LABELS[st]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-[#4b5563] dark:text-slate-400 mb-0.5">
                    Avaliação da supervisão
                  </label>
                  <select
                    value={filters.avaliacao}
                    onChange={(e) => updateFilter('avaliacao', e.target.value as AvaliacaoFiltro)}
                    className="w-full px-2.5 py-2 rounded-lg border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    <option value="TODAS">Todas</option>
                    <option value="APROVADO">Aprovado</option>
                    <option value="PENDENCIAS">Pendências</option>
                    <option value="REPROVADO">Reprovado</option>
                    <option value="SEM_AVALIACAO">Sem avaliação</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Grupo 2: Localização, Pessoas & Terceiros */}
            <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800/80">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#004B8D] dark:text-sky-400">
                2. Localização, Pessoas &amp; Terceiros
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
                <div>
                  <label className="block text-[10px] font-bold text-[#4b5563] dark:text-slate-400 mb-0.5">
                    Ambiente / Unidade Móvel
                  </label>
                  <select
                    value={filters.ambiente}
                    onChange={(e) => updateFilter('ambiente', e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    <option value="TODOS">Todos</option>
                    {filterOptions.ambientes.map(([code, label]) => (
                      <option key={code} value={code}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-[#4b5563] dark:text-slate-400 mb-0.5">
                    Bloco / Pavimento
                  </label>
                  <select
                    value={filters.bloco}
                    onChange={(e) => updateFilter('bloco', e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    <option value="TODOS">Todos</option>
                    {filterOptions.blocos.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-[#4b5563] dark:text-slate-400 mb-0.5">
                    Setor
                  </label>
                  <select
                    value={filters.setor}
                    onChange={(e) => updateFilter('setor', e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    <option value="TODOS">Todos</option>
                    {filterOptions.setores.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-[#4b5563] dark:text-slate-400 mb-0.5">
                    Localização SAP
                  </label>
                  <input
                    type="text"
                    value={filters.localizacaoSap}
                    onChange={(e) => updateFilter('localizacaoSap', e.target.value)}
                    placeholder="Ex.: 20920001"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-[#4b5563] dark:text-slate-400 mb-0.5">
                    Solicitante
                  </label>
                  <select
                    value={filters.solicitante}
                    onChange={(e) => updateFilter('solicitante', e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    <option value="TODOS">Todos</option>
                    {filterOptions.solicitantes.map(([key, label]) => (
                      <option key={key} value={key}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-[#4b5563] dark:text-slate-400 mb-0.5">
                    Técnico / Oficial
                  </label>
                  <select
                    value={filters.tecnico}
                    onChange={(e) => updateFilter('tecnico', e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    <option value="TODOS">Todos</option>
                    <option value="SEM_DESIGNADO">Sem técnico designado</option>
                    {filterOptions.tecnicos.map((tec) => (
                      <option key={tec} value={tec}>
                        {tec}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-[#4b5563] dark:text-slate-400 mb-0.5">
                    Aprovador / Supervisor
                  </label>
                  <select
                    value={filters.aprovador}
                    onChange={(e) => updateFilter('aprovador', e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    <option value="TODOS">Todos</option>
                    {filterOptions.aprovadores.map((ap) => (
                      <option key={ap} value={ap}>
                        {ap}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2 lg:col-span-1">
                  <label className="block text-[10px] font-bold text-[#4b5563] dark:text-slate-400 mb-0.5">
                    Equipamento / Patrimônio / Série
                  </label>
                  <input
                    type="text"
                    value={filters.equipamento}
                    onChange={(e) => updateFilter('equipamento', e.target.value)}
                    placeholder="Ex.: CNC, PAT-40821"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[10px] font-bold text-[#4b5563] dark:text-slate-400 mb-0.5">
                    Empresa Terceira / Processo Compra SAP
                  </label>
                  <input
                    type="text"
                    value={filters.terceiroSap}
                    onChange={(e) => updateFilter('terceiroSap', e.target.value)}
                    placeholder="Nome do fornecedor ou nº SAP..."
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>
              </div>
            </div>

            {/* Grupo 3: Evidências, SST (ARPT), Materiais, HHT & Ordenação */}
            <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800/80">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                3. Evidências, SST (ARPT), Materiais, HHT &amp; Ordenação
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 gap-2">
                <div>
                  <label className="block text-[10px] font-bold text-[#4b5563] dark:text-slate-400 mb-0.5">
                    ARPT (SST)
                  </label>
                  <select
                    value={filters.arpt}
                    onChange={(e) => updateFilter('arpt', e.target.value as ArptFiltro)}
                    className="w-full px-2.5 py-2 rounded-lg border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    <option value="TODOS">Todas</option>
                    <option value="EXIGE">Exige ARPT</option>
                    <option value="PREENCHIDA">ARPT preenchida</option>
                    <option value="NAO_EXIGE">Não exige ARPT</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-[#4b5563] dark:text-slate-400 mb-0.5">
                    Fotos Antes
                  </label>
                  <select
                    value={filters.fotosAntes}
                    onChange={(e) => updateFilter('fotosAntes', e.target.value as BinaryFiltro)}
                    className="w-full px-2.5 py-2 rounded-lg border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    <option value="TODOS">Todas</option>
                    <option value="COM">Com foto(s)</option>
                    <option value="SEM">Sem fotos</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-[#4b5563] dark:text-slate-400 mb-0.5">
                    Fotos Depois
                  </label>
                  <select
                    value={filters.fotosDepois}
                    onChange={(e) => updateFilter('fotosDepois', e.target.value as BinaryFiltro)}
                    className="w-full px-2.5 py-2 rounded-lg border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    <option value="TODOS">Todas</option>
                    <option value="COM">Com foto(s)</option>
                    <option value="SEM">Sem fotos</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-[#4b5563] dark:text-slate-400 mb-0.5">
                    Materiais / Peças
                  </label>
                  <select
                    value={filters.materiais}
                    onChange={(e) => updateFilter('materiais', e.target.value as MateriaisFiltro)}
                    className="w-full px-2.5 py-2 rounded-lg border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    <option value="TODOS">Todos</option>
                    <option value="COM">Com materiais</option>
                    <option value="SEM">Sem materiais</option>
                    {(Object.keys(MATERIAL_STATUS_LABELS) as StatusMaterial[]).map((ms) => (
                      <option key={ms} value={ms}>
                        {MATERIAL_STATUS_LABELS[ms]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-[#4b5563] dark:text-slate-400 mb-0.5">
                    HHT mín. (h)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.25"
                    value={filters.hhtMin}
                    onChange={(e) => updateFilter('hhtMin', e.target.value)}
                    placeholder="0.00"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-[#4b5563] dark:text-slate-400 mb-0.5">
                    HHT máx. (h)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.25"
                    value={filters.hhtMax}
                    onChange={(e) => updateFilter('hhtMax', e.target.value)}
                    placeholder="∞"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-[#4b5563] dark:text-slate-400 mb-0.5">
                    Ordenação
                  </label>
                  <select
                    value={filters.ordenacao}
                    onChange={(e) => updateFilter('ordenacao', e.target.value as SortOption)}
                    className="w-full px-2.5 py-2 rounded-lg border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold"
                  >
                    {(Object.keys(SORT_LABELS) as SortOption[]).map((opt) => (
                      <option key={opt} value={opt}>
                        {SORT_LABELS[opt]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Chips removíveis dos filtros ativos */}
        {activeFilterChips.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800/80">
            <span className="text-[10px] font-bold uppercase text-[#4b5563] dark:text-slate-400 mr-1">
              Ativos:
            </span>
            {activeFilterChips.map((chip) => (
              <button
                key={chip.key}
                type="button"
                onClick={chip.onClear}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 border border-[#d8d9e0] dark:border-slate-700 text-[11px] font-semibold text-[#0f172a] dark:text-slate-200 hover:bg-red-50 hover:border-red-300 hover:text-[#b01020] dark:hover:bg-red-950/40 dark:hover:text-red-300 cursor-pointer"
              >
                <span>{chip.label}</span>
                <X className="w-3 h-3" />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Área de Relatório (Pronta para Impressão / PDF) */}
      <div id="print-area" className="space-y-5">
        {/* Cabeçalho exclusivo de impressão */}
        <div className="hidden print:flex items-start justify-between gap-4 border-b-2 border-[#b01020] pb-3 mb-4">
          <div>
            <h1 className="text-lg font-black text-[#b01020]">
              ESCOLA SENAI DE OURINHOS (7.94) — RELATÓRIO DE CONFERÊNCIA
            </h1>
            <p className="text-xs text-slate-600">
              Serviços de Manutenção Executados (Norma Operacional FR.7.94-36) • Emitido em {emittedAt}
            </p>
            {activeFilterChips.length > 0 && (
              <p className="text-[10px] text-slate-700 mt-1">
                <strong>Filtros aplicados:</strong> {activeFilterChips.map((c) => c.label).join(' • ')}
              </p>
            )}
          </div>
          <div className="text-right text-xs font-mono shrink-0">
            <div>{filtrados.length} O.S.</div>
            <div className="font-bold">{totalHHTFiltrado.toFixed(2)}h HHT</div>
          </div>
        </div>

        {filtrados.length === 0 ? (
          <div className="bg-white dark:bg-[#111827] border border-dashed border-[#d8d9e0] dark:border-slate-700 rounded-2xl p-10 text-center text-sm text-[#4b5563] dark:text-slate-400">
            Nenhum serviço encontrado com os filtros atuais. Altere o filtro de status para{' '}
            <strong>"Todas as O.S."</strong> ou clique em <strong>"Limpar"</strong>.
          </div>
        ) : (
          filtrados.map((ticket) => {
            const st = STATUS_BADGE[ticket.status] || {
              label: ticket.status,
              cls: 'bg-slate-200 text-slate-800',
            };
            const CatIcon =
              ticket.categoria === 'EQUIPAMENTO'
                ? Wrench
                : ticket.categoria === 'UNIDADE_MOVEL' || ticket.categoria === 'TRANSPORTE'
                ? Truck
                : ticket.categoria === 'COLETA_RESIDUOS'
                ? Recycle
                : Building2;

            return (
              <article
                key={ticket.id}
                className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs print:border-2 print:border-slate-400 print:rounded-lg print:shadow-none print:break-inside-avoid"
              >
                {/* Cabeçalho do Card/Relatório */}
                <div className="bg-slate-50 dark:bg-slate-800/70 px-5 py-3.5 border-b border-[#d8d9e0] dark:border-slate-700 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span className="font-mono text-sm font-black text-[#b01020] dark:text-red-400">
                      {ticket.numeroOS}
                    </span>
                    <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase ${st.cls}`}>
                      {st.label}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#004B8D] dark:text-sky-400">
                      <CatIcon className="w-3.5 h-3.5" />
                      {CATEGORY_LABELS[ticket.categoria] || ticket.categoria}
                    </span>
                    <span className="text-[11px] font-semibold text-[#4b5563] dark:text-slate-400">
                      • {FINALIDADE_LABELS[ticket.finalidade] || ticket.finalidade} • {ticket.prioridade}
                    </span>
                    {ticket.exigeArpt && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 dark:bg-amber-950/70 dark:text-amber-300 text-[10px] font-extrabold uppercase">
                        <ShieldAlert className="w-3 h-3" />
                        {ticket.arptDados ? 'ARPT Preenchida' : 'Exige ARPT'}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="inline-flex items-center gap-1 font-mono text-xs font-extrabold text-[#004B8D] dark:text-sky-400">
                      <Clock className="w-3.5 h-3.5" />
                      {(ticket.totalHHT || 0).toFixed(2)}h HHT
                    </span>
                    <button
                      type="button"
                      onClick={() => onSelectTicket(ticket)}
                      className="print:hidden inline-flex items-center gap-1 px-3 py-1 rounded-lg border border-[#d8d9e0] dark:border-slate-600 text-xs font-bold hover:bg-[#b01020] hover:text-white hover:border-[#b01020] transition-colors cursor-pointer"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>{ticket.status === 'aguardando_aprovacao' ? 'Conferir / Aprovar' : 'Abrir O.S.'}</span>
                    </button>
                  </div>
                </div>

                <div className="p-5 space-y-5 text-xs sm:text-sm">
                  {/* 1. Descrição da Solicitação */}
                  <section className="space-y-2">
                    <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-[#b01020] dark:text-red-400">
                      1. Descrição da Solicitação
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-xs">
                      <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/70">
                        <div className="flex items-center gap-1 font-bold">
                          <MapPin className="w-3.5 h-3.5 text-[#b01020] shrink-0" />
                          <span className="truncate">{ticket.ambiente.localNome}</span>
                        </div>
                        <div className="text-[#4b5563] dark:text-slate-400 mt-0.5">
                          {ticket.ambiente.codigo} • {ticket.ambiente.bloco} • {ticket.ambiente.setor}
                        </div>
                        {ticket.ambiente.localizacaoSap && (
                          <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400 mt-0.5 truncate" title={ticket.ambiente.localizacaoSap}>
                            {ticket.ambiente.localizacaoSap}
                          </div>
                        )}
                      </div>
                      <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/70">
                        <div className="font-bold">Solicitante: {ticket.solicitante.nome}</div>
                        <div className="text-[#4b5563] dark:text-slate-400 mt-0.5">
                          NIF: {ticket.solicitante.nif} • {ticket.solicitante.email}
                        </div>
                      </div>
                      <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/70">
                        <div className="font-bold">Aberta em:</div>
                        <div className="font-mono text-[#4b5563] dark:text-slate-400 mt-0.5">
                          {new Date(ticket.criadoEm).toLocaleString('pt-BR')}
                        </div>
                        {ticket.planejamento?.dataPlanejada && (
                          <div className="text-[10px] text-[#4b5563] dark:text-slate-400 mt-0.5">
                            Planejada: <span className="font-mono">{ticket.planejamento.dataPlanejada}</span>
                          </div>
                        )}
                      </div>
                    </div>

                    {ticket.equipamento?.nome && (
                      <div className="text-xs px-3 py-1.5 rounded-lg bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-900">
                        <strong>Equipamento:</strong> {ticket.equipamento.nome}
                        {ticket.equipamento.patrimonio && ` • Patrimônio: ${ticket.equipamento.patrimonio}`}
                        {ticket.equipamento.serie && ` • Série: ${ticket.equipamento.serie}`}
                      </div>
                    )}

                    {(ticket.autorizacao?.terceiroEmpresa ||
                      ticket.autorizacao?.terceiroSapProcesso ||
                      (ticket.autorizacao?.status && ticket.autorizacao.status !== 'NAO_APLICAVEL')) && (
                      <div className="text-xs px-3 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span className="inline-flex items-center gap-1 font-bold text-amber-900 dark:text-amber-300">
                          <Briefcase className="w-3.5 h-3.5" />
                          Autorização: {AUTH_LABELS[ticket.autorizacao.status]}
                        </span>
                        {ticket.autorizacao.terceiroEmpresa && (
                          <span>
                            <strong>Terceiro:</strong> {ticket.autorizacao.terceiroEmpresa}
                          </span>
                        )}
                        {ticket.autorizacao.terceiroSapProcesso && (
                          <span className="font-mono">
                            <strong>SAP:</strong> {ticket.autorizacao.terceiroSapProcesso}
                          </span>
                        )}
                        {ticket.autorizacao.terceiroValorFinal !== undefined && (
                          <span className="font-mono">
                            <strong>Valor:</strong> R$ {Number(ticket.autorizacao.terceiroValorFinal).toFixed(2)}
                          </span>
                        )}
                      </div>
                    )}

                    {ticket.categoria === 'TRANSPORTE' && ticket.transporte && (
                      <div className="text-xs px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800/60 border border-[#d8d9e0] dark:border-slate-700 flex flex-wrap items-center gap-x-2 gap-y-1">
                        <Truck className="w-3.5 h-3.5 text-[#004B8D] dark:text-sky-400" />
                        <span>
                          <strong>Carga ({ticket.transporte.tipoCarga}):</strong> {ticket.transporte.descricao || '—'}
                          {ticket.transporte.patrimonio && ` (Pat. ${ticket.transporte.patrimonio})`}
                        </span>
                        {(ticket.transporte.origem || ticket.transporte.destino) && (
                          <span className="inline-flex items-center gap-1 font-semibold">
                            <span>{ticket.transporte.origem || '—'}</span>
                            <ArrowRight className="w-3 h-3" />
                            <span>{ticket.transporte.destino || '—'}</span>
                          </span>
                        )}
                      </div>
                    )}

                    {ticket.residuosTipos && ticket.residuosTipos.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 text-xs">
                        <span className="font-bold text-teal-800 dark:text-teal-300">Tipos de resíduo:</span>
                        {ticket.residuosTipos.map((tipo) => (
                          <span
                            key={tipo}
                            className="px-2 py-0.5 rounded-full bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-900 text-teal-800 dark:text-teal-300 font-semibold text-[11px]"
                          >
                            {tipo}
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="p-3.5 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900/50 leading-relaxed whitespace-pre-wrap">
                      {ticket.descricao || (
                        <span className="italic text-[#4b5563] dark:text-slate-400">
                          {ticket.categoria === 'COLETA_RESIDUOS'
                            ? 'Coleta de resíduos sem observação adicional.'
                            : 'Sem descrição informada.'}
                        </span>
                      )}
                    </div>
                  </section>

                  {/* 2. Histórico do que foi Realizado */}
                  <section className="space-y-2.5">
                    <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-[#004B8D] dark:text-sky-400">
                      2. Histórico do que foi Realizado
                    </h3>

                    <div className="space-y-2 border-l-2 border-[#004B8D]/40 dark:border-sky-500/40 pl-4 text-xs">
                      <div>
                        <div className="font-bold">Triagem &amp; Equipe Designada ({ticket.tipoAtendimento})</div>
                        <div className="text-[#4b5563] dark:text-slate-400">
                          {ticket.necessidadeAvaliada
                            ? `Necessidade: ${ticket.necessidadeAvaliada}`
                            : 'Sem parecer de triagem detalhado.'}
                          {ticket.etiquetas.length > 0 && ` • Etiquetas: ${ticket.etiquetas.join(', ')}`}
                        </div>
                        <div className="text-[#374151] dark:text-slate-300 mt-0.5">
                          <strong>Oficiais designados:</strong>{' '}
                          {ticket.tecnicosDesignados.length > 0
                            ? ticket.tecnicosDesignados.map((d) => (d.papel ? `${d.nome} (${d.papel})` : d.nome)).join(', ')
                            : 'Não designado'}
                        </div>
                      </div>

                      {ticket.workLogs.length > 0 && (
                        <div>
                          <div className="font-bold">Apontamentos de Horas (HHT)</div>
                          <ul className="mt-1 space-y-1">
                            {ticket.workLogs.map((wl) => (
                              <li key={wl.id} className="text-[#374151] dark:text-slate-300">
                                <span className="font-semibold">{wl.auxiliarNome}</span>{' '}
                                <span className="font-mono text-[#4b5563] dark:text-slate-400">
                                  ({wl.dataExecucao} • {wl.horaInicio}–{wl.horaTermino} ={' '}
                                  <strong>{Number(wl.horasTrabalhadas).toFixed(2)}h</strong>)
                                </span>
                                {wl.observacao && ` — ${wl.observacao}`}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      <div>
                        <div className="font-bold">Relato Técnico da Execução</div>
                        <div className="p-2.5 mt-1 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 whitespace-pre-wrap">
                          {ticket.execucao?.relatoTecnico || (
                            <span className="italic text-[#4b5563] dark:text-slate-400">
                              Nenhum relato técnico registrado até o momento.
                            </span>
                          )}
                        </div>
                      </div>

                      {ticket.materiais.length > 0 && (
                        <div>
                          <div className="font-bold flex items-center gap-1">
                            <Package className="w-3.5 h-3.5" />
                            <span>Materiais / Peças</span>
                          </div>
                          <div className="flex flex-wrap gap-1.5 mt-1">
                            {ticket.materiais.map((m) => (
                              <span
                                key={m.id}
                                className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px]"
                              >
                                {m.quantidade}x {m.descricao} ({MATERIAL_STATUS_LABELS[m.statusCompra] || m.statusCompra})
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                      <div>
                        <div className="font-bold flex items-center gap-1">
                          {ticket.avaliacao ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                              <span>Avaliação da Supervisão ({ticket.avaliacao.status})</span>
                            </>
                          ) : (
                            <>
                              <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                              <span>Aguardando conferência/aprovação final</span>
                            </>
                          )}
                        </div>
                        {ticket.avaliacao && (
                          <div className="text-[#374151] dark:text-slate-300 mt-0.5 flex items-center gap-1.5 flex-wrap">
                            <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
                            <span>
                              {ticket.avaliacao.validadoPor.nome} (NIF {ticket.avaliacao.validadoPor.nif}) em{' '}
                              {new Date(ticket.avaliacao.validadoPor.validadoEm).toLocaleString('pt-BR')}
                            </span>
                            {ticket.avaliacao.observacoes && (
                              <span className="w-full italic text-[#4b5563] dark:text-slate-400">
                                "{ticket.avaliacao.observacoes}"
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </section>

                  {/* 3. Comparativo Fotográfico Antes × Depois */}
                  <section className="space-y-2">
                    <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                      <Camera className="w-3.5 h-3.5" />
                      <span>3. Registro Fotográfico — Antes × Depois</span>
                    </h3>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="rounded-xl border border-[#d8d9e0] dark:border-slate-700 p-3 bg-slate-50/60 dark:bg-slate-800/30">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-[11px] font-extrabold uppercase px-2 py-0.5 rounded bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300">
                            Antes (Abertura)
                          </span>
                          <span className="text-[11px] font-mono text-[#4b5563] dark:text-slate-400">
                            {ticket.fotosAvaria.length} foto(s)
                          </span>
                        </div>
                        {ticket.fotosAvaria.length === 0 ? (
                          <p className="text-xs italic text-[#4b5563] dark:text-slate-400 py-4 text-center">
                            Sem foto de abertura registrada.
                          </p>
                        ) : (
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                            {ticket.fotosAvaria.map((url, idx) => (
                              <button
                                type="button"
                                key={idx}
                                onClick={() => setLightboxUrl(url)}
                                className="aspect-square rounded-lg overflow-hidden border border-[#d8d9e0] dark:border-slate-700 cursor-pointer hover:opacity-90 transition-opacity"
                              >
                                <img src={url} alt={`Antes ${idx + 1}`} className="w-full h-full object-cover" />
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="rounded-xl border border-[#d8d9e0] dark:border-slate-700 p-3 bg-slate-50/60 dark:bg-slate-800/30">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-[11px] font-extrabold uppercase px-2 py-0.5 rounded bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-300">
                            Depois (Conclusão)
                          </span>
                          <span className="text-[11px] font-mono text-[#4b5563] dark:text-slate-400">
                            {(ticket.execucao?.fotosConclusao || []).length} foto(s)
                          </span>
                        </div>
                        {(ticket.execucao?.fotosConclusao || []).length === 0 ? (
                          <p className="text-xs italic text-[#4b5563] dark:text-slate-400 py-4 text-center">
                            Sem foto de conclusão registrada.
                          </p>
                        ) : (
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                            {(ticket.execucao?.fotosConclusao || []).map((url, idx) => (
                              <button
                                type="button"
                                key={idx}
                                onClick={() => setLightboxUrl(url)}
                                className="aspect-square rounded-lg overflow-hidden border border-[#d8d9e0] dark:border-slate-700 cursor-pointer hover:opacity-90 transition-opacity"
                              >
                                <img src={url} alt={`Depois ${idx + 1}`} className="w-full h-full object-cover" />
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </section>
                </div>
              </article>
            );
          })
        )}
      </div>

      {/* Lightbox para ampliar foto */}
      {lightboxUrl && (
        <div
          onClick={() => setLightboxUrl(null)}
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4 print:hidden cursor-zoom-out"
        >
          <button
            type="button"
            onClick={() => setLightboxUrl(null)}
            aria-label="Fechar foto ampliada"
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={lightboxUrl}
            alt="Evidência ampliada"
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[90vh] rounded-xl shadow-2xl object-contain cursor-default"
          />
        </div>
      )}
    </div>
  );
};
