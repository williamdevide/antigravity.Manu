import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  Eye,
  Filter,
  Info,
  KeyRound,
  Printer,
  RefreshCw,
  RotateCcw,
  ScrollText,
  Search,
  ShieldAlert,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import {
  AuditChainVerification,
  AuditLogEntry,
  AuditLogFilters,
  AuditLogStats,
  AuditModule,
  AuditOperation,
  AuditSeverity,
  UserProfile,
} from '../types';
import { useAuth } from '../contexts/AuthContext';
import { MaintenanceService } from '../services/maintenanceService';
import { exportAuditLogsCsv, printAuditReport } from '../utils/auditExport';

interface AuditLogsViewProps {
  users: UserProfile[];
  onSelectTicketId?: (ticketId: string) => void;
}

type PeriodPreset = 'hoje' | '7d' | '30d' | 'tudo' | 'custom';

const PAGE_SIZE = 50;

const MODULE_OPTIONS: Array<{ value: AuditModule | 'TODOS'; label: string }> = [
  { value: 'TODOS', label: 'Todos os Módulos' },
  { value: 'OS', label: 'Ordens de Serviço' },
  { value: 'LIMPEZA', label: 'Limpeza' },
  { value: 'RESIDUOS', label: 'Resíduos' },
  { value: 'USUARIOS', label: 'Usuários' },
  { value: 'AMBIENTES', label: 'Ambientes' },
  { value: 'CADASTROS', label: 'Cadastros' },
  { value: 'SEGURANCA', label: 'Segurança' },
  { value: 'DOCUMENTOS', label: 'Documentos' },
  { value: 'SISTEMA', label: 'Sistema' },
];

const MODULE_LABELS: Record<AuditModule, string> = {
  OS: 'O.S.',
  LIMPEZA: 'Limpeza',
  RESIDUOS: 'Resíduos',
  USUARIOS: 'Usuários',
  AMBIENTES: 'Ambientes',
  CADASTROS: 'Cadastros',
  SEGURANCA: 'Segurança',
  DOCUMENTOS: 'Documentos',
  SISTEMA: 'Sistema',
};

const OPERATION_LABELS: Record<AuditOperation, string> = {
  INSERT: 'Criação',
  UPDATE: 'Alteração',
  DELETE: 'Exclusão',
  ACTION: 'Ação',
};

const SEVERITY_META: Record<
  AuditSeverity,
  { label: string; badgeCls: string; icon: React.ComponentType<{ className?: string }> }
> = {
  INFO: {
    label: 'Info',
    badgeCls:
      'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800',
    icon: Info,
  },
  WARN: {
    label: 'Alerta',
    badgeCls:
      'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
    icon: AlertTriangle,
  },
  CRITICAL: {
    label: 'Crítico',
    badgeCls:
      'bg-red-50 text-red-800 border-red-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-800',
    icon: ShieldAlert,
  },
};

const OPERATION_BADGE: Record<AuditOperation, string> = {
  INSERT:
    'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
  UPDATE:
    'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
  DELETE:
    'bg-red-50 text-red-800 border-red-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-800',
  ACTION:
    'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700',
};

const ORIGIN_LABELS: Record<string, string> = {
  db_trigger: 'Trigger BD',
  rpc: 'RPC',
  app: 'Aplicação',
  auth: 'Auth',
};

const EMPTY_STATS: AuditLogStats = {
  totalPeriodo: 0,
  criticos: 0,
  alertas: 0,
  atoresUnicos: 0,
  porModulo: {},
};

function toLocalYmd(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function getPresetRange(preset: PeriodPreset): { from: string; to: string } {
  const today = new Date();
  const to = toLocalYmd(today);
  if (preset === 'hoje') return { from: to, to };
  if (preset === '7d') {
    const start = new Date(today);
    start.setDate(start.getDate() - 6);
    return { from: toLocalYmd(start), to };
  }
  if (preset === '30d') {
    const start = new Date(today);
    start.setDate(start.getDate() - 29);
    return { from: toLocalYmd(start), to };
  }
  return { from: '', to: '' };
}

function localDateStartIso(ymd: string): string | undefined {
  if (!ymd) return undefined;
  const parts = ymd.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return undefined;
  return new Date(parts[0], parts[1] - 1, parts[2], 0, 0, 0, 0).toISOString();
}

function localDateEndIso(ymd: string): string | undefined {
  if (!ymd) return undefined;
  const parts = ymd.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return undefined;
  return new Date(parts[0], parts[1] - 1, parts[2], 23, 59, 59, 999).toISOString();
}

function formatDateTimeBR(value?: string | null): string {
  if (!value) return '—';
  const dt = new Date(value);
  if (Number.isNaN(dt.getTime())) return String(value);
  return dt.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function canonicalStringify(value: unknown): string {
  if (value === null || value === undefined) return 'null';
  if (typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) {
    return `[${value.map((v) => canonicalStringify(v)).join(',')}]`;
  }
  const obj = value as Record<string, unknown>;
  const sortedKeys = Object.keys(obj).sort();
  return `{${sortedKeys.map((k) => `${JSON.stringify(k)}:${canonicalStringify(obj[k])}`).join(',')}}`;
}

function isIsoDateLike(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})?)?$/.test(value);
}

function formatDiffValue(value: unknown): { text: string; isJson: boolean } {
  if (value === null || value === undefined) {
    return { text: '—', isJson: false };
  }
  if (typeof value === 'boolean') {
    return { text: value ? 'Sim' : 'Não', isJson: false };
  }
  if (typeof value === 'number') {
    return { text: new Intl.NumberFormat('pt-BR').format(value), isJson: false };
  }
  if (typeof value === 'string') {
    if (value === '') return { text: '(vazio)', isJson: false };
    if (isIsoDateLike(value)) {
      if (value.length === 10) {
        const [y, m, d] = value.split('-');
        return { text: `${d}/${m}/${y}`, isJson: false };
      }
      return { text: formatDateTimeBR(value), isJson: false };
    }
    return { text: value, isJson: false };
  }
  try {
    return { text: JSON.stringify(value, null, 2), isJson: true };
  } catch {
    return { text: String(value), isJson: false };
  }
}

