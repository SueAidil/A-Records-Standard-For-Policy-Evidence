import Link from "next/link";

import type { AppUser } from "@/lib/auth/access";
import { getCurrentUser } from "@/lib/auth/guard";
import { log } from "@/lib/log";
import { RECORD_EDITORS } from "@/lib/records/service";

import { signOutAction } from "@/app/sign-in/actions";

type Item = { label: string; href: string; ready: boolean; show: (u: AppUser) => boolean; ticket?: string };

/** Menu: items switch on as each ticket lands, so testers can see what is coming. */
const ITEMS: Item[] = [
  { label: "Records", href: "/records", ready: true, show: () => true },
  { label: "Register record", href: "/records/new", ready: true, show: (u) => RECORD_EDITORS.includes(u.role) },
  { label: "Search", href: "/search", ready: false, show: () => true, ticket: "ticket 6" },
  { label: "Dashboard", href: "/dashboard", ready: false, show: () => true, ticket: "ticket 7" },
  { label: "Evaluation", href: "/evaluation", ready: false, show: (u) => u.role === "evaluator" || u.role === "admin", ticket: "ticket 7" },
];

async function userOrNull(): Promise<AppUser | null> {
  try {
    return await getCurrentUser();
  } catch (err) {
    log("error", "nav could not read the session", { err });
    return null;
  }
}

export async function NavBar() {
  const user = await userOrNull();
  return (
    <header className="border-b border-slate-200 bg-white">
      <nav className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-5 gap-y-2 px-6 py-3 text-sm">
        <Link href="/" className="font-semibold text-teal-800">
          Policy Evidence Finder
        </Link>
        {user &&
          ITEMS.filter((i) => i.show(user)).map((i) =>
            i.ready ? (
              <Link key={i.href} href={i.href} className="text-slate-700 hover:text-teal-800">
                {i.label}
              </Link>
            ) : (
              <span key={i.href} className="cursor-default text-slate-400" title={`Coming in ${i.ticket}`}>
                {i.label} <span className="text-xs">(soon)</span>
              </span>
            ),
          )}
        <span className="ml-auto flex items-center gap-3">
          {user ? (
            <>
              <Link href="/me" className="text-slate-600 hover:text-teal-800">
                {user.name} · {user.clearance}
              </Link>
              <form action={signOutAction}>
                <button className="text-slate-600 underline hover:text-teal-800">Sign out</button>
              </form>
            </>
          ) : (
            <Link href="/sign-in" className="text-teal-800 underline">
              Sign in
            </Link>
          )}
        </span>
      </nav>
    </header>
  );
}
