import React, { useRef, useState } from 'react';
import {
  Search,
  Filter,
  MapPin,
  Users,
  Package,
  ArrowRight,
  Eye,
  Clock,
  Camera,
  Building2,
  Wrench,
  Truck,
  Recycle,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  AlignJustify,
  Lock,
  ShieldAlert,
} from 'lucide-react';
import { Ticket, TicketStatus, OsCategory, Prioridade } from '../types';
import { MaintenanceService } from '../services/maintenanceService';
import { useAuth } from '../contexts/AuthContext';
import { useTableSort } from '../hooks/useTableSort';
import { SortableHeader } from './SortableHeader';

type TicketSortKey =
  | 'numeroOS'
  | 'categoria'
  | 'ambiente'
  | 'descricao'
  | 'prioridade'
  | 'totalHHT'
  | 'status';

const PRIORITY_WEIGHT: Record<Prioridade, number> = {
  BAIXA: 1,
  MEDIA: 2,
  ALTA: 3,
  URGENTE: 4,
  EMERGENCIA: 5,
};

interface KanbanBoardProps {
  tickets: Ticket[];
  onSelectTicket: (ticket: Ticket) => void;
  viewMode?: 'kanban' | 'tabela';
}

interface ColumnConfig {
  id: TicketStatus;
  title: string;
  shortTitle: string;
  nextStatus?: TicketStatus;
  nextLabel?: string;
  accentBar: string;
  dotColor: string;
  badgeClass: string;
}

