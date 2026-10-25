import { NextResponse } from "next/server";
import { getPythonBackendBaseUrl } from "@/services/pythonBackend";
import {
  CLIENT_SESSION_COOKIE,
  CLIENT_SESSION_DEFAULT_MAX_AGE,
  clientSessionCookieOptions,
} from "@/lib/clientPortalSession";
import { clientLoginSchema } from "@/lib/clientPortalSchemas";

type BackendLoginResponse = {
  access_token?: unknown;
  expires_in?: unknown;
  user?: unknown;
};

/** Login do portal: repassa ao backend e guarda o JWT em cookie httpOnly. */
export async function POST(request: Request): Promise<NextResponse> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ detail: "Dados inválidos." }, { status: 400 });
  }

  const parsed = clientLoginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ detail: "Dados inválidos." }, { status: 400 });
  }

  let backendResponse: Response;
  try {
    backendResponse = await fetch(`${getPythonBackendBaseUrl()}/api/v1/client-auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(parsed.data),
      cache: "no-store",
    });
  } catch {
    return NextResponse.json({ detail: "Serviço indisponível." }, { status: 503 });
  }

  const payload = (await backendResponse.json().catch(() => null)) as BackendLoginResponse | null;
  if (!backendResponse.ok) {
    return NextResponse.json(payload ?? { detail: "Falha no login." }, { status: backendResponse.status });
  }
  if (!payload || typeof payload.access_token !== "string") {
    return NextResponse.json({ detail: "Resposta inválida do serviço." }, { status: 502 });
  }

  const maxAge =
    typeof payload.expires_in === "number" && payload.expires_in > 0
      ? payload.expires_in
      : CLIENT_SESSION_DEFAULT_MAX_AGE;
  const response = NextResponse.json({ user: payload.user }, { status: 200 });
  response.cookies.set(CLIENT_SESSION_COOKIE, payload.access_token, {
    ...clientSessionCookieOptions,
    maxAge,
  });
  return response;
}

export async function DELETE(): Promise<NextResponse> {
  const response = new NextResponse(null, { status: 204 });
  response.cookies.set(CLIENT_SESSION_COOKIE, "", { ...clientSessionCookieOptions, maxAge: 0 });
  return response;
}
