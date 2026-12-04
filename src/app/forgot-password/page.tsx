import Link from "next/link";

import { AuthForm } from "@/components/AuthForm";

import { requestPasswordResetAction } from "../sign-in/actions";

export default function ForgotPasswordPage() {
  return (
    <AuthForm
      title="Set or reset your password"
      submitLabel="Email me a link"
      action={requestPasswordResetAction}
      fields={[{ name: "email", label: "Email address", type: "email", autoComplete: "email" }]}
      footer={
        <Link className="text-teal-700 underline" href="/sign-in">
          Back to sign in
        </Link>
      }
    />
  );
}
