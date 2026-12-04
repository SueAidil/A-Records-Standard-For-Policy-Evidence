import Link from "next/link";

import { AuthForm } from "@/components/AuthForm";

import { signInAction } from "./actions";

export const dynamic = "force-dynamic";

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ reset?: string }> }) {
  const { reset } = await searchParams;
  return (
    <AuthForm
      title="Sign in"
      submitLabel="Sign in"
      action={signInAction}
      notice={reset ? "Your password is set. Please sign in." : undefined}
      fields={[
        { name: "email", label: "Email address", type: "email", autoComplete: "email" },
        { name: "password", label: "Password", type: "password", autoComplete: "current-password" },
      ]}
      footer={
        <>
          Invited users only. First time here, or forgot your password?{" "}
          <Link className="text-teal-700 underline" href="/forgot-password">
            Set your password
          </Link>
        </>
      }
    />
  );
}
