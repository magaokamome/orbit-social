"use client";

import { useEffect, useState, type Dispatch, type SetStateAction } from "react";

export const uid = () => Math.random().toString(36).slice(2, 8) + Date.now().toString(36);

function read<T>(key: string, fallback: () => T): T {
  try {
    const raw = localStorage.getItem(key);
    if (raw) return JSON.parse(raw) as T;
  } catch {}
  return fallback();
}

export function usePersisted<T>(key: string, init: () => T): [T, Dispatch<SetStateAction<T>>] {
  const [value, setValue] = useState<T>(() => read(key, init));
  useEffect(() => {
    const t = setTimeout(() => {
      try {
        localStorage.setItem(key, JSON.stringify(value));
      } catch {}
    }, 300);
    return () => clearTimeout(t);
  }, [key, value]);
  return [value, setValue];
}
