import Link from "next/link";
import { redirect } from "next/navigation";

import { getCurrentUser } from "@/lib/auth/guard";

import { signOutAction } from "../sign-in/actions";

export const dynamic = "force-dynamic";

const ROLE_LABELS = {
  admin: "Admin",
  records_officer: "Records officer",
  policy_officer: "Policy officer",
  evaluator: "Evaluator",
} as const;

export default async function MePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in");

  return (
    <main className="mx-auto max-w-xl px-6 py-16">
      <p className="text-sm font-medium uppercase tracking-wide text-teal-700">Policy Evidence Finder</p>
      <h1 className="mt-2 text-2xl font-semibold">Signed in as {user.name}</h1>
      <dl className="mt-6 grid grid-cols-[10rem_1fr] gap-y-2 text-sm">
        <dt className="text-slate-500">Email</dt>
        <dd>{user.email}</dd>
        <dt className="text-slate-500">Role</dt>
        <dd>{ROLE_LABELS[user.role]}</dd>
        <dt className="text-slate-500">Clearance</dt>
        <dd>{user.clearance}</dd>
      </dl>
      <p className="mt-6 text-sm text-slate-600">
        You can see records classified at or below <strong>{user.clearance}</strong>. Anything above it does not
        appear anywhere in the app.
      </p>
      <div className="mt-8 flex items-center gap-3">
        <Link href="/" className="rounded-md border border-slate-300 px-3 py-2 text-sm hover:bg-slate-100">
          Home
        </Link>
        <form action={signOutAction}>
          <button className="rounded-md border border-slate-300 px-3 py-2 text-sm hover:bg-slate-100">Sign out</button>
        </form>
      </div>
    </main>
  );
}
