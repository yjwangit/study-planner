"use client";

import { useEffect, useState } from "react";

type PTask = {
  id: string;
  title: string;
  outcomeId: string | null;
  status: string;
};
type PSubject = {
  id: string;
  name: string;
  deadline: string | null;
  outcomes: { id: string; description: string }[];
  tasks: PTask[];
};
type PBlock = {
  id: string;
  date: string;
  hours: number;
  status: string;
  task: { title: string } | null;
};

function localToday() {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function addDays(ymd: string, n: number) {
  const d = new Date(`${ymd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function stats(tasks: PTask[]) {
  const total = tasks.length;
  const complete = tasks.filter((t) => t.status === "COMPLETE").length;
  const inProgress = tasks.filter((t) => t.status === "IN_PROGRESS").length;
  return {
    total,
    complete,
    inProgress,
    pct: total === 0 ? 0 : Math.round((complete / total) * 100),
  };
}

function Bar({ label, tasks }: { label: string; tasks: PTask[] }) {
  const s = stats(tasks);
  return (
    <div className="text-sm">
      <div className="flex justify-between gap-2">
        <span>{label}</span>
        <span className="shrink-0 text-gray-600">
          {s.total === 0
            ? "no tasks"
            : `${s.complete}/${s.total} done${s.inProgress ? ` · ${s.inProgress} in progress` : ""} · ${s.pct}%`}
        </span>
      </div>
      <div className="mt-1 h-2 rounded bg-gray-200">
        <div
          className="h-2 rounded bg-green-600"
          style={{ width: `${s.pct}%` }}
        />
      </div>
    </div>
  );
}

export default function ProgressPanel({
  planId,
  subjects,
  refreshKey,
}: {
  planId: string;
  subjects: PSubject[];
  refreshKey: number;
}) {
  const [blocks, setBlocks] = useState<PBlock[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/plans/${planId}/blocks`);
        if (!res.ok) throw new Error();
        const data = await res.json();
        if (!cancelled) {
          setBlocks(data.blocks);
          setError("");
        }
      } catch {
        if (!cancelled) setError("Could not load session progress");
      }
    }, 0);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [planId, refreshKey]);

  const today = localToday();
  const weekEnd = addDays(today, 7);
  const allTasks = subjects.flatMap((s) => s.tasks);

  const openBlocks = blocks.filter((b) => b.status !== "COMPLETE");
  const overdueBlocks = openBlocks.filter((b) => b.date.slice(0, 10) < today);
  const upcomingBlocks = openBlocks.filter((b) => {
    const d = b.date.slice(0, 10);
    return d >= today && d <= weekEnd;
  });
  const completedBlocks = blocks.filter((b) => b.status === "COMPLETE").length;

  const overdueTasks = subjects.flatMap((s) =>
    s.deadline && s.deadline.slice(0, 10) < today
      ? s.tasks
          .filter((t) => t.status !== "COMPLETE")
          .map((t) => ({ ...t, subject: s.name }))
      : [],
  );

  return (
    <section className="mb-6 rounded border p-4">
      <h2 className="font-semibold">Progress</h2>

      {allTasks.length === 0 ? (
        <p className="mt-2 text-sm text-gray-500">
          Add tasks to see your progress by plan, subject and outcome.
        </p>
      ) : (
        <div className="mt-3 space-y-4">
          <Bar label="Whole plan (tasks)" tasks={allTasks} />
          <p className="text-sm text-gray-600">
            Study sessions completed: {completedBlocks}/{blocks.length}
          </p>

          {subjects.map((s) => (
            <div key={s.id} className="rounded border p-2">
              <Bar label={s.name} tasks={s.tasks} />
              {s.outcomes.length > 0 && (
                <div className="mt-2 space-y-2 border-l pl-3">
                  {s.outcomes.map((o) => (
                    <Bar
                      key={o.id}
                      label={`Outcome: ${o.description}`}
                      tasks={s.tasks.filter((t) => t.outcomeId === o.id)}
                    />
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="rounded bg-red-50 p-2 text-sm">
          <p className="font-medium text-red-700">Overdue</p>
          {overdueBlocks.length === 0 && overdueTasks.length === 0 && (
            <p className="text-gray-600">Nothing overdue.</p>
          )}
          <ul className="list-disc pl-4 text-red-700">
            {overdueBlocks.map((b) => (
              <li key={b.id}>
                {b.date.slice(0, 10)} · {b.hours} h ·{" "}
                {b.task?.title ?? "(no task)"}
              </li>
            ))}
            {overdueTasks.map((t) => (
              <li key={t.id}>
                Task past its subject deadline: {t.title} ({t.subject})
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded bg-blue-50 p-2 text-sm">
          <p className="font-medium text-blue-800">Next 7 days</p>
          {upcomingBlocks.length === 0 && (
            <p className="text-gray-600">No sessions scheduled.</p>
          )}
          <ul className="list-disc pl-4 text-blue-800">
            {upcomingBlocks.map((b) => (
              <li key={b.id}>
                {b.date.slice(0, 10)} · {b.hours} h ·{" "}
                {b.task?.title ?? "(no task)"}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
