"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";

import { getAuth } from "@/lib/auth/server";
import { writeAudit } from "@/lib/audit";
import { getDb } from "@/lib/db/client";
import { log } from "@/lib/log";
import { clientIp } from "@/lib/http";
import { RULES, dbStore, friendlyRetry, hit } from "@/lib/rate-limit";

export type FormState = { error?: string; message?: string } | null;

const signInSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(1).max(200),
});

/** Same message for unknown email and wrong password, so it never reveals whether an account exists. */
const BAD_CREDENTIALS = "Wrong email or password.";
const GENERIC = "Sign-in is unavailable right now. Please try again shortly.";

export async function signInAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = signInSchema.safeParse({ email: formData.get("email"), password: formData.get("password") });
  if (!parsed.success) return { error: BAD_CREDENTIALS };

  try {
    const ip = clientIp(await headers());
    const limited = await hit(dbStore(getDb()), `signin:${ip}`, RULES.signIn);
    if (!limited.allowed) return { error: friendlyRetry(limited.retryAfterSeconds) };

    const { error } = await getAuth().signIn.email({ email: parsed.data.email, password: parsed.data.password });
    if (error) {
      await writeAudit({ actorId: null, action: "sign_in_failed", entity: "auth", detail: { ip } });
      return { error: BAD_CREDENTIALS };
    }
  } catch (err) {
    log("error", "sign-in failed unexpectedly", { err });
    return { error: GENERIC };
  }
  redirect("/me");
}

const resetRequestSchema = z.object({ email: z.string().trim().toLowerCase().email().max(254) });
const RESET_SENT = "If that address has an account, a link to set your password is on its way. It expires in 1 hour.";

export async function requestPasswordResetAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = resetRequestSchema.safeParse({ email: formData.get("email") });
  if (!parsed.success) return { error: "Please enter a valid email address." };

  try {
    const h = await headers();
    const ip = clientIp(h);
    const limited = await hit(dbStore(getDb()), `reset:${ip}`, RULES.passwordReset);
    if (!limited.allowed) return { error: friendlyRetry(limited.retryAfterSeconds) };

    const origin = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
    const { error } = await getAuth().requestPasswordReset({
      email: parsed.data.email,
      redirectTo: `${origin}/reset-password`,
    });
    if (error) log("warn", "password reset request returned an error", { code: error.code });
  } catch (err) {
    log("error", "password reset request failed", { err });
  }
  // Always the same answer, so the page never reveals whether an account exists.
  return { message: RESET_SENT };
}

const resetSchema = z
  .object({
    token: z.string().min(1).max(500),
    password: z.string().min(12, "Use at least 12 characters.").max(200),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { message: "The two passwords do not match.", path: ["confirm"] });

export async function resetPasswordAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = resetSchema.safeParse({
    token: formData.get("token"),
    password: formData.get("password"),
    confirm: formData.get("confirm"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Please check the form." };

  try {
    const { error } = await getAuth().resetPassword({ newPassword: parsed.data.password, token: parsed.data.token });
    if (error) return { error: "This link has expired or was already used. Please request a new one." };
  } catch (err) {
    log("error", "password reset failed", { err });
    return { error: GENERIC };
  }
  redirect("/sign-in?reset=1");
}

export async function signOutAction(): Promise<void> {
  try {
    await getAuth().signOut();
  } catch (err) {
    log("error", "sign-out failed", { err });
  }
  redirect("/sign-in");
}
