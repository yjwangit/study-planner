"use client";

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto max-w-md p-6 text-center">
      <h1 className="mt-16 text-xl font-bold">Something went wrong</h1>
      <p className="mt-2 text-sm text-gray-600">
        The page could not be loaded. This is often a temporary connection
        problem.
      </p>
      <button
        onClick={reset}
        className="mt-4 rounded bg-black px-4 py-2 text-white"
      >
        Try again
      </button>
    </main>
  );
}
