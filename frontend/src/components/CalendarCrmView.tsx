import React, { useCallback, useMemo, useState } from 'react';
import {
  Building2,
  Calendar as CalendarIcon,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  Filter,
  MapPin,
  Recycle,
  Search,
  ShieldAlert,
  Truck,
  User,
  Wrench,
  X,
} from 'lucide-react';
import {
  AssigneeRole,
  OsCategory,
  Prioridade,
  Ticket,
  TicketStatus,
  UrgencyTag,
  UserProfile,
} from '../types';

export type CalendarViewMode = 'month' | 'week' | 'day' | 'hours';

export interface CalendarCrmViewProps {
  tickets: Ticket[];
  teamProfiles: UserProfile[];
  urgencyTags?: UrgencyTag[];
  onSelectTicket: (ticket: Ticket) => void;
}

export interface TicketCalendarRange {
  startDate: string; // YYYY-MM-DD (local)
  endDate: string; // YYYY-MM-DD (local, inclusive)
  startMinutes: number | null; // minutos desde 00:00 se houver horário definido
  endMinutes: number | null; // minutos desde 00:00
  hasTime: boolean;
  source: 'planejamento' | 'transporte' | 'unidade_movel' | 'terceiro' | 'criado';
}

// =============================================================================
// CONSTANTES VISUAIS & HELPERS DE DATA (SEMPRE LOCAL — SEM SHIFT UTC)
// =============================================================================

const WEEKDAY_SHORT = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'];
const HOUR_START = 7;
const HOUR_END = 21; // inclusive, grade vai de 07:00 até 21:00 (22:00 fim visual)
const HOUR_HEIGHT = 60; // px por hora

const STATUS_META: Record<
  TicketStatus,
  { label: string; short: string; chipClass: string; badgeClass: string; dotClass: string; borderLeft: string }
> = {
  novo: {
    label: 'Novo (Triagem)',
    short: 'Novo',
    chipClass:
      'bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100 dark:bg-amber-950/50 dark:text-amber-200 dark:border-amber-800',
    badgeClass:
      'bg-amber-100 text-amber-900 border-amber-200 dark:bg-amber-950/70 dark:text-amber-300 dark:border-amber-800',
    dotClass: 'bg-amber-500',
    borderLeft: 'border-l-amber-500',
  },
  aguardando_autorizacao: {
    label: 'Aguard. Autorização',
    short: 'Autoriz.',
    chipClass:
      'bg-rose-50 text-rose-900 border-rose-200 hover:bg-rose-100 dark:bg-rose-950/50 dark:text-rose-200 dark:border-rose-800',
    badgeClass:
      'bg-rose-100 text-rose-900 border-rose-200 dark:bg-rose-950/70 dark:text-rose-300 dark:border-rose-800',
    dotClass: 'bg-rose-500',
    borderLeft: 'border-l-rose-500',
  },
  em_cotacao_terceiro: {
    label: 'Em Cotação (Terceiro)',
    short: 'Cotação',
    chipClass:
      'bg-fuchsia-50 text-fuchsia-900 border-fuchsia-200 hover:bg-fuchsia-100 dark:bg-fuchsia-950/50 dark:text-fuchsia-200 dark:border-fuchsia-800',
    badgeClass:
      'bg-fuchsia-100 text-fuchsia-900 border-fuchsia-200 dark:bg-fuchsia-950/70 dark:text-fuchsia-300 dark:border-fuchsia-800',
    dotClass: 'bg-fuchsia-500',
    borderLeft: 'border-l-fuchsia-500',
  },
  planejado: {
    label: 'Planejado',
    short: 'Planej.',
    chipClass:
      'bg-sky-50 text-sky-900 border-sky-200 hover:bg-sky-100 dark:bg-sky-950/50 dark:text-sky-200 dark:border-sky-800',
    badgeClass:
      'bg-sky-100 text-sky-900 border-sky-200 dark:bg-sky-950/70 dark:text-sky-300 dark:border-sky-800',
    dotClass: 'bg-[#004B8D]',
    borderLeft: 'border-l-[#004B8D]',
  },
  em_execucao: {
    label: 'Em Execução',
    short: 'Execução',
    chipClass:
      'bg-indigo-50 text-indigo-900 border-indigo-200 hover:bg-indigo-100 dark:bg-indigo-950/50 dark:text-indigo-200 dark:border-indigo-800',
    badgeClass:
      'bg-indigo-100 text-indigo-900 border-indigo-200 dark:bg-indigo-950/70 dark:text-indigo-300 dark:border-indigo-800',
    dotClass: 'bg-indigo-600',
    borderLeft: 'border-l-indigo-600',
  },
  aguardando_material: {
    label: 'Aguard. Material',
    short: 'Material',
    chipClass:
      'bg-orange-50 text-orange-900 border-orange-200 hover:bg-orange-100 dark:bg-orange-950/50 dark:text-orange-200 dark:border-orange-800',
    badgeClass:
      'bg-orange-100 text-orange-900 border-orange-200 dark:bg-orange-950/70 dark:text-orange-300 dark:border-orange-800',
    dotClass: 'bg-orange-500',
    borderLeft: 'border-l-orange-500',
  },
  aguardando_aprovacao: {
    label: 'Aguard. Aprovação',
    short: 'Aprov.',
    chipClass:
      'bg-purple-50 text-purple-900 border-purple-200 hover:bg-purple-100 dark:bg-purple-950/50 dark:text-purple-200 dark:border-purple-800',
    badgeClass:
      'bg-purple-100 text-purple-900 border-purple-200 dark:bg-purple-950/70 dark:text-purple-300 dark:border-purple-800',
    dotClass: 'bg-purple-600',
    borderLeft: 'border-l-purple-600',
  },
  finalizado: {
    label: 'Finalizado',
    short: 'Concluída',
    chipClass:
      'bg-emerald-50 text-emerald-900 border-emerald-200 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:text-emerald-200 dark:border-emerald-800',
    badgeClass:
      'bg-emerald-100 text-emerald-900 border-emerald-200 dark:bg-emerald-950/70 dark:text-emerald-300 dark:border-emerald-800',
    dotClass: 'bg-emerald-600',
    borderLeft: 'border-l-emerald-600',
  },
  reprovado: {
    label: 'Devolvido / Pendência',
    short: 'Devolv.',
    chipClass:
      'bg-red-50 text-[#b01020] border-red-200 hover:bg-red-100 dark:bg-red-950/50 dark:text-red-200 dark:border-red-800',
    badgeClass:
      'bg-red-100 text-[#b01020] border-red-200 dark:bg-red-950/70 dark:text-red-300 dark:border-red-800',
    dotClass: 'bg-[#b01020]',
    borderLeft: 'border-l-[#b01020]',
  },
  cancelado: {
    label: 'Cancelado',
    short: 'Cancel.',
    chipClass:
      'bg-slate-100 text-slate-600 border-slate-200 line-through hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700',
    badgeClass:
      'bg-slate-100 text-slate-600 border-slate-300 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-600',
    dotClass: 'bg-slate-400',
    borderLeft: 'border-l-slate-400',
  },
};

