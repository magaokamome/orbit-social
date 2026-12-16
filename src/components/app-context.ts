"use client";

import { createContext, useContext } from "react";
import type { AppContextValue } from "./AppProvider";

export const AppContext = createContext<AppContextValue | null>(null);

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp は AppProvider の内側で使用してください");
  return ctx;
}
