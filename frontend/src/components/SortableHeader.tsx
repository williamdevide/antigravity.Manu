import React from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import type { SortDirection, SortState } from '../hooks/useTableSort';

interface SortableHeaderProps<K extends string> {
  label: string;
  sortKey: K;
  sortState: SortState<K>;
  onToggle: (key: K) => void;
  className?: string;
  align?: 'left' | 'center' | 'right';
}

function getAriaSort(direction: SortDirection): 'ascending' | 'descending' | 'none' {
  if (direction === 'asc') return 'ascending';
  if (direction === 'desc') return 'descending';
  return 'none';
}

function getNextSortTitle(label: string, direction: SortDirection): string {
  if (direction === 'asc') {
    return `${label}: ordem crescente (clique para decrescente)`;
  }
  if (direction === 'desc') {
    return `${label}: ordem decrescente (clique para desligar ordenação)`;
  }
  return `Ordenar por ${label} (crescente)`;
}

function renderSortIcon(direction: SortDirection) {
  if (direction === 'asc') {
    return <ArrowUp className="w-3.5 h-3.5 shrink-0 text-[#b01020] dark:text-red-400" aria-hidden="true" />;
  }
  if (direction === 'desc') {
    return <ArrowDown className="w-3.5 h-3.5 shrink-0 text-[#b01020] dark:text-red-400" aria-hidden="true" />;
  }
  return <ArrowUpDown className="w-3.5 h-3.5 shrink-0 opacity-45 group-hover:opacity-80 transition-opacity" aria-hidden="true" />;
}

/**
 * Cabeçalho de tabela ordenável com ciclo de 3 estados (ASC -> DESC -> desligado).
 */
export function SortableHeader<K extends string>({
  label,
  sortKey,
  sortState,
  onToggle,
  className = '',
  align = 'left',
}: SortableHeaderProps<K>) {
  const activeDirection: SortDirection = sortState.key === sortKey ? sortState.direction : null;
  const isActive = activeDirection !== null;

  const justifyClass =
    align === 'right' ? 'justify-end' : align === 'center' ? 'justify-center' : 'justify-start';

  return (
    <th aria-sort={getAriaSort(activeDirection)} className={className}>
      <button
        type="button"
        onClick={() => onToggle(sortKey)}
        title={getNextSortTitle(label, activeDirection)}
        className={`group inline-flex w-full items-center gap-1.5 ${justifyClass} cursor-pointer select-none uppercase tracking-wider transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#b01020] dark:focus-visible:ring-red-400 rounded ${
          isActive
            ? 'text-[#b01020] dark:text-red-400 font-bold'
            : 'hover:text-slate-900 dark:hover:text-white'
        }`}
      >
        <span>{label}</span>
        {renderSortIcon(activeDirection)}
      </button>
    </th>
  );
}

interface SortPillButtonProps<K extends string> {
  label: string;
  sortKey: K;
  sortState: SortState<K>;
  onToggle: (key: K) => void;
  className?: string;
}

/**
 * Botão tipo pílula para ordenar grades de cards em 3 estados (ASC -> DESC -> desligado).
 */
export function SortPillButton<K extends string>({
  label,
  sortKey,
  sortState,
  onToggle,
  className = '',
}: SortPillButtonProps<K>) {
  const activeDirection: SortDirection = sortState.key === sortKey ? sortState.direction : null;
  const isActive = activeDirection !== null;

  return (
    <button
      type="button"
      onClick={() => onToggle(sortKey)}
      title={getNextSortTitle(label, activeDirection)}
      aria-pressed={isActive}
      className={`group inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#b01020] dark:focus-visible:ring-red-400 ${
        isActive
          ? 'bg-[#b01020]/10 dark:bg-red-500/15 border-[#b01020]/40 dark:border-red-400/50 text-[#b01020] dark:text-red-400'
          : 'bg-white dark:bg-[#111827] border-[#d8d9e0] dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-slate-400 dark:hover:border-slate-600 hover:text-slate-900 dark:hover:text-white'
      } ${className}`}
    >
      <span>{label}</span>
      {renderSortIcon(activeDirection)}
    </button>
  );
}

export default SortableHeader;