function summarizeEntry(entry: AuditLogEntry): string {
  if (entry.camposAlterados && entry.camposAlterados.length > 0) {
    const shown = entry.camposAlterados.slice(0, 4).join(', ');
    const extra = entry.camposAlterados.length > 4 ? ` +${entry.camposAlterados.length - 4}` : '';
    return `${shown}${extra}`;
  }
  if (entry.entidadeLabel) return entry.entidadeLabel;
  if (entry.detalhes && Object.keys(entry.detalhes).length > 0) {
    const entries = Object.entries(entry.detalhes).slice(0, 2);
    return entries
      .map(([k, v]) => `${k}: ${typeof v === 'object' ? '[dados]' : String(v ?? '—').slice(0, 28)}`)
      .join(' • ');
  }
  return '—';
}

interface DiffRow {
  key: string;
  before: unknown;
  after: unknown;
  status: 'added' | 'removed' | 'changed' | 'unchanged';
}

function buildDiffRows(entry: AuditLogEntry): DiffRow[] {
  const beforeObj = entry.dadosAnteriores || null;
  const afterObj = entry.dadosNovos || null;
  if (!beforeObj && !afterObj) return [];

  const keySet = new Set<string>([
    ...Object.keys(beforeObj || {}),
    ...Object.keys(afterObj || {}),
  ]);
  const changedHint = new Set(entry.camposAlterados || []);

  const rows: DiffRow[] = Array.from(keySet).map((key) => {
    const hasBefore = beforeObj !== null && Object.prototype.hasOwnProperty.call(beforeObj, key);
    const hasAfter = afterObj !== null && Object.prototype.hasOwnProperty.call(afterObj, key);
    const before = hasBefore ? beforeObj[key] : undefined;
    const after = hasAfter ? afterObj[key] : undefined;

    if (!hasBefore && hasAfter) return { key, before, after, status: 'added' };
    if (hasBefore && !hasAfter) return { key, before, after, status: 'removed' };
    const equal = canonicalStringify(before) === canonicalStringify(after);
    if (!equal || changedHint.has(key)) {
      return { key, before, after, status: 'changed' };
    }
    return { key, before, after, status: 'unchanged' };
  });

  const order: Record<DiffRow['status'], number> = {
    changed: 0,
    added: 1,
    removed: 2,
    unchanged: 3,
  };
  return rows.sort((a, b) => {
    const diff = order[a.status] - order[b.status];
    return diff !== 0 ? diff : a.key.localeCompare(b.key, 'pt-BR');
  });
}

// =============================================================================
// COMPONENTE PRINCIPAL
// =============================================================================

