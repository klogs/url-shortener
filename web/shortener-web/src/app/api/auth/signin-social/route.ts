import { NextResponse } from "next/server";
import { enabledSocialProviders, signIn } from "@/auth";

/** GET /api/auth/signin-social?provider=google|github&callbackUrl=/app */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const provider = url.searchParams.get("provider");
  const callbackUrl = url.searchParams.get("callbackUrl") ?? "/app";

  const enabled = enabledSocialProviders();
  const match = enabled.find((p) => p === provider);
  if (!match) {
    return NextResponse.redirect(new URL("/login", req.url));
  }

  return signIn(match, { redirectTo: callbackUrl });
}
