"use client";

import { useEffect, useState } from "react";

type TipRow = {
  id: string;
  content: {
    source: "AI" | "RULES";
    kind: string;
    title: string;
    detail: string;
    edited?: boolean;
  };
  status: "PENDING" | "ACCEPTED" | "DISMISSED";
  rating: number | null;
};

const KIND_LABEL: Record<string, string> = {
  PRIORITIZE: "Prioritize",
  SPLIT: "Break down",
  FOCUS: "Focus intervals",
  REVIEW: "Review time",
};

async function api(url: string, method: string, body?: unknown) {
  try {
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, data };
  } catch {
    return { ok: false, data: { error: "Network error, please try again" } };
  }
}

function localToday() {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export default function TimeTipsPanel({ planId }: { planId: string }) {
  const [tips, setTips] = useState<TipRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [generating, setGenerating] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDetail, setEditDetail] = useState("");

  useEffect(() => {
    let cancelled = false;
    const t = setTimeout(async () => {
      const { ok, data } = await api(`/api/plans/${planId}/tips`, "GET");
      if (cancelled) return;
      if (!ok) setLoadError(data.error ?? "Failed to load tips");
      else {
        setLoadError("");
        setTips(data);
      }
      setLoading(false);
    }, 0);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [planId, reloadKey]);

  const reload = () => setReloadKey((k) => k + 1);

  async function generate() {
    setGenerating(true);
    setError("");
    setMessage("");
    const { ok, data } = await api(`/api/plans/${planId}/tips`, "POST", {
      today: localToday(),
    });
    setGenerating(false);
    if (!ok) return setError(data.error ?? "Could not generate tips");
    setMessage(data.note ?? "");
    reload();
  }

  async function patch(id: string, body: unknown) {
    setError("");
    const { ok, data } = await api(`/api/tips/${id}`, "PATCH", body);
    if (!ok) {
      setError(data.error ?? "Could not update the tip");
      return false;
    }
    reload();
    return true;
  }

  async function remove(id: string) {
    if (!confirm("Delete this tip?")) return;
    const { ok, data } = await api(`/api/tips/${id}`, "DELETE");
    if (!ok) return setError(data.error ?? "Could not delete the tip");
    reload();
  }

  function startEdit(t: TipRow) {
    setEditingId(t.id);
    setEditTitle(t.content.title);
    setEditDetail(t.content.detail);
  }

  async function saveEdit(id: string) {
    if (await patch(id, { title: editTitle, detail: editDetail }))
      setEditingId(null);
  }

  const pending = tips.filter((t) => t.status === "PENDING");
  const accepted = tips.filter((t) => t.status === "ACCEPTED");
  const dismissed = tips.filter((t) => t.status === "DISMISSED");

  function renderTip(t: TipRow) {
    return (
      <li key={t.id} className="rounded border p-3 text-sm">
        {editingId === t.id ? (
          <div className="space-y-2">
            <input
              className="w-full rounded border p-2"
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
            />
            <textarea
              className="w-full rounded border p-2"
              rows={3}
              value={editDetail}
              onChange={(e) => setEditDetail(e.target.value)}
            />
            <div className="flex gap-2">
              <button
                onClick={() => saveEdit(t.id)}
                className="rounded bg-black px-3 py-1 text-white"
              >
                Save
              </button>
              <button
                onClick={() => setEditingId(null)}
                className="rounded border px-3 py-1"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded bg-blue-50 px-1.5 text-xs text-blue-800">
                {KIND_LABEL[t.content.kind] ?? t.content.kind}
              </span>
              <span className="rounded bg-gray-100 px-1.5 text-xs text-gray-700">
                {t.content.source === "AI"
                  ? "AI suggestion"
                  : "Rule-based suggestion"}
              </span>
              {t.content.edited && (
                <span className="rounded bg-yellow-100 px-1.5 text-xs text-yellow-800">
                  Edited by you
                </span>
              )}
            </div>
            <p className="mt-1 font-medium">{t.content.title}</p>
            <p className="text-gray-700">{t.content.detail}</p>

            <div className="mt-2 flex flex-wrap items-center gap-2">
              {t.status === "PENDING" && (
                <>
                  <button
                    onClick={() => patch(t.id, { status: "ACCEPTED" })}
                    className="rounded bg-black px-3 py-1 text-white"
                  >
                    Accept
                  </button>
                  <button
                    onClick={() => patch(t.id, { status: "DISMISSED" })}
                    className="rounded border px-3 py-1"
                  >
                    Dismiss
                  </button>
                </>
              )}
              {t.status === "ACCEPTED" && (
                <button
                  onClick={() => patch(t.id, { status: "PENDING" })}
                  className="rounded border px-3 py-1"
                >
                  Undo accept
                </button>
              )}
              {t.status === "DISMISSED" && (
                <button
                  onClick={() => patch(t.id, { status: "PENDING" })}
                  className="rounded border px-3 py-1"
                >
                  Restore
                </button>
              )}
              <button onClick={() => startEdit(t)} className="underline">
                Edit
              </button>
              <button
                onClick={() => remove(t.id)}
                className="text-red-700 underline"
              >
                Delete
              </button>
            </div>

            <div className="mt-2 flex items-center gap-1">
              <span className="mr-1">Rate:</span>
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  onClick={() => patch(t.id, { rating: n })}
                  aria-label={`Rate ${n} out of 5`}
                  className={`h-7 w-7 rounded border ${
                    t.rating !== null && n <= t.rating ? "bg-yellow-200" : ""
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </>
        )}
      </li>
    );
  }

  return (
    <section className="mb-6 rounded border p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">Time-management tips</h2>
        <button
          onClick={generate}
          disabled={generating}
          className="rounded bg-black px-3 py-2 text-sm text-white disabled:opacity-50"
        >
          {generating ? "Generating..." : "Get tips"}
        </button>
      </div>
      <p className="mt-1 text-xs text-gray-500">
        Tips are suggestions. Accept the ones you will use, edit them to fit
        you, or dismiss them. New tips replace only the tips you have not
        decided on.
      </p>

      {message && <p className="mt-2 text-sm text-gray-700">{message}</p>}
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
      {loading && <p className="mt-3 text-sm text-gray-600">Loading tips...</p>}
      {loadError && (
        <div className="mt-3 rounded border border-red-300 bg-red-50 p-3 text-sm text-red-700">
          {loadError}{" "}
          <button onClick={reload} className="underline">
            Retry
          </button>
        </div>
      )}
      {!loading && !loadError && tips.length === 0 && (
        <p className="mt-3 rounded border border-dashed p-4 text-center text-sm text-gray-600">
          No tips yet. Add tasks, then click Get tips.
        </p>
      )}

      {pending.length > 0 && (
        <div className="mt-3">
          <h3 className="mb-1 text-sm font-medium">To review</h3>
          <ul className="space-y-2">{pending.map(renderTip)}</ul>
        </div>
      )}
      {accepted.length > 0 && (
        <div className="mt-4">
          <h3 className="mb-1 text-sm font-medium">My time-management plan</h3>
          <ul className="space-y-2">{accepted.map(renderTip)}</ul>
        </div>
      )}
      {dismissed.length > 0 && (
        <details className="mt-4">
          <summary className="cursor-pointer text-sm text-gray-600">
            Dismissed tips ({dismissed.length})
          </summary>
          <ul className="mt-2 space-y-2">{dismissed.map(renderTip)}</ul>
        </details>
      )}
    </section>
  );
}
