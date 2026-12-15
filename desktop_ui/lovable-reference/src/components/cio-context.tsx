import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { createInitialTables, emptyFilters, filterRecords, type EngineeringTable, type NumericFilter } from '@/lib/cio-model';
export type Preferences = { theme: 'light' | 'dark' | 'system'; density: 'comfortable' | 'compact'; sidebar: 'expanded' | 'compact' | 'hidden'; contrast: boolean };
export const defaultPreferences: Preferences = { theme: 'light', density: 'comfortable', sidebar: 'expanded', contrast: false };
function useDemoState() {
  const [tables, setTables] = useState(createInitialTables);
  const [selectedId, setSelectedId] = useState('table-1');
  const [collection, setCollection] = useState('Estruturas de concreto');
  const [query, setQuery] = useState('');
  const [workType, setWorkType] = useState('');
  const [filters, setFilters] = useState<NumericFilter[]>(emptyFilters);
  const [filtersOpen, setFiltersOpen] = useState(true);
  const [preferences, setPreferences] = useState<Preferences>(defaultPreferences);
  const [ready, setReady] = useState(false);
  const [catalogQuery, setCatalogQuery] = useState('');
  const [catalogCollection, setCatalogCollection] = useState('');
  const selectedTable = tables.find(t => t.id === selectedId && t.collection === collection);
  const filteredRows = useMemo(() => filterRecords(selectedTable?.rows ?? [], query, workType, filters), [selectedTable, query, workType, filters]);
  const clearAnalysis = () => { setQuery(''); setWorkType(''); setFilters(emptyFilters()); };
  const selectTable = (table: EngineeringTable) => { setSelectedId(table.id); setCollection(table.collection); clearAnalysis(); };
  const selectCollection = (value: string) => { setCollection(value); setSelectedId(tables.find(t => t.collection === value)?.id ?? ''); clearAnalysis(); };
  const removeTables = (ids: string[]) => {
    const next = tables.filter(t => !ids.includes(t.id)); setTables(next);
    if (ids.includes(selectedId)) { setSelectedId(next.find(t => t.collection === collection)?.id ?? ''); clearAnalysis(); }
  };
  useEffect(() => { setReady(true); }, []);
  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const update = () => document.documentElement.classList.toggle('dark', preferences.theme === 'dark' || (preferences.theme === 'system' && media.matches));
    update(); media.addEventListener('change', update);
    document.documentElement.classList.toggle('high-contrast', preferences.contrast);
    return () => media.removeEventListener('change', update);
  }, [preferences]);
  return { tables, setTables, selectedTable, selectedId, collection, selectCollection, selectTable, removeTables, query, setQuery, workType, setWorkType, filters, setFilters, filtersOpen, setFiltersOpen, filteredRows, clearAnalysis, preferences, setPreferences, ready, catalogQuery, setCatalogQuery, catalogCollection, setCatalogCollection };
}
const DemoContext = createContext<ReturnType<typeof useDemoState> | null>(null);
export function DemoProvider({ children }: { children: ReactNode }) { const state = useDemoState(); return <DemoContext.Provider value={state}>{children}</DemoContext.Provider>; }
export function useDemo() { const context = useContext(DemoContext); if (!context) throw new Error('CIO context missing'); return context; }