export const AuditLogsView: React.FC<AuditLogsViewProps> = ({ users, onSelectTicketId }) => {
  const { canViewAudit } = useAuth();

  const initialRange = getPresetRange('30d');
  const [periodPreset, setPeriodPreset] = useState<PeriodPreset>('30d');
  const [dateFrom, setDateFrom] = useState<string>(initialRange.from);
  const [dateTo, setDateTo] = useState<string>(initialRange.to);
  const [modulo, setModulo] = useState<AuditModule | 'TODOS'>('TODOS');
  const [operacao, setOperacao] = useState<AuditOperation | 'TODAS'>('TODAS');
  const [severidade, setSeveridade] = useState<AuditSeverity | 'TODAS'>('TODAS');
  const [actorId, setActorId] = useState<string>('');
  const [searchInput, setSearchInput] = useState<string>('');
  const [debouncedSearch, setDebouncedSearch] = useState<string>('');
  const [page, setPage] = useState<number>(1);
  const [refreshTick, setRefreshTick] = useState<number>(0);

  const [items, setItems] = useState<AuditLogEntry[]>([]);
  const [total, setTotal] = useState<number>(0);
  const [stats, setStats] = useState<AuditLogStats>(EMPTY_STATS);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);

  const [isVerifying, setIsVerifying] = useState<boolean>(false);
  const [chainStatus, setChainStatus] = useState<AuditChainVerification | null>(null);
  const [chainError, setChainError] = useState<string | null>(null);

  const [isExportingCsv, setIsExportingCsv] = useState<boolean>(false);
  const [isPrinting, setIsPrinting] = useState<boolean>(false);
  const [isRealtimeLive, setIsRealtimeLive] = useState<boolean>(false);

  const [selectedEntry, setSelectedEntry] = useState<AuditLogEntry | null>(null);
  const [onlyChangedFields, setOnlyChangedFields] = useState<boolean>(false);
  const [copiedHash, setCopiedHash] = useState<'prev' | 'event' | null>(null);

  const noticeTimerRef = useRef<number | null>(null);

  const showNotice = useCallback((type: 'ok' | 'error', text: string) => {
    setNoticeMsg({ type, text });
    if (noticeTimerRef.current) {
      window.clearTimeout(noticeTimerRef.current);
    }
    noticeTimerRef.current = window.setTimeout(() => {
      setNoticeMsg(null);
    }, 4500);
  }, []);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current) {
        window.clearTimeout(noticeTimerRef.current);
      }
    };
  }, []);

  // Debounce da busca textual (300ms)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  // Ordenação alfabética dos usuários no filtro
  const sortedUsers = useMemo(
    () => [...users].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')),
    [users]
  );

  // Filtros ativos enviados à RPC
  const activeFilters = useMemo<AuditLogFilters>(
    () => ({
      search: debouncedSearch || undefined,
      modulo,
      operacao,
      severidade,
      actorId: actorId || undefined,
      dateFrom: localDateStartIso(dateFrom),
      dateTo: localDateEndIso(dateTo),
    }),
    [debouncedSearch, modulo, operacao, severidade, actorId, dateFrom, dateTo]
  );

  // Resumo legível dos filtros para CSV e relatório impresso
  const filtersSummary = useMemo(() => {
    const parts: string[] = [];
    if (dateFrom || dateTo) {
      const f = dateFrom ? dateFrom.split('-').reverse().join('/') : 'início';
      const t = dateTo ? dateTo.split('-').reverse().join('/') : 'hoje';
      parts.push(`Período: ${f} até ${t}`);
    } else {
      parts.push('Período: Todo o histórico');
    }
    if (modulo !== 'TODOS') parts.push(`Módulo: ${MODULE_LABELS[modulo]}`);
    if (operacao !== 'TODAS') parts.push(`Operação: ${OPERATION_LABELS[operacao]}`);
    if (severidade !== 'TODAS') parts.push(`Severidade: ${SEVERITY_META[severidade].label}`);
    if (actorId) {
      const u = users.find((user) => user.uid === actorId);
      parts.push(`Usuário: ${u ? u.nome : actorId}`);
    }
    if (debouncedSearch) parts.push(`Busca: "${debouncedSearch}"`);
    return parts.join(' | ');
  }, [dateFrom, dateTo, modulo, operacao, severidade, actorId, debouncedSearch, users]);

  // Carregamento assíncrono com cancelamento (evita setState síncrono em useEffect)
  useEffect(() => {
    if (!canViewAudit) return;
    let cancelled = false;

    const load = async () => {
      try {
        const result = await MaintenanceService.queryAuditLogs({
          ...activeFilters,
          limit: PAGE_SIZE,
          offset: (page - 1) * PAGE_SIZE,
        });
        if (cancelled) return;
        setItems(result.items);
        setTotal(result.total);
        setStats(result.stats || EMPTY_STATS);
        setErrorMsg(null);
      } catch (err) {
        if (cancelled) return;
        const message =
          err instanceof Error ? err.message : 'Falha ao carregar registros de auditoria.';
        setErrorMsg(message);
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    void load();

    return () => {
      cancelled = true;
    };
  }, [canViewAudit, activeFilters, page, refreshTick]);

  // Assinatura Realtime em public.audit_logs
  useEffect(() => {
    if (!canViewAudit) return;
    let active = true;
    const unsubscribe = MaintenanceService.subscribeAuditLogs(() => {
      if (!active) return;
      setRefreshTick((tick) => tick + 1);
    });
    const readyTimer = window.setTimeout(() => {
      if (active) setIsRealtimeLive(true);
    }, 0);

    return () => {
      active = false;
      window.clearTimeout(readyTimer);
      unsubscribe();
    };
  }, [canViewAudit]);

  // Fecha drawer com Escape
  useEffect(() => {
    if (!selectedEntry) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSelectedEntry(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedEntry]);

  // Handlers de filtro (com atualização do indicador de carregamento)
  const triggerRefresh = useCallback(() => {
    setIsLoading(true);
    setRefreshTick((tick) => tick + 1);
  }, []);

  const handlePresetChange = (preset: PeriodPreset) => {
    const range = getPresetRange(preset);
    setPeriodPreset(preset);
    setDateFrom(range.from);
    setDateTo(range.to);
    setPage(1);
    setIsLoading(true);
  };

  const handleDateFromChange = (value: string) => {
    setPeriodPreset('custom');
    setDateFrom(value);
    setPage(1);
    setIsLoading(true);
  };

  const handleDateToChange = (value: string) => {
    setPeriodPreset('custom');
    setDateTo(value);
    setPage(1);
    setIsLoading(true);
  };

  const handleModuloChange = (value: AuditModule | 'TODOS') => {
    setModulo(value);
    setPage(1);
    setIsLoading(true);
  };

  const handleOperacaoChange = (value: AuditOperation | 'TODAS') => {
    setOperacao(value);
    setPage(1);
    setIsLoading(true);
  };

  const handleSeveridadeChange = (value: AuditSeverity | 'TODAS') => {
    setSeveridade(value);
    setPage(1);
    setIsLoading(true);
  };

  const handleActorChange = (value: string) => {
    setActorId(value);
    setPage(1);
    setIsLoading(true);
  };

  const handleClearFilters = () => {
    const range = getPresetRange('30d');
    setPeriodPreset('30d');
    setDateFrom(range.from);
    setDateTo(range.to);
    setModulo('TODOS');
    setOperacao('TODAS');
    setSeveridade('TODAS');
    setActorId('');
    setSearchInput('');
    setDebouncedSearch('');
    setPage(1);
    setIsLoading(true);
  };

  const handleVerifyChain = async () => {
    setIsVerifying(true);
    setChainError(null);
    try {
      const result = await MaintenanceService.verifyAuditChain();
      setChainStatus(result);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Erro ao verificar integridade da cadeia SHA-256.';
      setChainError(message);
    } finally {
      setIsVerifying(false);
    }
  };

  const handleExportCsv = async () => {
    setIsExportingCsv(true);
    try {
      const result = await MaintenanceService.queryAuditLogs({
        ...activeFilters,
        limit: 2000,
        offset: 0,
      });
      if (result.items.length === 0) {
        showNotice('error', 'Nenhum registro encontrado para exportar com os filtros atuais.');
        return;
      }
      exportAuditLogsCsv(result.items, filtersSummary);
      await MaintenanceService.logOperationalEvent({
        acao: 'EXPORTACAO_AUDITORIA_CSV',
        modulo: 'DOCUMENTOS',
        entidade: 'audit_logs',
        entidadeLabel: `${result.items.length} registros`,
        severidade: 'INFO',
        detalhes: {
          quantidade: result.items.length,
          filtros: filtersSummary,
        },
      });
      showNotice('ok', `CSV exportado com ${result.items.length} registro(s).`);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Erro ao exportar CSV de auditoria.';
      showNotice('error', message);
    } finally {
      setIsExportingCsv(false);
    }
  };

  const handlePrintReport = async () => {
    setIsPrinting(true);
    try {
      const result = await MaintenanceService.queryAuditLogs({
        ...activeFilters,
        limit: 500,
        offset: 0,
      });
      printAuditReport(result.items, result.stats || stats, filtersSummary, chainStatus);
      await MaintenanceService.logOperationalEvent({
        acao: 'IMPRESSAO_RELATORIO_AUDITORIA',
        modulo: 'DOCUMENTOS',
        entidade: 'audit_logs',
        entidadeLabel: `${result.items.length} registros`,
        severidade: 'INFO',
        detalhes: {
          quantidade: result.items.length,
          filtros: filtersSummary,
        },
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Erro ao gerar relatório impresso de auditoria.';
      showNotice('error', message);
    } finally {
      setIsPrinting(false);
    }
  };

  const handleOpenEntry = (entry: AuditLogEntry) => {
    setSelectedEntry(entry);
    setOnlyChangedFields(false);
    setCopiedHash(null);
  };

  const handleCopyHash = async (value: string, kind: 'prev' | 'event') => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedHash(kind);
      window.setTimeout(() => setCopiedHash((curr) => (curr === kind ? null : curr)), 1800);
    } catch {
      showNotice('error', 'Não foi possível copiar o hash para a área de transferência.');
    }
  };

  const moduleDistribution = useMemo(() => {
    const entries = Object.entries(stats.porModulo || {}).filter(([, count]) => count > 0);
    return entries.sort((a, b) => b[1] - a[1]);
  }, [stats.porModulo]);

  const diffRows = useMemo(
    () => (selectedEntry ? buildDiffRows(selectedEntry) : []),
    [selectedEntry]
  );
  const changedCount = useMemo(
    () => diffRows.filter((row) => row.status !== 'unchanged').length,
    [diffRows]
  );
  const visibleDiffRows = useMemo(
    () => (onlyChangedFields ? diffRows.filter((row) => row.status !== 'unchanged') : diffRows),
    [diffRows, onlyChangedFields]
  );

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const startIndex = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const endIndex = Math.min(total, page * PAGE_SIZE);

  // Guarda RBAC — apenas Admin e Gestão
  if (!canViewAudit) {
    return (
      <div className="max-w-xl mx-auto my-10 bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-6 sm:p-8 text-center shadow-xs">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-[#b01020]/10 dark:bg-red-500/15 text-[#b01020] dark:text-red-400 flex items-center justify-center mb-4">
          <ShieldAlert className="w-7 h-7" />
        </div>
        <h2 className="text-lg font-extrabold text-slate-900 dark:text-slate-100">
          Acesso Restrito à Auditoria
        </h2>
        <p className="mt-2 text-sm text-[#4b5563] dark:text-slate-400">
          A visualização da trilha completa de auditoria operacional e verificação de integridade
          criptográfica é exclusiva para perfis <strong>Administrador</strong> e{' '}
          <strong>Gestão</strong>.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Cabeçalho & Barra de Ações */}
      <div className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-xs space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#b01020]/10 dark:bg-red-500/15 text-[#b01020] dark:text-red-400 flex items-center justify-center shrink-0">
              <ScrollText className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-slate-100">
                  Auditoria Operacional 360°
                </h2>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800">
                  <span
                    className={`w-2 h-2 rounded-full bg-emerald-500 ${
                      isRealtimeLive ? 'animate-pulse' : 'opacity-60'
                    }`}
                  />
                  Tempo Real Ativo
                </span>
              </div>
              <p className="text-xs text-[#4b5563] dark:text-slate-400 mt-0.5">
                Registro imutável (WORM) de operações, diffs Antes × Depois e cadeia SHA-256.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleVerifyChain}
              disabled={isVerifying}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#004B8D]/30 bg-[#004B8D]/5 hover:bg-[#004B8D]/10 text-[#004B8D] dark:border-sky-700/60 dark:bg-sky-950/40 dark:hover:bg-sky-900/50 dark:text-sky-300 text-xs font-bold transition disabled:opacity-60 cursor-pointer"
            >
              {isVerifying ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <ShieldCheck className="w-3.5 h-3.5" />
              )}
              <span>Verificar Integridade</span>
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              disabled={isExportingCsv}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs font-bold transition disabled:opacity-60 cursor-pointer"
            >
              {isExportingCsv ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              <span>Exportar CSV</span>
            </button>

            <button
              type="button"
              onClick={handlePrintReport}
              disabled={isPrinting}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#b01020] hover:bg-[#8f0d19] text-white text-xs font-bold transition shadow-xs disabled:opacity-60 cursor-pointer"
            >
              {isPrinting ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Printer className="w-3.5 h-3.5" />
              )}
              <span>Imprimir / PDF</span>
            </button>

            <button
              type="button"
              onClick={triggerRefresh}
              disabled={isLoading}
              aria-label="Atualizar registros de auditoria"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-slate-50 dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold transition disabled:opacity-60 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              <span>Atualizar</span>
            </button>
          </div>
        </div>

        {/* Resultado da Verificação de Integridade SHA-256 */}
        {chainStatus && (
          <div
            className={`flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border text-xs ${
              chainStatus.valid
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-200'
                : 'bg-red-50 border-red-200 text-red-900 dark:bg-red-950/40 dark:border-red-800 dark:text-red-200'
            }`}
          >
            <div className="flex items-center gap-2 font-bold">
              {chainStatus.valid ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <ShieldAlert className="w-4 h-4 shrink-0 text-red-600 dark:text-red-400" />
              )}
              {chainStatus.valid ? (
                <span>Cadeia Íntegra ({chainStatus.totalChecked} registros)</span>
              ) : (
                <span>
                  Quebra detectada: {chainStatus.brokenCount} registro(s) inconsistente(s) • 1º
                  Seq afetado: #{chainStatus.firstBrokenSeq ?? '—'}
                </span>
              )}
            </div>
            <span className="text-[11px] opacity-80">
              Verificado em {formatDateTimeBR(chainStatus.checkedAt)}
            </span>
          </div>
        )}

        {chainError && (
          <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-red-200 bg-red-50 text-red-800 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200 text-xs font-semibold">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{chainError}</span>
          </div>
        )}

        {noticeMsg && (
          <div
            className={`flex items-center justify-between gap-2 px-3.5 py-2 rounded-xl border text-xs font-semibold ${
              noticeMsg.type === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-200'
                : 'bg-red-50 border-red-200 text-red-800 dark:bg-red-950/40 dark:border-red-800 dark:text-red-200'
            }`}
          >
            <span>{noticeMsg.text}</span>
            <button
              type="button"
              onClick={() => setNoticeMsg(null)}
              className="p-0.5 rounded hover:bg-black/5 cursor-pointer"
              aria-label="Fechar aviso"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* 4 Cards KPI + Distribuição por Módulo */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 border-t-4 border-t-[#004B8D] rounded-2xl p-3.5 sm:p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wide text-[#4b5563] dark:text-slate-400">
              Total no Período
            </span>
            <Activity className="w-4 h-4 text-[#004B8D] dark:text-sky-400" />
          </div>
          <p className="mt-1.5 text-2xl font-extrabold text-slate-900 dark:text-slate-100 tabular-nums">
            {stats.totalPeriodo}
          </p>
        </div>

        <div className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 border-t-4 border-t-[#b01020] rounded-2xl p-3.5 sm:p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wide text-[#4b5563] dark:text-slate-400">
              Eventos Críticos
            </span>
            <ShieldAlert className="w-4 h-4 text-[#b01020] dark:text-red-400" />
          </div>
          <p className="mt-1.5 text-2xl font-extrabold text-[#b01020] dark:text-red-400 tabular-nums">
            {stats.criticos}
          </p>
        </div>

        <div className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 border-t-4 border-t-amber-500 rounded-2xl p-3.5 sm:p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wide text-[#4b5563] dark:text-slate-400">
              Alertas / Avisos
            </span>
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          </div>
          <p className="mt-1.5 text-2xl font-extrabold text-amber-700 dark:text-amber-400 tabular-nums">
            {stats.alertas}
          </p>
        </div>

        <div className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 border-t-4 border-t-emerald-600 rounded-2xl p-3.5 sm:p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wide text-[#4b5563] dark:text-slate-400">
              Atores Únicos
            </span>
            <Users className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="mt-1.5 text-2xl font-extrabold text-slate-900 dark:text-slate-100 tabular-nums">
            {stats.atoresUnicos}
          </p>
        </div>
      </div>

      {moduleDistribution.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 px-3.5 py-2.5 bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl">
          <span className="text-[11px] font-bold uppercase tracking-wide text-[#4b5563] dark:text-slate-400 mr-1">
            Módulos:
          </span>
          {moduleDistribution.map(([modKey, count]) => {
            const typedMod = modKey as AuditModule;
            const active = modulo === typedMod;
            return (
              <button
                key={modKey}
                type="button"
                onClick={() => handleModuloChange(active ? 'TODOS' : typedMod)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border transition cursor-pointer ${
                  active
                    ? 'bg-[#004B8D] text-white border-[#004B8D]'
                    : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-[#d8d9e0] dark:border-slate-700 hover:border-[#004B8D]/50'
                }`}
              >
                <span>{MODULE_LABELS[typedMod] || modKey}</span>
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] tabular-nums ${
                    active ? 'bg-white/20 text-white' : 'bg-slate-200 dark:bg-slate-800'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Painel de Filtros Combinados */}
      <div className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 text-xs font-bold text-[#4b5563] dark:text-slate-400 mr-1">
              <Filter className="w-3.5 h-3.5" />
              Período:
            </span>
            {(
              [
                { id: 'hoje', label: 'Hoje' },
                { id: '7d', label: '7 dias' },
                { id: '30d', label: '30 dias' },
                { id: 'tudo', label: 'Tudo' },
              ] as Array<{ id: PeriodPreset; label: string }>
            ).map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => handlePresetChange(preset.id)}
                className={`px-3 py-1 rounded-full text-xs font-bold border transition cursor-pointer ${
                  periodPreset === preset.id
                    ? 'bg-[#b01020] text-white border-[#b01020]'
                    : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-[#d8d9e0] dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleClearFilters}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold text-[#4b5563] dark:text-slate-400 hover:text-[#b01020] dark:hover:text-red-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Limpar Filtros</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2 text-xs">
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => handleDateFromChange(e.target.value)}
            aria-label="Data inicial"
            className="px-3 py-2 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 font-semibold outline-none focus:ring-2 focus:ring-[#004B8D]"
          />

          <input
            type="date"
            value={dateTo}
            onChange={(e) => handleDateToChange(e.target.value)}
            aria-label="Data final"
            className="px-3 py-2 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 font-semibold outline-none focus:ring-2 focus:ring-[#004B8D]"
          />

          <select
            value={modulo}
            onChange={(e) => handleModuloChange(e.target.value as AuditModule | 'TODOS')}
            aria-label="Filtrar por módulo"
            className="px-3 py-2 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 font-semibold outline-none focus:ring-2 focus:ring-[#004B8D]"
          >
            {MODULE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <select
            value={operacao}
            onChange={(e) => handleOperacaoChange(e.target.value as AuditOperation | 'TODAS')}
            aria-label="Filtrar por operação"
            className="px-3 py-2 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 font-semibold outline-none focus:ring-2 focus:ring-[#004B8D]"
          >
            <option value="TODAS">Todas Operações</option>
            <option value="INSERT">Criação (INSERT)</option>
            <option value="UPDATE">Alteração (UPDATE)</option>
            <option value="DELETE">Exclusão (DELETE)</option>
            <option value="ACTION">Ação (ACTION)</option>
          </select>

          <select
            value={severidade}
            onChange={(e) => handleSeveridadeChange(e.target.value as AuditSeverity | 'TODAS')}
            aria-label="Filtrar por severidade"
            className="px-3 py-2 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 font-semibold outline-none focus:ring-2 focus:ring-[#004B8D]"
          >
            <option value="TODAS">Todas Severidades</option>
            <option value="INFO">Informativo (INFO)</option>
            <option value="WARN">Alerta (WARN)</option>
            <option value="CRITICAL">Crítico (CRITICAL)</option>
          </select>

          <select
            value={actorId}
            onChange={(e) => handleActorChange(e.target.value)}
            aria-label="Filtrar por usuário"
            className="px-3 py-2 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 font-semibold outline-none focus:ring-2 focus:ring-[#004B8D]"
          >
            <option value="">Todos os Usuários</option>
            {sortedUsers.map((user) => (
              <option key={user.uid} value={user.uid}>
                {user.nome} ({user.role})
              </option>
            ))}
          </select>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-[#4b5563] dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Buscar por ação, usuário, entidade, O.S., identificador ou detalhe..."
            className="w-full pl-9 pr-9 py-2 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-xs outline-none focus:ring-2 focus:ring-[#b01020]"
          />
          {searchInput && (
            <button
              type="button"
              onClick={() => setSearchInput('')}
              aria-label="Limpar busca"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Erro de consulta */}
      {errorMsg && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 rounded-2xl border border-red-200 bg-red-50 text-red-900 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200 text-xs font-semibold">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={triggerRefresh}
            className="px-3 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white font-bold cursor-pointer"
          >
            Tentar novamente
          </button>
        </div>
      )}

      {/* Tabela Paginada */}
      <div className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-900/90 border-b border-[#d8d9e0] dark:border-slate-800 text-[11px] uppercase tracking-wider text-[#4b5563] dark:text-slate-400">
                <th className="py-3 px-3.5 font-extrabold w-[150px]">Data/Hora</th>
                <th className="py-3 px-3.5 font-extrabold w-[170px]">Usuário / Perfil</th>
                <th className="py-3 px-3.5 font-extrabold w-[160px]">Módulo / Entidade</th>
                <th className="py-3 px-3.5 font-extrabold w-[195px]">Ação / Operação</th>
                <th className="py-3 px-3.5 font-extrabold w-[100px]">Severidade</th>
                <th className="py-3 px-3.5 font-extrabold">Resumo / Campos</th>
                <th className="py-3 px-3.5 font-extrabold text-right w-[64px]">Ver</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#edeef2] dark:divide-slate-800/80 text-xs">
              {isLoading && items.length === 0 ? (
                Array.from({ length: 6 }).map((_, idx) => (
                  <tr key={idx} className="animate-pulse">
                    <td colSpan={7} className="py-3.5 px-4">
                      <div className="h-4 rounded bg-slate-200 dark:bg-slate-800 w-full" />
                    </td>
                  </tr>
                ))
              ) : items.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="py-12 px-4 text-center text-sm text-[#4b5563] dark:text-slate-400"
                  >
                    Nenhum evento de auditoria encontrado para os filtros selecionados.
                  </td>
                </tr>
              ) : (
                items.map((entry) => {
                  const sev = SEVERITY_META[entry.severidade] || SEVERITY_META.INFO;
                  const SevIcon = sev.icon;
                  return (
                    <tr
                      key={entry.id}
                      onClick={() => handleOpenEntry(entry)}
                      className="hover:bg-[#edeef2]/60 dark:hover:bg-slate-800/60 transition cursor-pointer"
                    >
                      <td className="py-3 px-3.5 align-top whitespace-nowrap">
                        <div className="font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                          {formatDateTimeBR(entry.criadoEm)}
                        </div>
                        {entry.seqNum !== undefined && (
                          <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                            Seq #{entry.seqNum}
                          </div>
                        )}
                      </td>

                      <td className="py-3 px-3.5 align-top">
                        <div className="font-bold text-slate-900 dark:text-slate-100 truncate max-w-[160px]">
                          {entry.actorNome || 'Sistema'}
                        </div>
                        <div className="text-[11px] text-[#4b5563] dark:text-slate-400 capitalize">
                          {entry.actorRole || 'sistema'}
                        </div>
                      </td>

                      <td className="py-3 px-3.5 align-top">
                        <span className="inline-flex px-2 py-0.5 rounded-md bg-[#004B8D]/10 text-[#004B8D] dark:bg-sky-950/60 dark:text-sky-300 text-[10px] font-extrabold uppercase tracking-wide">
                          {MODULE_LABELS[entry.modulo] || entry.modulo}
                        </span>
                        <div className="text-[11px] text-[#4b5563] dark:text-slate-400 mt-1 truncate max-w-[155px]">
                          {entry.entidadeLabel || entry.entidade}
                        </div>
                      </td>

                      <td className="py-3 px-3.5 align-top">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-flex px-2 py-0.5 rounded-full border text-[10px] font-extrabold ${
                              OPERATION_BADGE[entry.operacao] || OPERATION_BADGE.ACTION
                            }`}
                          >
                            {OPERATION_LABELS[entry.operacao] || entry.operacao}
                          </span>
                        </div>
                        <div className="font-mono text-[11px] font-semibold text-slate-800 dark:text-slate-200 mt-1 break-all">
                          {entry.acao}
                        </div>
                      </td>

                      <td className="py-3 px-3.5 align-top">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-extrabold ${sev.badgeCls}`}
                        >
                          <SevIcon className="w-3 h-3" />
                          {sev.label}
                        </span>
                      </td>

                      <td className="py-3 px-3.5 align-top text-slate-700 dark:text-slate-300">
                        <div className="line-clamp-2 max-w-[300px]">{summarizeEntry(entry)}</div>
                      </td>

                      <td className="py-3 px-3.5 align-top text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenEntry(entry);
                          }}
                          aria-label="Ver detalhes do evento"
                          className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-[#004B8D] text-slate-600 dark:text-slate-300 hover:text-[#004B8D] dark:hover:text-sky-300 transition cursor-pointer"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Rodapé de Paginação */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t border-[#d8d9e0] dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 text-xs">
          <div className="text-[#4b5563] dark:text-slate-400 font-semibold">
            {total > 0 ? (
              <>
                Exibindo <strong>{startIndex}</strong>–<strong>{endIndex}</strong> de{' '}
                <strong>{total}</strong> registro(s)
              </>
            ) : (
              '0 registros'
            )}
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[#4b5563] dark:text-slate-400 font-semibold">
              Página <strong>{page}</strong> de <strong>{totalPages}</strong>
            </span>
            <button
              type="button"
              onClick={() => {
                setPage((p) => Math.max(1, p - 1));
                setIsLoading(true);
              }}
              disabled={page <= 1 || isLoading}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 font-bold text-slate-700 dark:text-slate-200 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Anterior</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setPage((p) => Math.min(totalPages, p + 1));
                setIsLoading(true);
              }}
              disabled={page >= totalPages || isLoading}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 font-bold text-slate-700 dark:text-slate-200 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <span>Próxima</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Drawer / Side Modal: Detalhes do Evento & Diff Antes × Depois */}
      {selectedEntry && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-950/60 backdrop-blur-[1px]"
          onClick={() => setSelectedEntry(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="audit-drawer-title"
        >
          <aside
            className="w-full max-w-2xl h-full bg-white dark:bg-[#0B0F19] border-l border-[#d8d9e0] dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="px-4 sm:px-6 py-4 border-b border-[#d8d9e0] dark:border-slate-800 bg-slate-50 dark:bg-[#111827] flex items-start justify-between gap-3">
              <div className="min-w-0 space-y-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex px-2 py-0.5 rounded-md bg-[#004B8D] text-white text-[10px] font-extrabold uppercase tracking-wide">
                    {MODULE_LABELS[selectedEntry.modulo] || selectedEntry.modulo}
                  </span>
                  <span
                    className={`inline-flex px-2 py-0.5 rounded-full border text-[10px] font-extrabold ${
                      OPERATION_BADGE[selectedEntry.operacao] || OPERATION_BADGE.ACTION
                    }`}
                  >
                    {OPERATION_LABELS[selectedEntry.operacao] || selectedEntry.operacao}
                  </span>
                  {(() => {
                    const sev = SEVERITY_META[selectedEntry.severidade] || SEVERITY_META.INFO;
                    const SevIcon = sev.icon;
                    return (
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-extrabold ${sev.badgeCls}`}
                      >
                        <SevIcon className="w-3 h-3" />
                        {sev.label}
                      </span>
                    );
                  })()}
                  {selectedEntry.origem && (
                    <span className="inline-flex px-2 py-0.5 rounded-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 text-[10px] font-bold">
                      {ORIGIN_LABELS[selectedEntry.origem] || selectedEntry.origem}
                    </span>
                  )}
                </div>

                <h3
                  id="audit-drawer-title"
                  className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-slate-100 font-mono break-all"
                >
                  {selectedEntry.acao}
                </h3>
                <p className="text-xs text-[#4b5563] dark:text-slate-400">
                  {formatDateTimeBR(selectedEntry.criadoEm)}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setSelectedEntry(null)}
                aria-label="Fechar detalhes"
                className="p-2 rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 space-y-5">
              {/* Atalho para O.S. */}
              {selectedEntry.ticketId && onSelectTicketId && (
                <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-[#004B8D]/5 dark:bg-sky-950/30 border border-[#004B8D]/20 dark:border-sky-800">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Evento vinculado a uma Ordem de Serviço.
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const id = selectedEntry.ticketId!;
                      setSelectedEntry(null);
                      onSelectTicketId(id);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#004B8D] hover:bg-[#003a6e] text-white text-xs font-bold cursor-pointer"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Abrir O.S.</span>
                  </button>
                </div>
              )}

              {/* Grid de Metadados */}
              <section className="space-y-2">
                <h4 className="text-[11px] font-extrabold uppercase tracking-wider text-[#4b5563] dark:text-slate-400">
                  Metadados do Evento
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800">
                    <div className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                      Usuário (Ator)
                    </div>
                    <div className="font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                      {selectedEntry.actorNome || 'Sistema'}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800">
                    <div className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                      Perfil
                    </div>
                    <div className="font-bold text-slate-900 dark:text-slate-100 mt-0.5 capitalize">
                      {selectedEntry.actorRole || '—'}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800">
                    <div className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                      Entidade
                    </div>
                    <div className="font-mono font-bold text-slate-900 dark:text-slate-100 mt-0.5 break-all">
                      {selectedEntry.entidade || '—'}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800">
                    <div className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                      Rótulo / Identificador
                    </div>
                    <div className="font-bold text-slate-900 dark:text-slate-100 mt-0.5 break-all">
                      {selectedEntry.entidadeLabel || '—'}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800">
                    <div className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                      ID da Entidade
                    </div>
                    <div className="font-mono text-[11px] text-slate-800 dark:text-slate-200 mt-0.5 break-all">
                      {selectedEntry.entidadeId || '—'}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800">
                    <div className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                      Sequência (seq_num)
                    </div>
                    <div className="font-mono font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                      {selectedEntry.seqNum !== undefined ? `#${selectedEntry.seqNum}` : '—'}
                    </div>
                  </div>
                </div>
              </section>

              {/* Diff Antes × Depois */}
              {diffRows.length > 0 && (
                <section className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-[11px] font-extrabold uppercase tracking-wider text-[#4b5563] dark:text-slate-400">
                      Diff Antes × Depois ({changedCount} alterado(s) de {diffRows.length})
                    </h4>
                    {changedCount > 0 && changedCount < diffRows.length && (
                      <button
                        type="button"
                        onClick={() => setOnlyChangedFields((v) => !v)}
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold border transition cursor-pointer ${
                          onlyChangedFields
                            ? 'bg-[#004B8D] text-white border-[#004B8D]'
                            : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-[#d8d9e0] dark:border-slate-700'
                        }`}
                      >
                        {onlyChangedFields ? 'Mostrar todos os campos' : 'Apenas alterados'}
                      </button>
                    )}
                  </div>

                  <div className="overflow-x-auto border border-[#d8d9e0] dark:border-slate-800 rounded-xl">
                    <table className="w-full min-w-[460px] text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-100 dark:bg-[#111827] border-b border-[#d8d9e0] dark:border-slate-800 text-[10px] uppercase tracking-wider text-[#4b5563] dark:text-slate-400">
                          <th className="py-2 px-3 font-extrabold w-[28%]">Campo</th>
                          <th className="py-2 px-3 font-extrabold w-[36%]">Antes</th>
                          <th className="py-2 px-3 font-extrabold w-[36%]">Depois</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#edeef2] dark:divide-slate-800">
                        {visibleDiffRows.map((row) => {
                          const beforeFmt = formatDiffValue(row.before);
                          const afterFmt = formatDiffValue(row.after);
                          const rowBg =
                            row.status === 'changed'
                              ? 'bg-amber-50/70 dark:bg-amber-950/25'
                              : row.status === 'added'
                              ? 'bg-emerald-50/70 dark:bg-emerald-950/25'
                              : row.status === 'removed'
                              ? 'bg-red-50/70 dark:bg-red-950/25'
                              : 'bg-white dark:bg-[#0B0F19]';
                          const statusBadge =
                            row.status === 'changed'
                              ? 'text-amber-800 dark:text-amber-300'
                              : row.status === 'added'
                              ? 'text-emerald-800 dark:text-emerald-300'
                              : row.status === 'removed'
                              ? 'text-red-800 dark:text-red-300'
                              : 'text-slate-500 dark:text-slate-400';

                          return (
                            <tr key={row.key} className={rowBg}>
                              <td className="py-2 px-3 align-top">
                                <div className={`font-mono font-bold break-all ${statusBadge}`}>
                                  {row.key}
                                </div>
                                {row.status !== 'unchanged' && (
                                  <span className="text-[9px] font-extrabold uppercase opacity-80">
                                    {row.status === 'changed'
                                      ? 'Alterado'
                                      : row.status === 'added'
                                      ? 'Adicionado'
                                      : 'Removido'}
                                  </span>
                                )}
                              </td>
                              <td className="py-2 px-3 align-top text-slate-700 dark:text-slate-300 break-words">
                                {beforeFmt.isJson ? (
                                  <pre className="font-mono text-[10px] whitespace-pre-wrap bg-black/5 dark:bg-white/5 p-1.5 rounded max-h-40 overflow-y-auto">
                                    {beforeFmt.text}
                                  </pre>
                                ) : (
                                  <span className={row.status === 'removed' ? 'line-through' : ''}>
                                    {beforeFmt.text}
                                  </span>
                                )}
                              </td>
                              <td className="py-2 px-3 align-top text-slate-900 dark:text-slate-100 break-words">
                                {afterFmt.isJson ? (
                                  <pre className="font-mono text-[10px] whitespace-pre-wrap bg-black/5 dark:bg-white/5 p-1.5 rounded max-h-40 overflow-y-auto">
                                    {afterFmt.text}
                                  </pre>
                                ) : (
                                  <span className={row.status !== 'unchanged' ? 'font-semibold' : ''}>
                                    {afterFmt.text}
                                  </span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}

              {/* Card de Detalhes (eventos ACTION ou contexto complementar) */}
              {selectedEntry.detalhes && Object.keys(selectedEntry.detalhes).length > 0 && (
                <section className="space-y-2">
                  <h4 className="text-[11px] font-extrabold uppercase tracking-wider text-[#4b5563] dark:text-slate-400">
                    Detalhes Adicionais
                  </h4>
                  <div className="border border-[#d8d9e0] dark:border-slate-800 rounded-xl divide-y divide-[#edeef2] dark:divide-slate-800 bg-slate-50 dark:bg-[#111827]">
                    {Object.entries(selectedEntry.detalhes).map(([key, value]) => {
                      const fmt = formatDiffValue(value);
                      return (
                        <div
                          key={key}
                          className="grid grid-cols-1 sm:grid-cols-3 gap-1 sm:gap-3 p-3 text-xs"
                        >
                          <div className="font-mono font-bold text-[#4b5563] dark:text-slate-400 break-all">
                            {key}
                          </div>
                          <div className="sm:col-span-2 text-slate-900 dark:text-slate-100 break-words">
                            {fmt.isJson ? (
                              <pre className="font-mono text-[10px] whitespace-pre-wrap bg-white dark:bg-slate-900 border border-[#d8d9e0] dark:border-slate-700 p-2 rounded-lg max-h-48 overflow-y-auto">
                                {fmt.text}
                              </pre>
                            ) : (
                              <span>{fmt.text}</span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              {diffRows.length === 0 &&
                (!selectedEntry.detalhes || Object.keys(selectedEntry.detalhes).length === 0) && (
                  <div className="p-4 rounded-xl border border-dashed border-[#d8d9e0] dark:border-slate-700 text-center text-xs text-[#4b5563] dark:text-slate-400">
                    Este evento não possui payload de diff ou detalhes adicionais registrados.
                  </div>
                )}

              {/* Integridade Criptográfica */}
              <section className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 space-y-2.5">
                <div className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-wider text-[#004B8D] dark:text-sky-300">
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>Integridade Criptográfica (SHA-256)</span>
                </div>

                <div className="space-y-2 text-[11px]">
                  <div className="flex items-center justify-between gap-2 p-2 rounded-lg bg-white dark:bg-slate-900 border border-[#d8d9e0] dark:border-slate-800">
                    <div className="min-w-0">
                      <div className="text-[9px] font-bold uppercase text-slate-500 dark:text-slate-400">
                        prev_hash
                      </div>
                      <div className="font-mono text-slate-800 dark:text-slate-200 break-all">
                        {selectedEntry.prevHash || '—'}
                      </div>
                    </div>
                    {selectedEntry.prevHash && (
                      <button
                        type="button"
                        onClick={() => handleCopyHash(selectedEntry.prevHash!, 'prev')}
                        aria-label="Copiar prev_hash"
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[#d8d9e0] dark:border-slate-700 text-[10px] font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0 cursor-pointer"
                      >
                        {copiedHash === 'prev' ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-600" />
                            <span>Copiado</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            <span>Copiar</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 p-2 rounded-lg bg-white dark:bg-slate-900 border border-[#d8d9e0] dark:border-slate-800">
                    <div className="min-w-0">
                      <div className="text-[9px] font-bold uppercase text-slate-500 dark:text-slate-400">
                        event_hash
                      </div>
                      <div className="font-mono text-slate-900 dark:text-slate-100 font-semibold break-all">
                        {selectedEntry.eventHash || '—'}
                      </div>
                    </div>
                    {selectedEntry.eventHash && (
                      <button
                        type="button"
                        onClick={() => handleCopyHash(selectedEntry.eventHash!, 'event')}
                        aria-label="Copiar event_hash"
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[#d8d9e0] dark:border-slate-700 text-[10px] font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0 cursor-pointer"
                      >
                        {copiedHash === 'event' ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-600" />
                            <span>Copiado</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            <span>Copiar</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              </section>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
};

export default AuditLogsView;
