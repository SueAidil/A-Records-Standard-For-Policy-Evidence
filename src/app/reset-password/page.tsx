import Link from "next/link";

import { AuthForm } from "@/components/AuthForm";

import { resetPasswordAction } from "../sign-in/actions";

export const dynamic = "force-dynamic";

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  if (!token) {
    return (
      <main className="mx-auto max-w-sm px-6 py-16">
        <h1 className="text-2xl font-semibold">Link not valid</h1>
        <p className="mt-4 text-slate-700">
          This page needs the link from your email.{" "}
          <Link className="text-teal-700 underline" href="/forgot-password">
            Request a new link
          </Link>
          .
        </p>
      </main>
    );
  }
  return (
    <AuthForm
      title="Choose your password"
      submitLabel="Save password"
      action={resetPasswordAction}
      hidden={{ token }}
      fields={[
        { name: "password", label: "New password (12+ characters)", type: "password", autoComplete: "new-password" },
        { name: "confirm", label: "Repeat the password", type: "password", autoComplete: "new-password" },
      ]}
    />
  );
}
