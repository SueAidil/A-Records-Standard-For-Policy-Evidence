import Link from "next/link";

export function Forbidden({ message }: { message: string }) {
  return (
    <main className="mx-auto max-w-xl px-6 py-16">
      <h1 className="text-2xl font-semibold">Not available for your role</h1>
      <p className="mt-4 text-slate-700">{message}</p>
      <Link href="/" className="mt-6 inline-block text-teal-700 underline">
        Back to home
      </Link>
    </main>
  );
}
