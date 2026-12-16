"use client";

import { AlertCircle, CheckCircle2 } from "lucide-react";
import { useApp } from "./app-context";
import { AuthDialog } from "./AuthDialog";
import { ComposeDialog } from "./ComposeDialog";
import { cn } from "@/lib/utils";

export function GlobalOverlays() {
  const { toastItem, authMode, compose } = useApp();
  return (
    <>
      {authMode ? <AuthDialog /> : null}
      {compose ? <ComposeDialog key={`${compose.replyTo ?? "new"}-${compose.tool ?? ""}`} /> : null}
      <div aria-live="polite" role="status" className="pointer-events-none fixed inset-x-0 bottom-20 z-[60] flex justify-center px-4 lg:bottom-8">
        {toastItem ? (
          <div
            key={toastItem.id}
            className={cn(
              "animate-toast-in pointer-events-auto fixed left-1/2 flex max-w-[min(92vw,28rem)] items-center gap-2.5 rounded-full px-5 py-3 text-sm font-semibold shadow-pop",
              toastItem.tone === "error" ? "bg-destructive text-destructive-foreground" : "bg-secondary text-secondary-foreground",
            )}
          >
            {toastItem.tone === "error" ? <AlertCircle className="h-4 w-4 shrink-0" aria-hidden /> : null}
            {toastItem.tone === "success" ? <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" aria-hidden /> : null}
            <span>{toastItem.message}</span>
          </div>
        ) : null}
      </div>
    </>
  );
}
