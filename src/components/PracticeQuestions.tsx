"use client";

import { useEffect, useState } from "react";

type Q = {
  id: string;
  question: string;
  answer: string;
  rating: number | null;
  correction: string | null;
};
type Subj = {
  id: string;
  name: string;
  outcomes: { id: string; description: string }[];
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

export default function PracticeQuestions({ subjects }: { subjects: Subj[] }) {
  const options = subjects.flatMap((s) =>
    s.outcomes.map((o) => ({ id: o.id, label: `${s.name}: ${o.description}` })),
  );
  const [selected, setSelected] = useState("");
  const outcomeId = options.some((o) => o.id === selected)
    ? selected
    : (options[0]?.id ?? "");

  const [questions, setQuestions] = useState<Q[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [generating, setGenerating] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [showAnswer, setShowAnswer] = useState<Record<string, boolean>>({});
  const [corrections, setCorrections] = useState<Record<string, string>>({});
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editQ, setEditQ] = useState("");
  const [editA, setEditA] = useState("");
  const [manual, setManual] = useState({ question: "", answer: "" });

  useEffect(() => {
    if (!outcomeId) return;
    let cancelled = false;
    const t = setTimeout(async () => {
      setLoading(true);
      setLoadError("");
      const { ok, data } = await api(
        `/api/outcomes/${outcomeId}/questions`,
        "GET",
      );
      if (cancelled) return;
      if (!ok) setLoadError(data.error ?? "Failed to load questions");
      else {
        setQuestions(data);
        setCorrections(
          Object.fromEntries(
            (data as Q[]).map((q) => [q.id, q.correction ?? ""]),
          ),
        );
      }
      setLoading(false);
    }, 0);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [outcomeId, reloadKey]);

  const reload = () => setReloadKey((k) => k + 1);

  async function generate() {
    setGenerating(true);
    setError("");
    setMessage("");
    const { ok, data } = await api(
      `/api/outcomes/${outcomeId}/questions`,
      "POST",
      { count: 5 },
    );
    setGenerating(false);
    if (!ok) return setError(data.error ?? "Could not generate questions");
    setMessage(data.note ?? "");
    reload();
  }

  async function addManual(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setMessage("");
    const { ok, data } = await api(
      `/api/outcomes/${outcomeId}/questions`,
      "POST",
      manual,
    );
    if (!ok) return setError(data.error ?? "Could not add the question");
    setManual({ question: "", answer: "" });
    reload();
  }

  async function patch(id: string, body: unknown) {
    setError("");
    const { ok, data } = await api(`/api/questions/${id}`, "PATCH", body);
    if (!ok) {
      setError(data.error ?? "Could not update the question");
      return false;
    }
    reload();
    return true;
  }

  async function remove(id: string) {
    if (!confirm("Delete this question?")) return;
    const { ok, data } = await api(`/api/questions/${id}`, "DELETE");
    if (!ok) return setError(data.error ?? "Could not delete the question");
    reload();
  }

  function startEdit(q: Q) {
    setEditingId(q.id);
    setEditQ(q.question);
    setEditA(q.answer);
  }

  async function saveEdit(id: string) {
    const done = await patch(id, { question: editQ, answer: editA });
    if (done) setEditingId(null);
  }

  return (
    <section className="mb-6 rounded border p-4">
      <h2 className="font-semibold">Practice questions</h2>
      <p className="mt-1 text-xs text-gray-500">
        Generated questions can be wrong. Edit them, rate them and write a
        correction before you rely on them.
      </p>

      {options.length === 0 ? (
        <p className="mt-3 rounded border border-dashed p-4 text-center text-sm text-gray-600">
          Add a learning outcome to a subject to practice it.
        </p>
      ) : (
        <>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <select
              className="min-w-0 flex-1 rounded border p-2 text-sm"
              value={outcomeId}
              onChange={(e) => {
                setSelected(e.target.value);
                setMessage("");
                setError("");
              }}
            >
              {options.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>
            <button
              onClick={generate}
              disabled={generating}
              className="rounded bg-black px-3 py-2 text-sm text-white disabled:opacity-50"
            >
              {generating ? "Generating..." : "Generate questions"}
            </button>
          </div>

          {message && <p className="mt-2 text-sm text-gray-700">{message}</p>}
          {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
          {loading && (
            <p className="mt-3 text-sm text-gray-600">Loading questions...</p>
          )}
          {loadError && (
            <div className="mt-3 rounded border border-red-300 bg-red-50 p-3 text-sm text-red-700">
              {loadError}{" "}
              <button onClick={reload} className="underline">
                Retry
              </button>
            </div>
          )}
          {!loading && !loadError && questions.length === 0 && (
            <p className="mt-3 rounded border border-dashed p-4 text-center text-sm text-gray-600">
              No questions for this outcome yet. Generate some or add your own.
            </p>
          )}

          <ul className="mt-3 space-y-3">
            {questions.map((q) => (
              <li key={q.id} className="rounded border p-3 text-sm">
                {editingId === q.id ? (
                  <div className="space-y-2">
                    <textarea
                      className="w-full rounded border p-2"
                      rows={2}
                      value={editQ}
                      onChange={(e) => setEditQ(e.target.value)}
                    />
                    <textarea
                      className="w-full rounded border p-2"
                      rows={3}
                      value={editA}
                      onChange={(e) => setEditA(e.target.value)}
                    />
                    <div className="flex gap-2">
                      <button
                        onClick={() => saveEdit(q.id)}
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
                    <p className="font-medium">{q.question}</p>
                    <button
                      onClick={() =>
                        setShowAnswer((s) => ({ ...s, [q.id]: !s[q.id] }))
                      }
                      className="mt-1 underline"
                    >
                      {showAnswer[q.id] ? "Hide answer" : "Show answer"}
                    </button>
                    {showAnswer[q.id] && (
                      <p className="mt-1 rounded bg-gray-50 p-2 text-gray-700">
                        {q.answer}
                      </p>
                    )}
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <span className="rounded bg-blue-50 px-1.5 text-xs text-blue-800">
                        Generated or added: review before relying on it
                      </span>
                      <button
                        onClick={() => startEdit(q)}
                        className="underline"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => remove(q.id)}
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
                          onClick={() => patch(q.id, { rating: n })}
                          aria-label={`Rate ${n} out of 5`}
                          className={`h-7 w-7 rounded border ${
                            q.rating !== null && n <= q.rating
                              ? "bg-yellow-200"
                              : ""
                          }`}
                        >
                          {n}
                        </button>
                      ))}
                    </div>
                    <textarea
                      className="mt-2 w-full rounded border p-2"
                      rows={2}
                      placeholder="Correction (e.g. the answer is wrong because...)"
                      value={corrections[q.id] ?? ""}
                      onChange={(e) =>
                        setCorrections((c) => ({
                          ...c,
                          [q.id]: e.target.value,
                        }))
                      }
                    />
                    <button
                      onClick={() =>
                        patch(q.id, { correction: corrections[q.id] ?? "" })
                      }
                      className="mt-1 rounded border px-3 py-1"
                    >
                      Save correction
                    </button>
                  </>
                )}
              </li>
            ))}
          </ul>

          <form onSubmit={addManual} className="mt-4 space-y-2 border-t pt-3">
            <p className="text-sm font-medium">Add your own question</p>
            <textarea
              className="w-full rounded border p-2 text-sm"
              rows={2}
              placeholder="Question"
              value={manual.question}
              onChange={(e) =>
                setManual({ ...manual, question: e.target.value })
              }
              required
            />
            <textarea
              className="w-full rounded border p-2 text-sm"
              rows={2}
              placeholder="Answer"
              value={manual.answer}
              onChange={(e) => setManual({ ...manual, answer: e.target.value })}
              required
            />
            <button className="rounded border px-3 py-2 text-sm">
              Add question
            </button>
          </form>
        </>
      )}
    </section>
  );
}