const CATEGORY_META: Record<OsCategory, { label: string; Icon: React.FC<{ className?: string }> }> = {
  PREDIAL: { label: 'Predial', Icon: Building2 },
  EQUIPAMENTO: { label: 'Equipamento', Icon: Wrench },
  UNIDADE_MOVEL: { label: 'Unidade Móvel', Icon: Truck },
  TRANSPORTE: { label: 'Transporte', Icon: Truck },
  COLETA_RESIDUOS: { label: 'Coleta de Resíduos', Icon: Recycle },
};

const PRIORITY_DOT: Record<Prioridade, string> = {
  BAIXA: 'bg-slate-400',
  MEDIA: 'bg-sky-500',
  ALTA: 'bg-amber-500',
  URGENTE: 'bg-orange-600',
  EMERGENCIA: 'bg-[#b01020]',
};

const AVATAR_PALETTE = [
  '#004B8D',
  '#b01020',
  '#059669',
  '#d97706',
  '#0891b2',
  '#4f46e5',
  '#be185d',
  '#334155',
];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function toYmd(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

function fromYmd(ymd: string): Date {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

function addDays(date: Date, days: number): Date {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
  return next;
}

function startOfWeek(date: Date): Date {
  return addDays(date, -date.getDay()); // domingo
}

function parseTimeToMinutes(time?: string | null): number | null {
  if (!time) return null;
  const m = String(time).trim().match(/^(\d{1,2}):(\d{2})/);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (Number.isNaN(h) || Number.isNaN(min) || h < 0 || h > 23 || min < 0 || min > 59) return null;
  return h * 60 + min;
}

function formatMinutes(minutes: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(minutes)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${pad2(h)}:${pad2(m)}`;
}

function parseDateValue(value?: string | null): { ymd: string; minutes: number | null } | null {
  if (!value) return null;
  const raw = String(value).trim();
  const dateOnly = raw.match(/^(\d{4}-\d{2}-\d{2})$/);
  if (dateOnly) {
    return { ymd: dateOnly[1], minutes: null };
  }
  const dt = new Date(raw);
  if (Number.isNaN(dt.getTime())) return null;
  const ymd = toYmd(dt);
  const hasExplicitTime = /T\d{2}:\d{2}/.test(raw) || /\d{2}:\d{2}/.test(raw);
  return {
    ymd,
    minutes: hasExplicitTime ? dt.getHours() * 60 + dt.getMinutes() : null,
  };
}

function shortOsCode(numeroOS: string): string {
  const tail = numeroOS.split('-').pop();
  return tail ? `#${tail}` : numeroOS;
}

function getInitials(name: string): string {
  const parts = (name || '?').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function getAvatarBg(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return AVATAR_PALETTE[Math.abs(hash) % AVATAR_PALETTE.length];
}

function isSafeAvatarUrl(url?: string | null): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  return /^https?:\/\//i.test(trimmed) || /^data:image\//i.test(trimmed);
}

// =============================================================================
// RESOLVEDOR DE INTERVALO DO CALENDÁRIO (PRIORIDADE DOCUMENTADA)
// =============================================================================

function getTicketCalendarRange(ticket: Ticket): TicketCalendarRange {
  // 1. Planejamento (dataPlanejada + planejadoHoraInicio/Fim)
  const plan = parseDateValue(ticket.planejamento?.dataPlanejada);
  if (plan) {
    const startMin = parseTimeToMinutes(ticket.planejamento?.planejadoHoraInicio);
    const endMinRaw = parseTimeToMinutes(ticket.planejamento?.planejadoHoraFim);
    let endMin: number | null = endMinRaw;
    if (startMin !== null) {
      const est = Number(ticket.planejamento?.tempoEstimadoHoras || 1);
      if (endMin === null || endMin <= startMin) {
        endMin = Math.min(23 * 60 + 59, startMin + Math.max(30, Math.round(est * 60)));
      }
    }
    return {
      startDate: plan.ymd,
      endDate: plan.ymd,
      startMinutes: startMin,
      endMinutes: endMin,
      hasTime: startMin !== null,
      source: 'planejamento',
    };
  }

  // 2. Transporte (dataHora)
  const tr = parseDateValue(ticket.transporte?.dataHora);
  if (tr) {
    const startMin = tr.minutes;
    return {
      startDate: tr.ymd,
      endDate: tr.ymd,
      startMinutes: startMin,
      endMinutes: startMin !== null ? Math.min(23 * 60 + 59, startMin + 60) : null,
      hasTime: startMin !== null,
      source: 'transporte',
    };
  }

  // 3. Unidade Móvel (dataInstalacao / dataDesinstalacao / dataChegada / dataSaida)
  if (ticket.unidadeMovel) {
    const um = ticket.unidadeMovel;
    const candidates = [
      um.dataChegada,
      um.dataInstalacao,
      um.dataDesinstalacao,
      um.dataSaida,
    ]
      .map((d) => parseDateValue(d)?.ymd)
      .filter((d): d is string => Boolean(d))
      .sort();

    if (candidates.length > 0) {
      return {
        startDate: candidates[0],
        endDate: candidates[candidates.length - 1],
        startMinutes: null,
        endMinutes: null,
        hasTime: false,
        source: 'unidade_movel',
      };
    }
  }

  // 4. Autorização / Período de Terceiro
  const tStart = parseDateValue(ticket.autorizacao?.terceiroPeriodoInicio)?.ymd;
  const tEnd = parseDateValue(ticket.autorizacao?.terceiroPeriodoFim)?.ymd;
  if (tStart || tEnd) {
    const s = tStart || tEnd!;
    const e = tEnd || tStart!;
    return {
      startDate: s <= e ? s : e,
      endDate: s <= e ? e : s,
      startMinutes: null,
      endMinutes: null,
      hasTime: false,
      source: 'terceiro',
    };
  }

  // 5. Fallback: criadoEm
  const created = parseDateValue(ticket.criadoEm);
  const fallbackYmd = created?.ymd || toYmd(new Date());
  return {
    startDate: fallbackYmd,
    endDate: fallbackYmd,
    startMinutes: null,
    endMinutes: null,
    hasTime: false,
    source: 'criado',
  };
}

function rangeOverlapsDay(range: TicketCalendarRange, dayYmd: string): boolean {
  return range.startDate <= dayYmd && range.endDate >= dayYmd;
}

function formatRangeBadge(range: TicketCalendarRange): string | null {
  if (range.hasTime && range.startMinutes !== null) {
    const start = formatMinutes(range.startMinutes);
    if (range.endMinutes !== null && range.endMinutes > range.startMinutes) {
      return `${start}–${formatMinutes(range.endMinutes)}`;
    }
    return start;
  }
  return null;
}

// =============================================================================
// COMPONENTES INTERNOS DE AVATAR
// =============================================================================

interface AssigneeDisplay {
  uid: string;
  nome: string;
  papel: AssigneeRole;
  avatarUrl?: string;
}

const AvatarCircle: React.FC<{ person: AssigneeDisplay; size?: 'xs' | 'sm' | 'md' }> = ({
  person,
  size = 'sm',
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const sizeClass =
    size === 'xs'
      ? 'w-4 h-4 text-[8px]'
      : size === 'md'
        ? 'w-7 h-7 text-[10px]'
        : 'w-5 h-5 text-[9px]';
  const papelLabel = person.papel === 'AUXILIAR' ? 'Auxiliar' : 'Executor';
  const tooltip = `${person.nome} • ${papelLabel}`;
  const showImg = isSafeAvatarUrl(person.avatarUrl) && !imgFailed;

  if (showImg) {
    return (
      <img
        src={person.avatarUrl}
        alt={person.nome}
        title={tooltip}
        onError={() => setImgFailed(true)}
        className={`${sizeClass} rounded-full object-cover ring-2 ${
          person.papel === 'EXECUTOR'
            ? 'ring-[#004B8D]/60 dark:ring-sky-400/70'
            : 'ring-white dark:ring-slate-900'
        } shrink-0 bg-slate-200`}
      />
    );
  }

  return (
    <span
      title={tooltip}
      style={{ backgroundColor: getAvatarBg(person.uid || person.nome) }}
      className={`${sizeClass} inline-flex items-center justify-center rounded-full font-bold text-white ring-2 ${
        person.papel === 'EXECUTOR'
          ? 'ring-[#004B8D]/50 dark:ring-sky-400/60'
          : 'ring-white dark:ring-slate-900'
      } shrink-0 select-none`}
    >
      {getInitials(person.nome)}
    </span>
  );
};

const AvatarStack: React.FC<{
  assignees: AssigneeDisplay[];
  max?: number;
  size?: 'xs' | 'sm' | 'md';
}> = ({ assignees, max = 3, size = 'sm' }) => {
  if (assignees.length === 0) return null;
  const visible = assignees.slice(0, max);
  const extra = assignees.length - visible.length;
  const sizeClass =
    size === 'xs'
      ? 'w-4 h-4 text-[8px]'
      : size === 'md'
        ? 'w-7 h-7 text-[10px]'
        : 'w-5 h-5 text-[9px]';

  return (
    <div className="flex items-center -space-x-1.5 shrink-0">
      {visible.map((person) => (
        <AvatarCircle key={`${person.uid}-${person.papel}`} person={person} size={size} />
      ))}
      {extra > 0 && (
        <span
          title={assignees
            .slice(max)
            .map((a) => `${a.nome} (${a.papel === 'AUXILIAR' ? 'Auxiliar' : 'Executor'})`)
            .join(', ')}
          className={`${sizeClass} inline-flex items-center justify-center rounded-full bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold ring-2 ring-white dark:ring-slate-900 shrink-0`}
        >
          +{extra}
        </span>
      )}
    </div>
  );
};

// =============================================================================
// ALGORITMO DE EMPACOTAMENTO DE EVENTOS COM HORÁRIO (VISÃO HORAS)
// =============================================================================

interface CalendarItem {
  ticket: Ticket;
  range: TicketCalendarRange;
  assignees: AssigneeDisplay[];
}

interface PositionedItem {
  item: CalendarItem;
  top: number;
  height: number;
  col: number;
  totalCols: number;
}

function layoutTimedEvents(items: CalendarItem[]): PositionedItem[] {
  const minWindow = HOUR_START * 60;
  const maxWindow = (HOUR_END + 1) * 60;

  const sorted = [...items]
    .filter((it) => it.range.hasTime && it.range.startMinutes !== null)
    .map((it) => {
      const start = Math.max(minWindow, it.range.startMinutes!);
      const rawEnd = it.range.endMinutes ?? it.range.startMinutes! + 60;
      const end = Math.min(maxWindow, Math.max(start + 30, rawEnd));
      return { item: it, start, end };
    })
    .filter((x) => x.end > minWindow && x.start < maxWindow)
    .sort((a, b) => a.start - b.start || a.end - b.end);

  const clusters: Array<Array<{ item: CalendarItem; start: number; end: number; col: number }>> = [];

  for (const entry of sorted) {
    const lastCluster = clusters[clusters.length - 1];
    if (!lastCluster || entry.start >= Math.max(...lastCluster.map((c) => c.end))) {
      clusters.push([{ ...entry, col: 0 }]);
    } else {
      // encontra menor coluna livre
      let col = 0;
      while (lastCluster.some((c) => c.col === col && c.end > entry.start)) {
        col++;
      }
      lastCluster.push({ ...entry, col });
    }
  }

  const out: PositionedItem[] = [];
  for (const cluster of clusters) {
    const totalCols = Math.max(...cluster.map((c) => c.col)) + 1;
    for (const c of cluster) {
      out.push({
        item: c.item,
        top: ((c.start - minWindow) / 60) * HOUR_HEIGHT,
        height: Math.max(32, ((c.end - c.start) / 60) * HOUR_HEIGHT),
        col: c.col,
        totalCols,
      });
    }
  }
  return out;
}

// =============================================================================
// COMPONENTE PRINCIPAL: CalendarCrmView
// =============================================================================

export const CalendarCrmView: React.FC<CalendarCrmViewProps> = ({
  tickets,
  teamProfiles,
  urgencyTags = [],
  onSelectTicket,
}) => {
  const [viewMode, setViewMode] = useState<CalendarViewMode>('month');
  const [anchorDate, setAnchorDate] = useState<Date>(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), d.getDate());
  });
  const [categoryFilter, setCategoryFilter] = useState<OsCategory | 'ALL'>('ALL');
  const [statusFilter, setStatusFilter] = useState<TicketStatus | 'ALL'>('ALL');
  const [personFilter, setPersonFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const [todayYmd] = useState(() => toYmd(new Date()));

  const profileById = useMemo(() => {
    const map = new Map<string, UserProfile>();
    teamProfiles.forEach((p) => map.set(p.uid, p));
    return map;
  }, [teamProfiles]);

  const tagByName = useMemo(() => {
    const map = new Map<string, UrgencyTag>();
    urgencyTags.forEach((t) => {
      map.set(t.nome.toLowerCase(), t);
      map.set(t.id.toLowerCase(), t);
      map.set(t.slug.toLowerCase(), t);
    });
    return map;
  }, [urgencyTags]);

  // Lista combinada de profissionais para o filtro
  const filterPeople = useMemo(() => {
    const map = new Map<string, string>();
    teamProfiles.forEach((p) => {
      if (p.ativo !== false) map.set(p.uid, p.nome);
    });
    tickets.forEach((t) => {
      t.tecnicosDesignados.forEach((a) => {
        if (!map.has(a.uid)) map.set(a.uid, a.nome);
      });
    });
    return Array.from(map.entries())
      .map(([uid, nome]) => ({ uid, nome }))
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  }, [teamProfiles, tickets]);

  // Tickets filtrados + range + avatares resolvidos
  const calendarItems = useMemo<CalendarItem[]>(() => {
    const q = searchQuery.trim().toLowerCase();

    return tickets
      .filter((t) => {
        if (categoryFilter !== 'ALL' && t.categoria !== categoryFilter) return false;
        if (statusFilter !== 'ALL' && t.status !== statusFilter) return false;
        if (personFilter !== 'ALL') {
          if (!t.tecnicosDesignados.some((a) => a.uid === personFilter)) return false;
        }
        if (q) {
          const hay = [
            t.numeroOS,
            t.ambiente.localNome,
            t.ambiente.bloco,
            t.ambiente.setor,
            t.descricao,
            t.solicitante.nome,
            t.equipamento?.nome,
            t.equipamento?.patrimonio,
            t.transporte?.origem,
            t.transporte?.destino,
            t.transporte?.descricao,
            t.unidadeMovel?.local,
            ...(t.etiquetas || []),
          ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .map((ticket) => {
        const assignees: AssigneeDisplay[] = ticket.tecnicosDesignados.map((a) => {
          const profile = profileById.get(a.uid);
          return {
            uid: a.uid,
            nome: profile?.nome || a.nome,
            papel: a.papel === 'AUXILIAR' ? 'AUXILIAR' : 'EXECUTOR',
            avatarUrl: profile?.avatarUrl || a.avatarUrl,
          };
        });
        return {
          ticket,
          range: getTicketCalendarRange(ticket),
          assignees,
        };
      });
  }, [tickets, categoryFilter, statusFilter, personFilter, searchQuery, profileById]);

  const hasActiveFilters =
    categoryFilter !== 'ALL' ||
    statusFilter !== 'ALL' ||
    personFilter !== 'ALL' ||
    searchQuery.trim().length > 0;

  // Navegação temporal
  const navigate = (dir: -1 | 1) => {
    setAnchorDate((prev) => {
      if (viewMode === 'month') {
        return new Date(prev.getFullYear(), prev.getMonth() + dir, 1);
      }
      if (viewMode === 'week') {
        return addDays(prev, dir * 7);
      }
      return addDays(prev, dir);
    });
  };

  const goToday = () => {
    const d = new Date();
    setAnchorDate(new Date(d.getFullYear(), d.getMonth(), d.getDate()));
  };

  const openDayView = (ymd: string) => {
    setAnchorDate(fromYmd(ymd));
    setViewMode('day');
  };

  // Dias visíveis por modo
  const monthCells = useMemo(() => {
    const firstOfMonth = new Date(anchorDate.getFullYear(), anchorDate.getMonth(), 1);
    const start = addDays(firstOfMonth, -firstOfMonth.getDay());
    return Array.from({ length: 42 }, (_, idx) => {
      const date = addDays(start, idx);
      return {
        date,
        ymd: toYmd(date),
        inMonth: date.getMonth() === anchorDate.getMonth(),
      };
    });
  }, [anchorDate]);

  const weekDays = useMemo(() => {
    const start = startOfWeek(anchorDate);
    return Array.from({ length: 7 }, (_, idx) => {
      const date = addDays(start, idx);
      return { date, ymd: toYmd(date) };
    });
  }, [anchorDate]);

  const selectedDayYmd = toYmd(anchorDate);

  // Título do período em PT-BR
  const periodTitle = useMemo(() => {
    if (viewMode === 'month') {
      const label = anchorDate.toLocaleDateString('pt-BR', {
        month: 'long',
        year: 'numeric',
      });
      return label.charAt(0).toUpperCase() + label.slice(1);
    }
    if (viewMode === 'week') {
      const start = weekDays[0].date;
      const end = weekDays[6].date;
      const startFmt = start.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
      const endFmt = end.toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
      return `${startFmt} – ${endFmt}`;
    }
    const dayLabel = anchorDate.toLocaleDateString('pt-BR', {
      weekday: 'long',
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    });
    return dayLabel.charAt(0).toUpperCase() + dayLabel.slice(1);
  }, [viewMode, anchorDate, weekDays]);

  const itemsForDay = useCallback(
    (ymd: string) =>
      calendarItems
        .filter((it) => rangeOverlapsDay(it.range, ymd))
        .sort((a, b) => {
          if (a.range.hasTime && !b.range.hasTime) return -1;
          if (!a.range.hasTime && b.range.hasTime) return 1;
          if (a.range.startMinutes !== null && b.range.startMinutes !== null) {
            return a.range.startMinutes - b.range.startMinutes;
          }
          return a.ticket.numeroOS.localeCompare(b.ticket.numeroOS);
        }),
    [calendarItems]
  );

  const periodCount = useMemo(() => {
    if (viewMode === 'month') {
      const first = monthCells[0].ymd;
      const last = monthCells[monthCells.length - 1].ymd;
      return calendarItems.filter((it) => it.range.startDate <= last && it.range.endDate >= first)
        .length;
    }
    if (viewMode === 'week') {
      const first = weekDays[0].ymd;
      const last = weekDays[6].ymd;
      return calendarItems.filter((it) => it.range.startDate <= last && it.range.endDate >= first)
        .length;
    }
    return itemsForDay(selectedDayYmd).length;
  }, [viewMode, monthCells, weekDays, selectedDayYmd, calendarItems, itemsForDay]);

  const dayItems = useMemo(
    () => itemsForDay(selectedDayYmd),
    [itemsForDay, selectedDayYmd]
  );
  const allDayItems = useMemo(
    () => dayItems.filter((it) => !it.range.hasTime),
    [dayItems]
  );
  const positionedTimedItems = useMemo(() => layoutTimedEvents(dayItems), [dayItems]);

  return (
    <div className="space-y-4">
      {/* Cabeçalho CRM & Navegação */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-xl bg-[#b01020]/10 text-[#b01020] shrink-0">
              <CalendarDays className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 leading-tight truncate">
                Calendário CRM de Serviços
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {periodCount} O.S. no período • {calendarItems.length} filtrada(s) de {tickets.length}
              </p>
            </div>
          </div>

          {/* Controles de data + seletor de 4 visualizações */}
          <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2">
            <div className="inline-flex items-center rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-0.5">
              <button
                type="button"
                onClick={() => navigate(-1)}
                className="p-1.5 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-700 transition-colors"
                aria-label="Período anterior"
                title="Anterior"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={goToday}
                className="px-2.5 py-1 rounded-lg text-xs font-bold text-slate-800 dark:text-slate-100 hover:bg-white dark:hover:bg-slate-700 transition-colors"
              >
                Hoje
              </button>
              <button
                type="button"
                onClick={() => navigate(1)}
                className="p-1.5 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-700 transition-colors"
                aria-label="Próximo período"
                title="Próximo"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="inline-flex items-center rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-0.5">
              {(
                [
                  { id: 'month', label: 'Mês' },
                  { id: 'week', label: 'Semana' },
                  { id: 'day', label: 'Dia' },
                  { id: 'hours', label: 'Horas' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setViewMode(tab.id)}
                  className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                    viewMode === tab.id
                      ? 'bg-[#004B8D] text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2 text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
            <CalendarIcon className="w-4 h-4 text-[#004B8D]" />
            <span>{periodTitle}</span>
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                setCategoryFilter('ALL');
                setStatusFilter('ALL');
                setPersonFilter('ALL');
                setSearchQuery('');
              }}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#b01020] hover:underline"
            >
              <X className="w-3.5 h-3.5" />
              Limpar filtros
            </button>
          )}
        </div>

        {/* Filtros compactos */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar O.S., ambiente, carga..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 pl-8 pr-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#004B8D]/30"
            />
          </div>

          <div className="relative flex items-center">
            <Filter className="w-3.5 h-3.5 text-slate-400 absolute left-3 pointer-events-none" />
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as OsCategory | 'ALL')}
              aria-label="Filtrar por categoria"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 pl-8 pr-2 py-1.5 text-xs font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#004B8D]/30"
            >
              <option value="ALL">Categoria: Todas</option>
              <option value="PREDIAL">Predial</option>
              <option value="EQUIPAMENTO">Equipamento</option>
              <option value="UNIDADE_MOVEL">Unidade Móvel</option>
              <option value="TRANSPORTE">Transporte</option>
              <option value="COLETA_RESIDUOS">Coleta de Resíduos</option>
            </select>
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as TicketStatus | 'ALL')}
            aria-label="Filtrar por status"
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-3 py-1.5 text-xs font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#004B8D]/30"
          >
            <option value="ALL">Status: Todos</option>
            {(Object.keys(STATUS_META) as TicketStatus[]).map((st) => (
              <option key={st} value={st}>
                {STATUS_META[st].label}
              </option>
            ))}
          </select>

          <div className="relative flex items-center">
            <User className="w-3.5 h-3.5 text-slate-400 absolute left-3 pointer-events-none" />
            <select
              value={personFilter}
              onChange={(e) => setPersonFilter(e.target.value)}
              aria-label="Filtrar por profissional"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 pl-8 pr-2 py-1.5 text-xs font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#004B8D]/30"
            >
              <option value="ALL">Profissional: Todos</option>
              {filterPeople.map((person) => (
                <option key={person.uid} value={person.uid}>
                  {person.nome}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* =================================================================== */}
      {/* MODO 1: MÊS                                                         */}
      {/* =================================================================== */}
      {viewMode === 'month' && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <div className="min-w-[680px]">
              <div className="grid grid-cols-7 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/70">
                {WEEKDAY_SHORT.map((day) => (
                  <div
                    key={day}
                    className="py-2 px-2 text-center text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400"
                  >
                    {day}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7">
                {monthCells.map((cell, idx) => {
                  const isToday = cell.ymd === todayYmd;
                  const cellItems = itemsForDay(cell.ymd);
                  const visibleItems = cellItems.slice(0, 3);
                  const overflowCount = cellItems.length - visibleItems.length;

                  return (
                    <div
                      key={cell.ymd}
                      className={`min-h-[104px] p-1.5 border-b border-r border-slate-100 dark:border-slate-800 flex flex-col gap-1 ${
                        (idx + 1) % 7 === 0 ? 'border-r-0' : ''
                      } ${
                        !cell.inMonth
                          ? 'bg-slate-50/70 dark:bg-slate-950/50 text-slate-400'
                          : isToday
                            ? 'bg-sky-50/60 dark:bg-sky-950/20'
                            : 'bg-white dark:bg-slate-900'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <button
                          type="button"
                          onClick={() => openDayView(cell.ymd)}
                          className={`inline-flex items-center justify-center min-w-[24px] h-6 px-1.5 rounded-full text-xs font-bold transition-colors ${
                            isToday
                              ? 'bg-[#b01020] text-white'
                              : cell.inMonth
                                ? 'text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                                : 'text-slate-400 dark:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800'
                          }`}
                          title={`Ver dia ${cell.date.toLocaleDateString('pt-BR')}`}
                        >
                          {cell.date.getDate()}
                        </button>
                        {cellItems.length > 0 && (
                          <span className="text-[10px] font-semibold text-slate-400 tabular-nums">
                            {cellItems.length}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-col gap-1 min-w-0">
                        {visibleItems.map((it) => {
                          const meta = STATUS_META[it.ticket.status];
                          const timeStr =
                            it.range.hasTime && it.range.startMinutes !== null
                              ? `${formatMinutes(it.range.startMinutes)} `
                              : '';
                          return (
                            <button
                              key={`${cell.ymd}-${it.ticket.id}`}
                              type="button"
                              onClick={() => onSelectTicket(it.ticket)}
                              className={`w-full flex items-center justify-between gap-1 px-1.5 py-1 rounded-md border text-[10px] font-semibold text-left transition-colors ${meta.chipClass}`}
                              title={`${it.ticket.numeroOS} — ${it.ticket.ambiente.localNome} (${meta.label})`}
                            >
                              <span className="truncate min-w-0">
                                {timeStr}
                                {shortOsCode(it.ticket.numeroOS)} {it.ticket.ambiente.localNome}
                              </span>
                              <AvatarStack assignees={it.assignees} max={2} size="xs" />
                            </button>
                          );
                        })}

                        {overflowCount > 0 && (
                          <button
                            type="button"
                            onClick={() => openDayView(cell.ymd)}
                            className="w-full text-center text-[10px] font-bold text-[#004B8D] dark:text-sky-400 hover:underline py-0.5"
                          >
                            +{overflowCount} mais
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODO 2: SEMANA                                                      */}
      {/* =================================================================== */}
      {viewMode === 'week' && (
        <div className="overflow-x-auto pb-2">
          <div className="grid grid-cols-7 gap-2.5 min-w-[980px]">
            {weekDays.map((day) => {
              const isToday = day.ymd === todayYmd;
              const list = itemsForDay(day.ymd);

              return (
                <div
                  key={day.ymd}
                  className={`rounded-2xl border flex flex-col min-h-[340px] ${
                    isToday
                      ? 'bg-sky-50/40 dark:bg-sky-950/20 border-[#004B8D]/40 dark:border-sky-700'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => openDayView(day.ymd)}
                    className={`flex items-center justify-between px-3 py-2.5 border-b rounded-t-2xl text-left transition-colors ${
                      isToday
                        ? 'border-[#004B8D]/20 bg-[#004B8D]/5'
                        : 'border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <div>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        {WEEKDAY_SHORT[day.date.getDay()]}
                      </div>
                      <div
                        className={`text-sm font-extrabold leading-tight ${
                          isToday
                            ? 'text-[#b01020] dark:text-red-400'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {day.date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 tabular-nums">
                      {list.length}
                    </span>
                  </button>

                  <div className="p-2 flex-1 flex flex-col gap-2">
                    {list.length === 0 ? (
                      <div className="flex-1 flex items-center justify-center text-[11px] text-slate-400 italic text-center px-2">
                        Sem serviços
                      </div>
                    ) : (
                      list.map((it) => {
                        const status = STATUS_META[it.ticket.status];
                        const cat = CATEGORY_META[it.ticket.categoria];
                        const CatIcon = cat.Icon;
                        const timeRange = formatRangeBadge(it.range);

                        return (
                          <button
                            key={`${day.ymd}-${it.ticket.id}`}
                            type="button"
                            onClick={() => onSelectTicket(it.ticket)}
                            className={`w-full text-left rounded-xl border border-l-4 ${status.borderLeft} border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/90 p-2.5 shadow-sm hover:shadow-md transition-all space-y-1.5`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-[10px] font-extrabold text-slate-700 dark:text-slate-200 tabular-nums truncate">
                                {shortOsCode(it.ticket.numeroOS)}
                              </span>
                              <span
                                className={`w-2 h-2 rounded-full shrink-0 ${PRIORITY_DOT[it.ticket.prioridade]}`}
                                title={`Prioridade: ${it.ticket.prioridade}`}
                              />
                            </div>

                            <div className="flex items-center gap-1 text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                              <CatIcon className="w-3 h-3 shrink-0" />
                              <span className="truncate">{cat.label}</span>
                            </div>

                            <div className="text-xs font-bold text-slate-900 dark:text-slate-100 leading-snug line-clamp-2">
                              {it.ticket.ambiente.localNome}
                            </div>

                            {timeRange && (
                              <div className="inline-flex items-center gap-1 text-[10px] font-bold text-[#004B8D] dark:text-sky-400">
                                <Clock className="w-3 h-3" />
                                {timeRange}
                              </div>
                            )}

                            <div className="flex items-center justify-between gap-1 pt-1">
                              <span
                                className={`inline-block px-1.5 py-0.5 rounded-md border text-[9px] font-bold truncate max-w-[100px] ${status.badgeClass}`}
                              >
                                {status.short}
                              </span>
                              <AvatarStack assignees={it.assignees} max={3} size="sm" />
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODO 3: DIA                                                         */}
      {/* =================================================================== */}
      {viewMode === 'day' && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Agenda do Dia — {dayItems.length} ordem(ns) de serviço
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Clique em um card para abrir triagem, execução, ARPT ou impressão.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setViewMode('hours')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700"
            >
              <Clock className="w-3.5 h-3.5" />
              Ver grade horária
            </button>
          </div>

          {dayItems.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
              Nenhuma ordem de serviço programada para esta data com os filtros atuais.
            </div>
          ) : (
            <div className="space-y-3">
              {dayItems.map((it) => {
                const status = STATUS_META[it.ticket.status];
                const cat = CATEGORY_META[it.ticket.categoria];
                const CatIcon = cat.Icon;
                const timeRange = formatRangeBadge(it.range);

                return (
                  <button
                    key={it.ticket.id}
                    type="button"
                    onClick={() => onSelectTicket(it.ticket)}
                    className={`w-full text-left rounded-2xl border border-l-4 ${status.borderLeft} border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/60 hover:bg-white dark:hover:bg-slate-800 hover:shadow-md transition-all p-4 space-y-2.5`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-extrabold text-slate-900 dark:text-slate-100 tabular-nums">
                          {it.ticket.numeroOS}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-bold ${status.badgeClass}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${status.dotClass}`} />
                          {status.label}
                        </span>
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-[10px] font-bold">
                          <CatIcon className="w-3 h-3" />
                          {cat.label}
                        </span>
                        {it.ticket.exigeArpt && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-100 text-[#b01020] dark:bg-red-950/60 dark:text-red-300 text-[10px] font-bold">
                            <ShieldAlert className="w-3 h-3" />
                            ARPT
                          </span>
                        )}
                      </div>

                      {timeRange ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#004B8D]/10 text-[#004B8D] dark:text-sky-300 text-xs font-bold tabular-nums">
                          <Clock className="w-3.5 h-3.5" />
                          {timeRange}
                        </span>
                      ) : (
                        <span className="text-[11px] font-semibold text-slate-400">Dia inteiro</span>
                      )}
                    </div>

                    <div className="flex items-start gap-1.5 text-sm font-bold text-slate-900 dark:text-slate-100">
                      <MapPin className="w-4 h-4 text-[#b01020] shrink-0 mt-0.5" />
                      <span>
                        {it.ticket.ambiente.localNome}{' '}
                        <span className="font-normal text-slate-500 dark:text-slate-400">
                          • {it.ticket.ambiente.bloco} — {it.ticket.ambiente.setor}
                        </span>
                      </span>
                    </div>

                    {it.ticket.descricao && (
                      <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                        {it.ticket.descricao}
                      </p>
                    )}

                    {/* Metadados contextuais de categoria */}
                    {it.ticket.categoria === 'TRANSPORTE' && it.ticket.transporte && (
                      <div className="text-xs font-medium text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 rounded-lg px-2.5 py-1.5">
                        {it.ticket.transporte.origem || '—'} → {it.ticket.transporte.destino || '—'}
                        {it.ticket.transporte.descricao ? ` • ${it.ticket.transporte.descricao}` : ''}
                      </div>
                    )}
                    {it.ticket.categoria === 'EQUIPAMENTO' && it.ticket.equipamento?.nome && (
                      <div className="text-xs font-medium text-slate-700 dark:text-slate-300">
                        Equipamento: <span className="font-bold">{it.ticket.equipamento.nome}</span>
                        {it.ticket.equipamento.patrimonio
                          ? ` (${it.ticket.equipamento.patrimonio})`
                          : ''}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-700/70">
                      <div className="flex flex-wrap items-center gap-2">
                        {it.assignees.length > 0 ? (
                          it.assignees.map((person) => (
                            <div
                              key={`${person.uid}-${person.papel}`}
                              className="inline-flex items-center gap-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-full pl-1 pr-2.5 py-0.5"
                            >
                              <AvatarCircle person={person} size="sm" />
                              <span className="text-[11px] font-semibold text-slate-800 dark:text-slate-200">
                                {person.nome}
                              </span>
                              <span
                                className={`text-[9px] font-bold uppercase px-1.5 rounded-full ${
                                  person.papel === 'EXECUTOR'
                                    ? 'bg-[#004B8D]/10 text-[#004B8D] dark:text-sky-300'
                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                                }`}
                              >
                                {person.papel}
                              </span>
                            </div>
                          ))
                        ) : (
                          <span className="text-[11px] text-slate-400 italic">
                            Sem equipe designada
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-1">
                        {(it.ticket.etiquetas || []).slice(0, 3).map((tagName) => {
                          const meta = tagByName.get(tagName.toLowerCase());
                          return (
                            <span
                              key={tagName}
                              style={
                                meta?.corHex
                                  ? {
                                      borderColor: meta.corHex,
                                      color: meta.corHex,
                                      backgroundColor: `${meta.corHex}14`,
                                    }
                                  : undefined
                              }
                              className="px-2 py-0.5 rounded-full border border-slate-300 dark:border-slate-600 text-[10px] font-bold"
                            >
                              {tagName}
                            </span>
                          );
                        })}
                        {it.ticket.totalHHT > 0 && (
                          <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300 tabular-nums ml-1">
                            {Number(it.ticket.totalHHT).toFixed(2)}h
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* =================================================================== */}
      {/* MODO 4: HORAS (07:00 – 21:00)                                       */}
      {/* =================================================================== */}
      {viewMode === 'hours' && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
          {/* Faixa Dia inteiro / Sem horário */}
          <div className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 p-3">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
              Dia inteiro / Sem horário definido ({allDayItems.length})
            </div>
            {allDayItems.length === 0 ? (
              <p className="text-xs text-slate-400 italic">
                Nenhum serviço sem horário nesta data.
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {allDayItems.map((it) => {
                  const status = STATUS_META[it.ticket.status];
                  return (
                    <button
                      key={it.ticket.id}
                      type="button"
                      onClick={() => onSelectTicket(it.ticket)}
                      className={`inline-flex items-center gap-2 px-2.5 py-1 rounded-lg border text-xs font-semibold transition-colors max-w-full ${status.chipClass}`}
                    >
                      <span className="font-extrabold tabular-nums">
                        {shortOsCode(it.ticket.numeroOS)}
                      </span>
                      <span className="truncate max-w-[200px] sm:max-w-[280px]">
                        {it.ticket.ambiente.localNome}
                      </span>
                      <AvatarStack assignees={it.assignees} max={2} size="xs" />
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Grade horária 07:00 – 21:00 */}
          <div className="relative flex overflow-x-auto">
            {/* Coluna de horas */}
            <div className="w-14 sm:w-16 shrink-0 border-r border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900">
              {Array.from({ length: HOUR_END - HOUR_START + 1 }, (_, i) => HOUR_START + i).map(
                (hour) => (
                  <div
                    key={hour}
                    style={{ height: HOUR_HEIGHT }}
                    className="pr-2 pt-1 text-right text-[11px] font-bold text-slate-400 dark:text-slate-500 tabular-nums border-b border-slate-100 dark:border-slate-800/80"
                  >
                    {pad2(hour)}:00
                  </div>
                )
              )}
            </div>

            {/* Área dos eventos */}
            <div
              className="relative flex-1 min-w-[280px]"
              style={{ height: (HOUR_END - HOUR_START + 1) * HOUR_HEIGHT }}
            >
              {Array.from({ length: HOUR_END - HOUR_START + 1 }, (_, i) => HOUR_START + i).map(
                (hour) => (
                  <div
                    key={hour}
                    style={{ height: HOUR_HEIGHT }}
                    className="border-b border-slate-100 dark:border-slate-800/80"
                  />
                )
              )}

              {positionedTimedItems.length === 0 && (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <div className="px-4 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs text-slate-500 dark:text-slate-400">
                    Nenhum serviço com horário específico definido entre 07:00 e 21:00.
                  </div>
                </div>
              )}

              {positionedTimedItems.map(({ item, top, height, col, totalCols }) => {
                const status = STATUS_META[item.ticket.status];
                const widthPct = 100 / totalCols;
                const leftPct = col * widthPct;
                const timeRange = formatRangeBadge(item.range);

                return (
                  <button
                    key={item.ticket.id}
                    type="button"
                    onClick={() => onSelectTicket(item.ticket)}
                    style={{
                      top: top + 2,
                      height: height - 4,
                      left: `calc(${leftPct}% + 4px)`,
                      width: `calc(${widthPct}% - 8px)`,
                    }}
                    className={`absolute rounded-xl border border-l-4 ${status.borderLeft} ${status.chipClass} px-2.5 py-1.5 text-left shadow-sm hover:shadow-md hover:z-20 transition-all overflow-hidden flex flex-col justify-between`}
                    title={`${item.ticket.numeroOS} — ${item.ticket.ambiente.localNome} (${timeRange || ''})`}
                  >
                    <div className="flex items-start justify-between gap-1.5 min-w-0">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-[10px] font-extrabold tabular-nums">
                          <span>{timeRange}</span>
                          <span>• {shortOsCode(item.ticket.numeroOS)}</span>
                        </div>
                        <div className="text-xs font-bold truncate">
                          {item.ticket.ambiente.localNome}
                        </div>
                      </div>
                      <AvatarStack assignees={item.assignees} max={2} size="xs" />
                    </div>
                    {height >= 54 && (
                      <div className="text-[10px] opacity-80 truncate">
                        {CATEGORY_META[item.ticket.categoria].label} • {status.label}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
