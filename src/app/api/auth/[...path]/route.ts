import type { NextRequest } from "next/server";

import { getAuth } from "@/lib/auth/server";
import { errorResponse } from "@/lib/http";

/** Proxies sign-in, session and password-reset calls to Neon Auth. */
type Ctx = { params: Promise<{ path: string[] }> };

function proxy(method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE") {
  return async (req: NextRequest, ctx: Ctx) => {
    try {
      const handlers = getAuth().handler();
      return await handlers[method](req, ctx);
    } catch (err) {
      return errorResponse(err, "api/auth");
    }
  };
}

export const GET = proxy("GET");
export const POST = proxy("POST");
export const PUT = proxy("PUT");
export const PATCH = proxy("PATCH");
export const DELETE = proxy("DELETE");
