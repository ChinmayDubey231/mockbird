"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { TimerIcon } from "./icons";
import { useNow } from "./useNow";

const DAY = 24 * 3600e3;

/** "17 h 42 m", "38 m", "under a minute". */
function left(ms: number): string {
  const m = Math.floor(ms / 60e3);
  if (m < 1) return "under a minute";
  const h = Math.floor(m / 60);
  return h ? `${h} h ${m % 60} m` : `${m} m`;
}

/**
 * The prompt on a demo workspace: how long it has left, and one button that
 * keeps it. Keeping clears the expiry; the URLs and endpoints stay as they are.
 */
export function KeepDemo({ workspaceId, endsAt, endpoints }: { workspaceId: string; endsAt: string; endpoints: number }) {
  const router = useRouter();
  const end = new Date(endsAt).getTime();
  const now = useNow(end - DAY, 30e3);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [kept, setKept] = useState(false);

  const remaining = Math.max(0, end - now);
  // The bar shows how much of the 24 hours has gone.
  const gone = Math.min(1, Math.max(0, 1 - remaining / DAY));

  const keep = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ keep: true }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Could not keep the workspace");
      setKept(true);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not keep the workspace");
    } finally {
      setBusy(false);
    }
  };

  if (kept) {
    return (
      <div className="ws-keep" data-kept role="status">
        <TimerIcon size={22} />
        <div className="ws-keep-text">
          <strong>Kept.</strong> This workspace stays until you delete it.
        </div>
      </div>
    );
  }

  return (
    <section className="ws-keep" aria-label="Demo workspace">
      <TimerIcon size={22} />
      <div className="ws-keep-text">
        <strong>This demo workspace is removed in {left(remaining)}.</strong>
        <span>
          {endpoints > 0
            ? `Keep it to save your ${endpoints} ${endpoints === 1 ? "endpoint" : "endpoints"} and their URLs, so the app you're building keeps working tomorrow.`
            : "Keep it and its base URL keeps working tomorrow, along with anything you add to it."}
        </span>
        <span className="ws-keep-bar" aria-hidden="true">
          <span style={{ transform: `scaleX(${gone})` }} />
        </span>
        {error && (
          <span className="ws-alert" role="alert">
            {error}
          </span>
        )}
      </div>
      <div className="ws-keep-actions">
        <button type="button" className="ds-btn ds-btn-ink" onClick={keep} disabled={busy}>
          {busy ? "Keeping…" : "Keep this workspace"}
        </button>
        <a className="ds-btn ds-btn-ghost" href={`/api/workspaces/${workspaceId}/export`} download>
          Export instead
        </a>
      </div>
    </section>
  );
}