function getInitials(nome: string): string {
  const parts = (nome || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

const COLUMNS: ColumnConfig[] = [
  {
    id: 'aguardando_autorizacao',
    title: 'Aguard. Autorização',
    shortTitle: 'Autoriz.',
    accentBar: 'bg-amber-600',
    dotColor: 'bg-amber-600',
    badgeClass: 'bg-amber-100 text-amber-900 dark:bg-amber-950/80 dark:text-amber-300 border-amber-300 dark:border-amber-800',
  },
  {
    id: 'em_cotacao_terceiro',
    title: 'Cotação Terceiro',
    shortTitle: 'Cotação',
    accentBar: 'bg-violet-600',
    dotColor: 'bg-violet-600',
    badgeClass: 'bg-violet-100 text-violet-900 dark:bg-violet-950/80 dark:text-violet-300 border-violet-300 dark:border-violet-800',
  },
  {
    id: 'novo',
    title: 'Novo (Triagem)',
    shortTitle: 'Novo',
    nextStatus: 'planejado',
    nextLabel: 'Planejar',
    accentBar: 'bg-amber-500',
    dotColor: 'bg-amber-500',
    badgeClass: 'bg-amber-100 text-amber-900 dark:bg-amber-950/80 dark:text-amber-300 border-amber-200 dark:border-amber-900',
  },
  {
    id: 'planejado',
    title: 'Planejado',
    shortTitle: 'Planejado',
    nextStatus: 'em_execucao',
    nextLabel: 'Iniciar',
    accentBar: 'bg-[#004B8D]',
    dotColor: 'bg-[#004B8D]',
    badgeClass: 'bg-sky-100 text-sky-900 dark:bg-sky-950/80 dark:text-sky-300 border-sky-200 dark:border-sky-900',
  },
  {
    id: 'em_execucao',
    title: 'Em Execução',
    shortTitle: 'Execução',
    nextStatus: 'aguardando_aprovacao',
    nextLabel: 'Concluir',
    accentBar: 'bg-indigo-600',
    dotColor: 'bg-indigo-600',
    badgeClass: 'bg-indigo-100 text-indigo-900 dark:bg-indigo-950/80 dark:text-indigo-300 border-indigo-200 dark:border-indigo-900',
  },
  {
    id: 'aguardando_material',
    title: 'Aguardando Material',
    shortTitle: 'Material',
    nextStatus: 'em_execucao',
    nextLabel: 'Retomar',
    accentBar: 'bg-orange-500',
    dotColor: 'bg-orange-500',
    badgeClass: 'bg-orange-100 text-orange-900 dark:bg-orange-950/80 dark:text-orange-300 border-orange-200 dark:border-orange-900',
  },
  {
    id: 'aguardando_aprovacao',
    title: 'Aguardando Aprovação',
    shortTitle: 'Aprovação',
    accentBar: 'bg-purple-600',
    dotColor: 'bg-purple-600',
    badgeClass: 'bg-purple-100 text-purple-900 dark:bg-purple-950/80 dark:text-purple-300 border-purple-200 dark:border-purple-900',
  },
  {
    id: 'reprovado',
    title: 'Devolvido / Pendência',
    shortTitle: 'Devolvido',
    nextStatus: 'em_execucao',
    nextLabel: 'Reabrir',
    accentBar: 'bg-[#b01020]',
    dotColor: 'bg-[#b01020]',
    badgeClass: 'bg-red-100 text-[#b01020] dark:bg-red-950/80 dark:text-red-300 border-red-200 dark:border-red-900',
  },
  {
    id: 'finalizado',
    title: 'Aprovado / Finalizado',
    shortTitle: 'Finalizado',
    accentBar: 'bg-emerald-600',
    dotColor: 'bg-emerald-600',
    badgeClass: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950/80 dark:text-emerald-300 border-emerald-200 dark:border-emerald-900',
  },
];

export const KanbanBoard: React.FC<KanbanBoardProps> = ({
  tickets,
  onSelectTicket,
  viewMode = 'kanban',
}) => {
  const { canExecute } = useAuth();
  const scrollRef = useRef<HTMLDivElement>(null);
  const colRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const [searchTerm, setSearchTerm] = useState('');
  const [filterCategoria, setFilterCategoria] = useState<string>('TODAS');
  const [filterPrioridade, setFilterPrioridade] = useState<string>('TODAS');
  const [draggedTicketId, setDraggedTicketId] = useState<string | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<string | null>(null);
  const [focusedCol, setFocusedCol] = useState<TicketStatus>('novo');
  const [compact, setCompact] = useState(false);
  const [hideEmpty, setHideEmpty] = useState(false);
  const [singleColMobile, setSingleColMobile] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false,
  );
  const { sortState, toggleSort, sortItems } = useTableSort<TicketSortKey>();

  const filteredTickets = tickets.filter((t) => {
    const term = searchTerm.toLowerCase();
    const matchesSearch =
      (t.descricao || '').toLowerCase().includes(term) ||
      (t.residuosTipos || []).join(' ').toLowerCase().includes(term) ||
      t.numeroOS.toLowerCase().includes(term) ||
      t.ambiente.localNome.toLowerCase().includes(term) ||
      (t.equipamento?.nome || '').toLowerCase().includes(term) ||
      (t.equipamento?.patrimonio || '').toLowerCase().includes(term) ||
      (t.transporte?.origem || '').toLowerCase().includes(term) ||
      (t.transporte?.destino || '').toLowerCase().includes(term) ||
      (t.transporte?.descricao || '').toLowerCase().includes(term) ||
      t.solicitante.nome.toLowerCase().includes(term);

    const matchesCat = filterCategoria === 'TODAS' || t.categoria === filterCategoria;
    const matchesPrio = filterPrioridade === 'TODAS' || t.prioridade === filterPrioridade;
    return matchesSearch && matchesCat && matchesPrio;
  });

  const sortedTickets = sortItems(filteredTickets, {
    numeroOS: (t) => t.numeroOS,
    categoria: (t) => t.categoria,
    ambiente: (t) => t.ambiente.localNome,
    descricao: (t) => t.descricao || (t.residuosTipos || []).join(', ') || (t.categoria === 'COLETA_RESIDUOS' ? 'Coleta de resíduos' : ''),
    prioridade: (t) => PRIORITY_WEIGHT[t.prioridade] ?? 0,
    totalHHT: (t) => t.totalHHT || 0,
    status: (t) => t.status,
  });

  const jumpToColumn = (colId: TicketStatus) => {
    setFocusedCol(colId);
    const el = colRefs.current[colId];
    if (el && !singleColMobile) {
      el.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  };

  const scrollBoard = (delta: number) => {
    scrollRef.current?.scrollBy({ left: delta, behavior: 'smooth' });
  };

  const isBlockedEquipmentStatus = (status: TicketStatus) =>
    status === 'aguardando_autorizacao' || status === 'em_cotacao_terceiro';

  const handleDragStart = (e: React.DragEvent, ticket: Ticket) => {
    if (!canExecute || isBlockedEquipmentStatus(ticket.status)) return;
    setDraggedTicketId(ticket.id);
    e.dataTransfer.setData('text/plain', ticket.id);
  };

  const handleDrop = async (e: React.DragEvent, targetStatus: TicketStatus) => {
    e.preventDefault();
    setDragOverColumn(null);
    if (isBlockedEquipmentStatus(targetStatus)) return;
    const id = e.dataTransfer.getData('text/plain') || draggedTicketId;
    const srcTicket = tickets.find((t) => t.id === id);
    if (srcTicket && isBlockedEquipmentStatus(srcTicket.status)) {
      setDraggedTicketId(null);
      return;
    }
    if (id && canExecute) {
      await MaintenanceService.updateTicketStatus(id, targetStatus);
      setDraggedTicketId(null);
    }
  };

  const getPriorityBadge = (p: Prioridade) => {
    switch (p) {
      case 'EMERGENCIA':
      case 'URGENTE':
        return 'bg-[#b01020] text-white font-extrabold';
      case 'ALTA':
        return 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300 font-bold border border-amber-300 dark:border-amber-800';
      case 'MEDIA':
        return 'bg-sky-100 text-sky-900 dark:bg-sky-950 dark:text-sky-300 border border-sky-200 dark:border-sky-900';
      case 'BAIXA':
        return 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-300';
    }
  };

  const renderCategoryBadge = (cat: OsCategory) => {
    const cfg = {
      PREDIAL: { label: 'Predial', Icon: Building2, cls: 'text-[#004B8D] dark:text-sky-300 bg-sky-50 dark:bg-sky-950/60 border-sky-200 dark:border-sky-900' },
      EQUIPAMENTO: { label: 'Equipamento', Icon: Wrench, cls: 'text-[#b01020] dark:text-red-300 bg-red-50 dark:bg-red-950/60 border-red-200 dark:border-red-900' },
      UNIDADE_MOVEL: { label: 'Unid. Móvel', Icon: Truck, cls: 'text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-900' },
      TRANSPORTE: { label: 'Transporte', Icon: Package, cls: 'text-indigo-800 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/60 border-indigo-200 dark:border-indigo-900' },
      COLETA_RESIDUOS: { label: 'Coleta Resíduos', Icon: Recycle, cls: 'text-teal-800 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/60 border-teal-200 dark:border-teal-900' },
    }[cat];
    const Icon = cfg.Icon;
    return (
      <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded border ${cfg.cls}`}>
        <Icon className="w-3 h-3" />
        {cfg.label}
      </span>
    );
  };

  const visibleColumns = COLUMNS.filter((col) => {
    if (singleColMobile) return col.id === focusedCol;
    if (hideEmpty) return filteredTickets.some((t) => t.status === col.id);
    return true;
  });

  return (
    <div className="space-y-3">
      {/* Filtros */}
      <div className="bg-white dark:bg-[#111827] p-3.5 sm:p-4 rounded-2xl border border-[#d8d9e0] dark:border-slate-800 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex-1 min-w-[220px] relative">
          <Search className="w-4 h-4 text-[#4b5563] dark:text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar O.S., ambiente, equipamento, patrimônio ou solicitante..."
            className="w-full pl-10 pr-4 py-2 text-xs sm:text-sm rounded-xl border border-[#d8d9e0] dark:border-slate-700 bg-slate-50 dark:bg-slate-900 outline-none focus:ring-2 focus:ring-[#b01020]"
          />
        </div>

        <div className="flex items-center gap-2 flex-wrap text-xs">
          <Filter className="w-3.5 h-3.5 text-[#4b5563] dark:text-slate-400" />
          <select value={filterCategoria} onChange={(e) => setFilterCategoria(e.target.value)} className="px-2.5 py-1.5 rounded-lg border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold outline-none">
            <option value="TODAS">Todas Categorias</option>
            <option value="PREDIAL">Predial</option>
            <option value="EQUIPAMENTO">Equipamento</option>
            <option value="UNIDADE_MOVEL">Unidade Móvel</option>
            <option value="TRANSPORTE">Transporte</option>
            <option value="COLETA_RESIDUOS">Coleta de Resíduos</option>
          </select>
          <select value={filterPrioridade} onChange={(e) => setFilterPrioridade(e.target.value)} className="px-2.5 py-1.5 rounded-lg border border-[#d8d9e0] dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold outline-none">
            <option value="TODAS">Todas Prioridades</option>
            <option value="EMERGENCIA">Emergência</option>
            <option value="URGENTE">Urgente</option>
            <option value="ALTA">Alta</option>
            <option value="MEDIA">Média</option>
            <option value="BAIXA">Baixa</option>
          </select>
          <span className="text-[#4b5563] dark:text-slate-400 font-mono font-bold pl-2 border-l border-[#d8d9e0] dark:border-slate-700">
            {filteredTickets.length} O.S.
          </span>
        </div>
      </div>

      {/* KANBAN */}
      {viewMode === 'kanban' && (
        <>
          {/* Mini-Mapa Visual de Navegação entre Colunas */}
          <div className="bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-800 rounded-2xl p-2.5 flex flex-wrap items-center justify-between gap-2 sticky top-16 z-10 shadow-xs">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 max-w-full">
              {COLUMNS.map((col) => {
                const count = filteredTickets.filter((t) => t.status === col.id).length;
                const active = focusedCol === col.id;
                return (
                  <button
                    type="button"
                    key={col.id}
                    onClick={() => jumpToColumn(col.id)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-[11px] font-bold border transition-all cursor-pointer shrink-0 ${
                      active
                        ? 'bg-[#0f172a] dark:bg-white text-white dark:text-[#0f172a] border-transparent shadow-xs'
                        : 'bg-slate-50 dark:bg-slate-800/70 border-[#d8d9e0] dark:border-slate-700 text-[#374151] dark:text-slate-300 hover:border-[#b01020]'
                    }`}
                  >
                    <span className={`w-2 h-2 rounded-full ${col.dotColor}`} />
                    <span>{col.shortTitle}</span>
                    <span className={`font-mono text-[10px] px-1.5 rounded-full ${active ? 'bg-white/20 dark:bg-black/10' : 'bg-white dark:bg-slate-900'}`}>
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1.5 text-[11px] shrink-0">
              <button
                type="button"
                onClick={() => setCompact((v) => !v)}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border font-bold cursor-pointer ${
                  compact
                    ? 'bg-[#004B8D] text-white border-[#004B8D]'
                    : 'border-[#d8d9e0] dark:border-slate-700'
                }`}
              >
                {compact ? <AlignJustify className="w-3.5 h-3.5" /> : <LayoutGrid className="w-3.5 h-3.5" />}
                <span>{compact ? 'Compacto' : 'Detalhado'}</span>
              </button>
              <button
                type="button"
                onClick={() => setHideEmpty((v) => !v)}
                className={`px-2.5 py-1.5 rounded-lg border font-bold cursor-pointer hidden sm:inline-flex ${
                  hideEmpty
                    ? 'bg-[#b01020] text-white border-[#b01020]'
                    : 'border-[#d8d9e0] dark:border-slate-700'
                }`}
              >
                {hideEmpty ? 'Mostrando c/ O.S.' : 'Ocultar vazias'}
              </button>
              <button
                type="button"
                onClick={() => setSingleColMobile((v) => !v)}
                className={`px-2.5 py-1.5 rounded-lg border font-bold cursor-pointer md:hidden ${
                  singleColMobile
                    ? 'bg-[#b01020] text-white border-[#b01020]'
                    : 'border-[#d8d9e0] dark:border-slate-700'
                }`}
              >
                {singleColMobile ? '1 Coluna' : 'Todas'}
              </button>
            </div>
          </div>

          <div className="relative">
            {!singleColMobile && (
              <>
                <button
                  type="button"
                  aria-label="Rolar colunas para a esquerda"
                  onClick={() => scrollBoard(-340)}
                  className="hidden lg:flex absolute -left-3 top-1/2 -translate-y-1/2 z-10 w-9 h-9 rounded-full bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-700 shadow-lg items-center justify-center hover:bg-[#b01020] hover:text-white cursor-pointer"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  aria-label="Rolar colunas para a direita"
                  onClick={() => scrollBoard(340)}
                  className="hidden lg:flex absolute -right-3 top-1/2 -translate-y-1/2 z-10 w-9 h-9 rounded-full bg-white dark:bg-[#111827] border border-[#d8d9e0] dark:border-slate-700 shadow-lg items-center justify-center hover:bg-[#b01020] hover:text-white cursor-pointer"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </>
            )}

            <div
              ref={scrollRef}
              className={`flex gap-3.5 overflow-x-auto pb-5 pt-1 scroll-smooth ${
                singleColMobile ? 'flex-col' : ''
              }`}
            >
              {visibleColumns.map((col) => {
                const colTickets = filteredTickets.filter((t) => t.status === col.id);
                const isTarget = dragOverColumn === col.id;
                const isFocused = focusedCol === col.id;
                return (
                  <div
                    key={col.id}
                    ref={(el) => {
                      colRefs.current[col.id] = el;
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragOverColumn(col.id);
                    }}
                    onDragLeave={() => setDragOverColumn(null)}
                    onDrop={(e) => handleDrop(e, col.id)}
                    className={`${
                      singleColMobile ? 'w-full' : 'flex-1 min-w-[290px] max-w-[330px]'
                    } bg-slate-100 dark:bg-slate-900/60 rounded-2xl border flex flex-col max-h-[calc(100vh-250px)] transition-all ${
                      isTarget
                        ? 'border-[#b01020] ring-2 ring-[#b01020]/30'
                        : isFocused && !singleColMobile
                        ? 'border-[#b01020]/60'
                        : 'border-[#d8d9e0] dark:border-slate-800'
                    }`}
                  >
                    <div className={`h-1.5 w-full rounded-t-2xl ${col.accentBar}`} />
                    <div className="p-3 border-b border-[#d8d9e0] dark:border-slate-800 flex items-center justify-between">
                      <h3 className="font-extrabold text-xs sm:text-sm">{col.title}</h3>
                      <span className={`text-[11px] font-mono font-extrabold px-2 py-0.5 rounded-full border ${col.badgeClass}`}>
                        {colTickets.length}
                      </span>
                    </div>

                    <div className={`p-2.5 overflow-y-auto flex-1 ${compact ? 'space-y-2' : 'space-y-2.5'}`}>
                      {colTickets.length === 0 ? (
                        <div className="p-6 text-center text-xs text-[#4b5563] dark:text-slate-400 border border-dashed border-[#d8d9e0] dark:border-slate-700 rounded-xl">
                          Nenhuma O.S. nesta etapa
                        </div>
                      ) : (
                        colTickets.map((ticket) => {
                          const isLocked = isBlockedEquipmentStatus(ticket.status);
                          return (
                          <div
                            key={ticket.id}
                            draggable={canExecute && !isLocked}
                            onDragStart={(e) => handleDragStart(e, ticket)}
                            onClick={() => onSelectTicket(ticket)}
                            className={`bg-white dark:bg-[#111827] rounded-xl border hover:border-[#b01020] dark:hover:border-red-500 shadow-2xs hover:shadow-md transition-all cursor-pointer ${
                              isLocked
                                ? 'border-amber-300 dark:border-amber-800/80'
                                : 'border-[#d8d9e0] dark:border-slate-700'
                            } ${
                              compact ? 'p-2.5 space-y-1.5' : 'p-3.5 space-y-2'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="font-mono text-[11px] font-bold text-[#b01020] dark:text-red-400 truncate">
                                {ticket.numeroOS}
                              </span>
                              <div className="flex items-center gap-1 shrink-0">
                                {ticket.exigeArpt && (
                                  <span
                                    title="Exige Análise de Risco (ARPT)"
                                    className="inline-flex items-center gap-0.5 text-[9px] font-extrabold px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 dark:bg-amber-950/80 dark:text-amber-200 border border-amber-300 dark:border-amber-800"
                                  >
                                    <ShieldAlert className="w-2.5 h-2.5" />
                                    ARPT
                                  </span>
                                )}
                                <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${getPriorityBadge(ticket.prioridade)}`}>
                                  {ticket.prioridade}
                                </span>
                              </div>
                            </div>

                            {isLocked && (
                              <div className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800">
                                <Lock className="w-2.5 h-2.5 shrink-0" />
                                <span>Bloqueada • Gestão</span>
                              </div>
                            )}

                            {!compact && (
                              <div className="flex flex-wrap gap-1">
                                {renderCategoryBadge(ticket.categoria)}
                                {(ticket.residuosTipos || []).slice(0, 2).map((tipo) => (
                                  <span
                                    key={tipo}
                                    className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 border border-teal-200 dark:border-teal-900"
                                  >
                                    {tipo}
                                  </span>
                                ))}
                                {(ticket.residuosTipos || []).length > 2 && (
                                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-teal-100 dark:bg-teal-900/60 text-teal-900 dark:text-teal-200">
                                    +{(ticket.residuosTipos || []).length - 2}
                                  </span>
                                )}
                                {ticket.etiquetas.slice(0, 2).map((tag) => (
                                  <span key={tag} className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[#374151] dark:text-slate-300">
                                    {tag}
                                  </span>
                                ))}
                              </div>
                            )}

                            <div className="flex items-center gap-1 text-xs font-bold">
                              <MapPin className="w-3.5 h-3.5 text-[#b01020] shrink-0" />
                              <span className="truncate">{ticket.ambiente.localNome}</span>
                            </div>

                            {!compact && ticket.categoria === 'TRANSPORTE' && ticket.transporte?.origem && ticket.transporte?.destino ? (
                              <p className="text-xs text-indigo-800 dark:text-indigo-300 font-medium line-clamp-2 leading-relaxed">
                                {ticket.transporte.origem} → {ticket.transporte.destino}
                                {ticket.transporte.descricao ? ` • ${ticket.transporte.descricao}` : ''}
                              </p>
                            ) : !compact ? (
                              <p className="text-xs text-[#374151] dark:text-slate-300 line-clamp-2 leading-relaxed">
                                {ticket.descricao || (ticket.categoria === 'COLETA_RESIDUOS' ? 'Coleta de resíduos' : '')}
                              </p>
                            ) : null}

                            <div className="pt-1.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 text-[11px]">
                              <div className="flex items-center gap-1.5 text-[#4b5563] dark:text-slate-400 min-w-0">
                                {ticket.tecnicosDesignados.length > 0 ? (
                                  <div className="flex items-center -space-x-1.5 shrink-0">
                                    {ticket.tecnicosDesignados.slice(0, 3).map((t) => {
                                      const papelCode = t.papel === 'AUXILIAR' ? 'A' : 'E';
                                      const papelLabel = t.papel === 'AUXILIAR' ? 'Auxiliar' : 'Executor';
                                      return (
                                        <div
                                          key={t.uid}
                                          title={`${t.nome} (${papelLabel})`}
                                          className="relative w-6 h-6 rounded-full ring-2 ring-white dark:ring-[#111827] bg-[#004B8D] text-white text-[9px] font-black flex items-center justify-center overflow-hidden"
                                        >
                                          {t.avatarUrl ? (
                                            <img
                                              src={t.avatarUrl}
                                              alt={t.nome}
                                              className="w-full h-full object-cover"
                                            />
                                          ) : (
                                            <span>{getInitials(t.nome)}</span>
                                          )}
                                          <span
                                            className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full text-[6px] leading-none flex items-center justify-center font-black ring-1 ring-white dark:ring-[#111827] ${
                                              papelCode === 'E'
                                                ? 'bg-emerald-600 text-white'
                                                : 'bg-slate-600 text-white'
                                            }`}
                                          >
                                            {papelCode}
                                          </span>
                                        </div>
                                      );
                                    })}
                                    {ticket.tecnicosDesignados.length > 3 && (
                                      <div className="w-6 h-6 rounded-full ring-2 ring-white dark:ring-[#111827] bg-slate-200 dark:bg-slate-700 text-[#0f172a] dark:text-white text-[9px] font-bold flex items-center justify-center">
                                        +{ticket.tecnicosDesignados.length - 3}
                                      </div>
                                    )}
                                  </div>
                                ) : (
                                  <span className="inline-flex items-center gap-1 truncate">
                                    <Users className="w-3 h-3 shrink-0" />
                                    <span className="truncate">Sem equipe</span>
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                {ticket.fotosAvaria.length > 0 && (
                                  <span className="inline-flex items-center gap-0.5 font-mono text-[#4b5563] dark:text-slate-400">
                                    <Camera className="w-3 h-3" />
                                    {ticket.fotosAvaria.length}
                                  </span>
                                )}
                                {ticket.totalHHT > 0 && (
                                  <span className="inline-flex items-center gap-0.5 font-mono font-bold text-[#004B8D] dark:text-sky-400">
                                    <Clock className="w-3 h-3" />
                                    {ticket.totalHHT.toFixed(1)}h
                                  </span>
                                )}
                                {ticket.materiais.length > 0 && (
                                  <span className="inline-flex items-center gap-0.5 font-mono text-orange-600 dark:text-orange-400">
                                    <Package className="w-3 h-3" />
                                    {ticket.materiais.length}
                                  </span>
                                )}
                                {col.nextStatus && canExecute && !isLocked && !compact && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      MaintenanceService.updateTicketStatus(ticket.id, col.nextStatus!);
                                    }}
                                    className="px-1.5 py-0.5 rounded bg-slate-100 hover:bg-[#b01020] hover:text-white dark:bg-slate-800 font-bold text-[10px] flex items-center gap-0.5 cursor-pointer"
                                  >
                                    {col.nextLabel}
                                    <ArrowRight className="w-3 h-3" />
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}

      {/* TABELA */}
      {viewMode === 'tabela' && (
        <div className="bg-white dark:bg-[#111827] rounded-2xl border border-[#d8d9e0] dark:border-slate-800 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800/70 text-[#374151] dark:text-slate-300 font-bold uppercase text-[11px] border-b border-[#d8d9e0] dark:border-slate-800">
                <tr>
                  <SortableHeader label="O.S." sortKey="numeroOS" sortState={sortState} onToggle={toggleSort} className="py-3 px-4" />
                  <SortableHeader label="Categoria" sortKey="categoria" sortState={sortState} onToggle={toggleSort} className="py-3 px-4" />
                  <SortableHeader label="Ambiente" sortKey="ambiente" sortState={sortState} onToggle={toggleSort} className="py-3 px-4" />
                  <SortableHeader label="Descrição" sortKey="descricao" sortState={sortState} onToggle={toggleSort} className="py-3 px-4" />
                  <SortableHeader label="Prioridade" sortKey="prioridade" sortState={sortState} onToggle={toggleSort} className="py-3 px-4" />
                  <SortableHeader label="HHT" sortKey="totalHHT" sortState={sortState} onToggle={toggleSort} className="py-3 px-4" />
                  <SortableHeader label="Status" sortKey="status" sortState={sortState} onToggle={toggleSort} className="py-3 px-4" />
                  <th className="py-3 px-4 text-right">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {sortedTickets.map((t) => (
                  <tr
                    key={t.id}
                    onClick={() => onSelectTicket(t)}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer"
                  >
                    <td className="py-3 px-4 font-mono font-bold text-[#b01020] dark:text-red-400 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <span>{t.numeroOS}</span>
                        {t.exigeArpt && (
                          <span className="text-[9px] font-extrabold px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 dark:bg-amber-950/80 dark:text-amber-200 border border-amber-300 dark:border-amber-800">
                            ARPT
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">{renderCategoryBadge(t.categoria)}</td>
                    <td className="py-3 px-4 font-semibold whitespace-nowrap">{t.ambiente.localNome}</td>
                    <td className="py-3 px-4 max-w-xs text-[#374151] dark:text-slate-300">
                      <div className="space-y-1">
                        {t.residuosTipos && t.residuosTipos.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {t.residuosTipos.slice(0, 2).map((tipo) => (
                              <span
                                key={tipo}
                                className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 border border-teal-200 dark:border-teal-900"
                              >
                                {tipo}
                              </span>
                            ))}
                            {t.residuosTipos.length > 2 && (
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-teal-100 dark:bg-teal-900/60 text-teal-900 dark:text-teal-200">
                                +{t.residuosTipos.length - 2}
                              </span>
                            )}
                          </div>
                        )}
                        <div className="truncate">
                          {t.descricao || (t.categoria === 'COLETA_RESIDUOS' ? 'Coleta de resíduos' : '')}
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${getPriorityBadge(t.prioridade)}`}>
                        {t.prioridade}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono font-bold whitespace-nowrap">
                      {(t.totalHHT || 0).toFixed(2)}h
                    </td>
                    <td className="py-3 px-4 uppercase text-[11px] font-bold whitespace-nowrap">
                      {isBlockedEquipmentStatus(t.status) ? (
                        <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-300">
                          <Lock className="w-3 h-3" />
                          {t.status.replace(/_/g, ' ')}
                        </span>
                      ) : (
                        t.status.replace(/_/g, ' ')
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        className="text-[#b01020] dark:text-red-400 font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Abrir</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
