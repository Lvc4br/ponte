import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode, type SetStateAction } from "react";
import { emptyFilters, filterRecords, type EngineeringTable, type NumericFilter } from "@/lib/cio-model";

export type Preferences = { theme: "light" | "dark" | "system"; density: "comfortable" | "compact"; sidebar: "expanded" | "compact" | "hidden"; contrast: boolean };
export const defaultPreferences: Preferences = { theme: "light", density: "comfortable", sidebar: "expanded", contrast: false };

declare global {
  interface Window {
    cioBridge?: {
      loadWorkspace: (callback: (value: string) => void) => void;
      saveWorkspace: (payload: string, callback: (value: string) => void) => void;
      loadPreferences: (callback: (value: string) => void) => void;
      savePreferences: (payload: string, callback: (value: string) => void) => void;
    };
  }
}
function bridgeCall<T>(method: "loadWorkspace" | "loadPreferences", fallback: T): Promise<T> {
  return new Promise(resolve => {
    const bridge = window.cioBridge;
    if (!bridge) { resolve(fallback); return; }
    bridge[method]((raw: string) => {
      try { resolve(JSON.parse(raw) as T); } catch { resolve(fallback); }
    });
  });
}
function persistBridge(method: "saveWorkspace" | "savePreferences", value: unknown) {
  const raw = JSON.stringify(value);
  if (window.cioBridge) {
    window.cioBridge[method](raw, () => undefined);
  } else {
    localStorage.setItem(method === "saveWorkspace" ? "cio-workspace-local" : "cio-preferences-local", raw);
  }
}

