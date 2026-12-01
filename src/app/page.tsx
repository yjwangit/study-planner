import Link from "next/link";

export default function Home() {
  return (
    <main className="mx-auto max-w-xl p-6 text-center">
      <h1 className="mt-16 text-3xl font-bold">AI Study Planner</h1>
      <p className="mt-3 text-gray-600">
        Organize subjects, outcomes, tasks and deadlines, get AI-suggested study
        schedules and practice questions, and track your progress.
      </p>
      <div className="mt-8 flex justify-center gap-3">
        <Link
          href="/register"
          className="rounded bg-black px-4 py-2 text-white"
        >
          Create account
        </Link>
        <Link href="/login" className="rounded border px-4 py-2">
          Log in
        </Link>
      </div>
    </main>
  );
}
