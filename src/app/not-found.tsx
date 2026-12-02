import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-md p-6 text-center">
      <h1 className="mt-16 text-xl font-bold">Page not found</h1>
      <p className="mt-2 text-sm text-gray-600">
        This page does not exist, or it belongs to another account.
      </p>
      <Link
        href="/plans"
        className="mt-4 inline-block rounded bg-black px-4 py-2 text-white"
      >
        Back to my plans
      </Link>
    </main>
  );
}
