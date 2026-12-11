"use client";
import { useEffect, useRef, useState } from "react";
import { store } from "./data";
import { DEFAULT_SETTINGS } from "./data/defaults";
import type { ID, Settings, TableName, Tables } from "./types";

/** Re-runs `fn` whenever the store changes. Returns undefined while loading. */
export function useQuery<T>(fn: () => Promise<T>, deps: unknown[] = []): T | undefined {
  const [value, setValue] = useState<T>();
  const fnRef = useRef(fn);
  fnRef.current = fn;
  useEffect(() => {
    let alive = true;
    const run = () => fnRef.current().then((v) => alive && setValue(v)).catch((e) => console.error(e));
    run();
    const unsub = store.subscribe(run);
    return () => { alive = false; unsub(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return value;
}

export function useTable<K extends TableName>(table: K): Tables[K][] | undefined {
  return useQuery(() => store.list(table), [table]);
}

const EMPTY: never[] = [];
/** Like useTable but returns a stable empty array while loading. */
export function useRows<K extends TableName>(table: K): Tables[K][] {
  return useTable(table) ?? (EMPTY as Tables[K][]);
}

export function useRow<K extends TableName>(table: K, id: ID | null | undefined) {
  return useQuery(async () => (id ? (await store.get(table, id)) ?? null : null), [table, id]);
}

export function useSettings(): Settings {
  return useQuery(() => store.getSettings(), []) ?? DEFAULT_SETTINGS;
}

const urlCache = new Map<ID, string>();
/** Object URL for a stored file (cached for the session). */
export function useFileUrl(id?: ID) {
  const [url, setUrl] = useState<string | undefined>(id ? urlCache.get(id) : undefined);
  useEffect(() => {
    if (!id) { setUrl(undefined); return; }
    const hit = urlCache.get(id);
    if (hit) { setUrl(hit); return; }
    let alive = true;
    store.getFile(id).then((b) => {
      if (!b || !alive) return;
      const u = URL.createObjectURL(b);
      urlCache.set(id, u);
      setUrl(u);
    });
    return () => { alive = false; };
  }, [id]);
  return url;
}

export function useDebouncedEffect(fn: () => void, deps: unknown[], ms = 600) {
  useEffect(() => {
    const h = setTimeout(fn, ms);
    return () => clearTimeout(h);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

export function useMediaQuery(q: string) {
  const [m, setM] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia(q);
    setM(mq.matches);
    const h = () => setM(mq.matches);
    mq.addEventListener("change", h);
    return () => mq.removeEventListener("change", h);
  }, [q]);
  return m;
}