function useDemoState() {
  const [tables, setTablesState] = useState<EngineeringTable[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [collection, setCollection] = useState("");
  const [query, setQuery] = useState("");
  const [workType, setWorkType] = useState("");
  const [filters, setFilters] = useState<NumericFilter[]>(emptyFilters);
  const [filtersOpen, setFiltersOpen] = useState(true);
  const [preferences, setPreferencesState] = useState<Preferences>(defaultPreferences);
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [catalogQuery, setCatalogQuery] = useState("");
  const [catalogCollection, setCatalogCollection] = useState("");

  const setTables = useCallback((action: SetStateAction<EngineeringTable[]>) => {
    setTablesState(previous => typeof action === "function" ? (action as (value: EngineeringTable[]) => EngineeringTable[])(previous) : action);
  }, []);
  const setPreferences = useCallback((action: SetStateAction<Preferences>) => {
    setPreferencesState(previous => typeof action === "function" ? (action as (value: Preferences) => Preferences)(previous) : action);
  }, []);
  const persistTables = useCallback((next: EngineeringTable[]) => new Promise<{ ok: boolean; error?: string; tables?: EngineeringTable[] }>(resolve => {
    if (!window.cioBridge) {
      localStorage.setItem("cio-workspace-local", JSON.stringify(next));
      resolve({ ok: true, tables: next });
      return;
    }
    window.cioBridge.saveWorkspace(JSON.stringify(next), raw => {
      try {
        const result = JSON.parse(raw) as {
          ok: boolean; error?: string; id_map?: Record<string, string>;
          record_ids?: Record<string, string[]>;
        };
        if (!result.ok) { resolve({ ok: false, error: result.error || "Falha ao gravar no SQLite." }); return; }
        const normalized = next.map(table => ({
          ...table,
          id: result.id_map?.[table.id] ?? table.id,
          rows: table.rows.map((row, index) => {
            const recordId = result.record_ids?.[table.id]?.[index];
            return recordId ? { ...row, __record_id: recordId } : row;
          }),
        }));
        resolve({ ok: true, tables: normalized });
      } catch {
        resolve({ ok: false, error: "Resposta inválida da base local." });
      }
    });
  }), []);
  const reloadWorkspace = useCallback(async () => {
    const localTables = (() => { try { return JSON.parse(localStorage.getItem("cio-workspace-local") || "[]"); } catch { return []; } })();
    const workspace = await bridgeCall<{ ok?: boolean; tables?: EngineeringTable[]; error?: string }>("loadWorkspace", { ok: true, tables: localTables });
    if (window.cioBridge && !workspace.ok) { const error = workspace.error || "Não foi possível atualizar a base local."; setLoadError(error); return { ok: false, error }; }
    const loaded = Array.isArray(workspace.tables) ? workspace.tables : [];
    setTablesState(loaded);
    setLoadError(null);
    setReady(true);
    if (!loaded.some(table => table.id === selectedId)) {
      const first = loaded[0];
      setSelectedId(first?.id ?? "");
      setCollection(first?.collection ?? "");
    }
    return { ok: true };
  }, [selectedId]);

  useEffect(() => {
    let cancelled = false;
    const initialize = async () => {
      const localTables = (() => { try { return JSON.parse(localStorage.getItem("cio-workspace-local") || "[]"); } catch { return []; } })();
      const workspace = await bridgeCall<{ ok?: boolean; tables?: EngineeringTable[]; error?: string }>("loadWorkspace", { ok: true, tables: localTables });
      const localPreferences = (() => { try { return JSON.parse(localStorage.getItem("cio-preferences-local") || "null"); } catch { return null; } })();
      const savedPreferences = await bridgeCall<Preferences | null>("loadPreferences", localPreferences);
      if (cancelled) return;
      if (window.cioBridge && !workspace.ok) {
        const message = workspace.error || "Não foi possível abrir o banco SQLite local.";
        console.error("CIO SQLite load failed:", message);
        setLoadError(message);
        return;
      }
      const loadedTables = workspace.ok && Array.isArray(workspace.tables) ? workspace.tables : [];
      setTablesState(loadedTables);
      const first = loadedTables[0];
      setSelectedId(first?.id ?? "");
      setCollection(first?.collection ?? "");
      if (savedPreferences) setPreferencesState({ ...defaultPreferences, ...savedPreferences });
      setLoadError(null);
      setReady(true);
    };
    initialize();
    if (!window.cioBridge) window.addEventListener("cio-bridge-ready", initialize, { once: true });
    return () => { cancelled = true; window.removeEventListener("cio-bridge-ready", initialize); };
  }, []);

  useEffect(() => {
    if (ready) persistBridge("saveWorkspace", tables);
  }, [tables, ready]);
  useEffect(() => {
    if (ready) persistBridge("savePreferences", preferences);
  }, [preferences, ready]);

  const selectedTable = tables.find(t => t.id === selectedId && t.collection === collection);
  const filteredRows = useMemo(() => filterRecords(selectedTable?.rows ?? [], query, workType, filters), [selectedTable, query, workType, filters]);
  const clearAnalysis = () => { setQuery(""); setWorkType(""); setFilters(emptyFilters()); };
  const selectTable = (table: EngineeringTable) => { setSelectedId(table.id); setCollection(table.collection); clearAnalysis(); };
  const selectCollection = (value: string) => { setCollection(value); setSelectedId(tables.find(t => t.collection === value)?.id ?? ""); clearAnalysis(); };
  const removeTables = async (ids: string[]) => {
    const next = tables.filter(t => !ids.includes(t.id));
    const saved = await persistTables(next);
    if (!saved.ok) return false;
    const persistedTables = saved.tables ?? next;
    setTablesState(persistedTables);
    if (ids.includes(selectedId)) { const first = persistedTables.find(t => t.collection === collection) ?? persistedTables[0]; setSelectedId(first?.id ?? ""); setCollection(first?.collection ?? ""); clearAnalysis(); }
    return true;
  };
  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const update = () => document.documentElement.classList.toggle("dark", preferences.theme === "dark" || (preferences.theme === "system" && media.matches));
    update(); media.addEventListener("change", update);
    document.documentElement.classList.toggle("high-contrast", preferences.contrast);
    return () => media.removeEventListener("change", update);
  }, [preferences]);
  return { tables, setTables, persistTables, reloadWorkspace, selectedTable, selectedId, collection, selectCollection, selectTable, removeTables, query, setQuery, workType, setWorkType, filters, setFilters, filtersOpen, setFiltersOpen, filteredRows, clearAnalysis, preferences, setPreferences, ready, loadError, catalogQuery, setCatalogQuery, catalogCollection, setCatalogCollection };
}
const DemoContext = createContext<ReturnType<typeof useDemoState> | null>(null);
export function DemoProvider({ children }: { children: ReactNode }) { const state = useDemoState(); return <DemoContext.Provider value={state}>{children}</DemoContext.Provider>; }
export function useDemo() { const context = useContext(DemoContext); if (!context) throw new Error("CIO context missing"); return context; }
