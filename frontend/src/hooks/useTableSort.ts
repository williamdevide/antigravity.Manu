import { useCallback, useState } from 'react';

export type SortDirection = 'asc' | 'desc' | null;

export interface SortState<K extends string> {
  key: K | null;
  direction: SortDirection;
}

export type SortValue = string | number | boolean | null | undefined;

function isEmptySortValue(value: SortValue): boolean {
  return value === null || value === undefined || value === '';
}

function compareSortValues(a: SortValue, b: SortValue): number {
  if (typeof a === 'number' && typeof b === 'number') {
    return a - b;
  }
  if (typeof a === 'boolean' && typeof b === 'boolean') {
    return Number(a) - Number(b);
  }
  return String(a).localeCompare(String(b), 'pt-BR', {
    numeric: true,
    sensitivity: 'base',
  });
}

/**
 * Gerencia ordenação em 3 estados: ascendente -> descendente -> desligado (ordem original).
 */
export function useTableSort<K extends string>(
  initialKey: K | null = null,
  initialDirection: SortDirection = null,
) {
  const [sortState, setSortState] = useState<SortState<K>>({
    key: initialKey,
    direction: initialDirection,
  });

  const toggleSort = useCallback((key: K) => {
    setSortState((prev) => {
      if (prev.key !== key) {
        return { key, direction: 'asc' };
      }
      if (prev.direction === 'asc') {
        return { key, direction: 'desc' };
      }
      return { key: null, direction: null };
    });
  }, []);

  const resetSort = useCallback(() => {
    setSortState({ key: null, direction: null });
  }, []);

  const sortItems = useCallback(
    <T,>(items: T[], accessors: Record<K, (item: T) => SortValue>): T[] => {
      if (!sortState.key || !sortState.direction) {
        return items;
      }

      const accessor = accessors[sortState.key];
      const multiplier = sortState.direction === 'asc' ? 1 : -1;

      return [...items].sort((itemA, itemB) => {
        const valA = accessor(itemA);
        const valB = accessor(itemB);
        const emptyA = isEmptySortValue(valA);
        const emptyB = isEmptySortValue(valB);

        // Valores vazios permanecem sempre no final, independente da direção
        if (emptyA && emptyB) return 0;
        if (emptyA) return 1;
        if (emptyB) return -1;

        return compareSortValues(valA, valB) * multiplier;
      });
    },
    [sortState],
  );

  return {
    sortState,
    toggleSort,
    resetSort,
    sortItems,
  };
}
