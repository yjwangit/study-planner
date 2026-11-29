"use client";

import { useEffect, useState } from "react";

type Block = {
  id: string;
  date: string;
  hours: number;
  status: "NOT_STARTED" | "IN_PROGRESS" | "COMPLETE";
  isEditedByUser: boolean;
  taskId: string | null;
  task: { title: string } | null;
};
type TaskOpt = { id: string; title: string; status: string };

const STATUS_LABEL: Record<string, string> = {
  NOT_STARTED: "Not started",
  IN_PROGRESS: "In progress",
  COMPLETE: "Complete",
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

export default function SchedulePanel({
  planId,
  hoursPerDay,
  refreshKey,
  onChanged,
}: {
  planId: string;
  hoursPerDay: number;
  refreshKey: number;
  onChanged: () => void;
}) {
  const [blocks, setBlocks] = useState<Block[]>([]);
  const [tasks, setTasks] = useState<TaskOpt[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [form, setForm] = useState({ date: "", hours: "1", taskId: "" });
  const [adding, setAdding] = useState(false);

  async function load() {
    setLoadError("");
    const { ok, data } = await api(`/api/plans/${planId}/blocks`, "GET");
    if (!ok) setLoadError(data.error ?? "Failed to load the schedule");
    else {
      setBlocks(data.blocks);
      setTasks(data.tasks);
    }
    setLoading(false);
  }

  useEffect(() => {
    const t = setTimeout(() => {
      load();
    }, 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshKey]);

  async function update(id: string, body: unknown) {
    setActionError("");
    const { ok, data } = await api(`/api/blocks/${id}`, "PATCH", body);
    if (!ok)
      return setActionError(data.error ?? "Could not update the session");
    onChanged();
  }

  async function remove(id: string) {
    if (!confirm("Delete this study session?")) return;
    setActionError("");
    const { ok, data } = await api(`/api/blocks/${id}`, "DELETE");
    if (!ok)
      return setActionError(data.error ?? "Could not delete the session");
    onChanged();
  }

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setActionError("");
    setAdding(true);
    const { ok, data } = await api(`/api/plans/${planId}/blocks`, "POST", {
      date: form.date,
      hours: Number(form.hours),
      taskId: form.taskId || null,
    });
    setAdding(false);
    if (!ok) return setActionError(data.error ?? "Could not add the session");
    setForm({ date: "", hours: "1", taskId: "" });
    onChanged();
  }

  const today = localToday();
  const perDay = new Map<string, number>();
  for (const b of blocks) {
    const d = b.date.slice(0, 10);
    perDay.set(d, (perDay.get(d) ?? 0) + b.hours);
  }

  return (
    <section className="mb-6 rounded border p-4">
      <h2 className="font-semibold">Study schedule</h2>
      <p className="mt-1 text-xs text-gray-500">
        Change a date, hours, task or status and it saves automatically.
        Sessions you edit are kept when you accept a new suggestion.
      </p>

      {loading && (
        <p className="mt-3 text-sm text-gray-600">Loading schedule...</p>
      )}
      {loadError && (
        <div className="mt-3 rounded border border-red-300 bg-red-50 p-3 text-sm text-red-700">
          {loadError}{" "}
          <button onClick={load} className="underline">
            Retry
          </button>
        </div>
      )}
      {actionError && (
        <p className="mt-2 text-sm text-red-600">{actionError}</p>
      )}

      {!loading && !loadError && blocks.length === 0 && (
        <p className="mt-3 rounded border border-dashed p-4 text-center text-sm text-gray-600">
          No study sessions yet. Accept a suggestion above or add a session
          below.
        </p>
      )}

      <ul className="mt-3 space-y-2">
        {blocks.map((b) => {
          const dateStr = b.date.slice(0, 10);
          const overdue = dateStr < today && b.status !== "COMPLETE";
          const overloaded = (perDay.get(dateStr) ?? 0) > hoursPerDay + 0.01;
          return (
            <li key={b.id} className="rounded border p-2 text-sm">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <span className="font-medium">
                  {b.task?.title ?? "(no task)"}
                </span>
                {overdue && (
                  <span className="rounded bg-red-100 px-1.5 text-xs text-red-700">
                    Overdue
                  </span>
                )}
                {b.isEditedByUser && (
                  <span className="rounded bg-blue-50 px-1.5 text-xs text-blue-800">
                    Edited by you
                  </span>
                )}
                {overloaded && (
                  <span className="rounded bg-yellow-100 px-1.5 text-xs text-yellow-800">
                    More than {hoursPerDay} h that day
                  </span>
                )}
              </div>
              <div className="grid gap-2 sm:grid-cols-5">
                <input
                  key={`${b.id}-d-${dateStr}`}
                  type="date"
                  className="rounded border p-1"
                  defaultValue={dateStr}
                  onChange={(e) => {
                    if (e.target.value && e.target.value !== dateStr)
                      update(b.id, { date: e.target.value });
                  }}
                />
                <input
                  key={`${b.id}-h-${b.hours}`}
                  type="number"
                  step="0.25"
                  min="0.25"
                  max="16"
                  className="rounded border p-1"
                  defaultValue={b.hours}
                  onBlur={(e) => {
                    const n = Number(e.target.value);
                    if (n !== b.hours) update(b.id, { hours: n });
                  }}
                />
                <select
                  className="rounded border p-1"
                  value={b.taskId ?? ""}
                  onChange={(e) =>
                    update(b.id, { taskId: e.target.value || null })
                  }
                >
                  <option value="">(no task)</option>
                  {tasks.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title}
                    </option>
                  ))}
                </select>
                <select
                  className="rounded border p-1"
                  value={b.status}
                  onChange={(e) => update(b.id, { status: e.target.value })}
                >
                  {Object.entries(STATUS_LABEL).map(([v, label]) => (
                    <option key={v} value={v}>
                      {label}
                    </option>
                  ))}
                </select>
                <button
                  onClick={() => remove(b.id)}
                  className="rounded border border-red-300 p-1 text-red-700"
                >
                  Delete
                </button>
              </div>
            </li>
          );
        })}
      </ul>

      <form
        onSubmit={add}
        className="mt-4 grid gap-2 border-t pt-3 sm:grid-cols-4"
      >
        <p className="text-sm font-medium sm:col-span-4">Add a session</p>
        <input
          type="date"
          className="rounded border p-2 text-sm"
          value={form.date}
          onChange={(e) => setForm({ ...form, date: e.target.value })}
          required
        />
        <input
          type="number"
          step="0.25"
          min="0.25"
          max="16"
          className="rounded border p-2 text-sm"
          value={form.hours}
          onChange={(e) => setForm({ ...form, hours: e.target.value })}
          required
        />
        <select
          className="rounded border p-2 text-sm"
          value={form.taskId}
          onChange={(e) => setForm({ ...form, taskId: e.target.value })}
        >
          <option value="">(no task)</option>
          {tasks.map((t) => (
            <option key={t.id} value={t.id}>
              {t.title}
            </option>
          ))}
        </select>
        <button
          disabled={adding}
          className="rounded border px-3 py-2 text-sm disabled:opacity-50"
        >
          {adding ? "Adding..." : "Add session"}
        </button>
      </form>
    </section>
  );
}
