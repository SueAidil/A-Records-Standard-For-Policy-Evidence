import Link from "next/link";
import { Suspense } from "react";

import type { AppUser } from "@/lib/auth/access";
import { getCurrentUser } from "@/lib/auth/guard";
import { log } from "@/lib/log";

import { signOutAction } from "./sign-in/actions";

const ROLE_LABELS: Record<AppUser["role"], string> = {
  admin: "Admin",
  records_officer: "Records officer",
  policy_officer: "Policy officer",
  evaluator: "Evaluator",
};

/** What each role will be able to do, as tickets land. Shown so testers know what to expect. */
const NEXT_UP: Record<AppUser["role"], string> = {
  admin: "Register and browse records now. Upload, search and the evaluation log are coming in tickets 4–7.",
  records_officer: "Register and browse records now. Uploading document versions comes in ticket 4.",
  policy_officer: "Browse the records you have access to now. Asking questions and verifying evidence come in tickets 5–6.",
  evaluator: "Browse records now. Reviewing logged questions and exporting results come in ticket 7.",
};

async function currentUserOrNull(): Promise<AppUser | null> {
  try {
    return await getCurrentUser();
  } catch (err) {
    log("error", "home page could not read the session", { err });
    return null;
  }
}

async function SessionPanel() {
  const user = await currentUserOrNull();

  if (!user) {
    return (
      <div className="mt-8 rounded-lg border border-slate-200 bg-white p-5">
        <p className="text-slate-700">Invited users only.</p>
        <Link
          href="/sign-in"
          className="mt-4 inline-block rounded-md bg-teal-700 px-4 py-2 font-medium text-white hover:bg-teal-800"
        >
          Sign in
        </Link>
      </div>
    );
  }

  return (
    <div className="mt-8 rounded-lg border border-teal-200 bg-white p-5">
      <p className="text-sm text-slate-500">Signed in</p>
      <p className="mt-1 text-lg font-semibold">{user.name}</p>
      <p className="mt-1 text-sm text-slate-700">
        {ROLE_LABELS[user.role]} · clearance <strong>{user.clearance}</strong>
      </p>
      <p className="mt-4 text-sm text-slate-600">{NEXT_UP[user.role]}</p>
      <div className="mt-5 flex items-center gap-3">
        <Link href="/records" className="rounded-md bg-teal-700 px-3 py-2 text-sm font-medium text-white hover:bg-teal-800">
          Records
        </Link>
        <Link href="/me" className="rounded-md border border-slate-300 px-3 py-2 text-sm hover:bg-slate-100">
          My account
        </Link>
        <form action={signOutAction}>
          <button className="rounded-md border border-slate-300 px-3 py-2 text-sm hover:bg-slate-100">Sign out</button>
        </form>
      </div>
    </div>
  );
}

export default function Home() {
  return (
    <main className="mx-auto max-w-2xl px-6 py-16">
      <p className="text-sm font-medium uppercase tracking-wide text-teal-700">Capstone MVP</p>
      <h1 className="mt-2 text-3xl font-semibold">Policy Evidence Finder</h1>
      <p className="mt-4 text-slate-700">
        A records standard for policy evidence: AI-ready retrieval. Ask a question, get an answer that cites a Record ID,
        version and page, or a plain &ldquo;insufficient evidence&rdquo;.
      </p>
      <Suspense fallback={<p className="mt-8 text-sm text-slate-500">Checking sign-in…</p>}>
        <SessionPanel />
      </Suspense>
      <p className="mt-10 border-t pt-4 text-xs text-slate-500">
        Research demonstration only. Not an approved KPM or Government of Malaysia system. Public or synthetic records
        only. System status: <a className="underline" href="/api/health">/api/health</a>
      </p>
    </main>
  );
}
