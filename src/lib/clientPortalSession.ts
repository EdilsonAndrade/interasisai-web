// Sessão do portal do cliente (EDI-131): o JWT emitido pelo backend fica num
// cookie httpOnly e só é lido pelas route handlers em /api/portal/*.

export const CLIENT_SESSION_COOKIE = "client_session";
export const CLIENT_SESSION_DEFAULT_MAX_AGE = 60 * 60 * 8;

export const clientSessionCookieOptions = {
  httpOnly: true,
  sameSite: "strict" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
};

/** Rotas do backend que o navegador pode alcançar pelo proxy, por método. */
const PORTAL_ROUTES: Record<string, readonly string[]> = {
  GET: [
    "client-auth/me",
    "client/whatsapp-qr/status",
    "client/whatsapp-qr/qrcode",
    "client/whatsapp-official/config",
    "client/whatsapp-official/status",
    "client/whatsapp-official/billing",
    "client/whatsapp-official/templates",
    "client/whatsapp-official/template-suggestions",
    "client/conversation-settings",
    "client/results",
    "client/results/settings",
    "client/appointment-confirmation/settings",
    "client/appointment-confirmations",
    "client/subscription",
    "client/plans",
  ],
  POST: [
    "client-auth/change-password",
    "client-auth/forgot-password",
    "client-auth/reset-password",
    "client/whatsapp-qr/connect",
    "client/whatsapp-qr/logout",
    "client/whatsapp-official/connect",
    "client/whatsapp-official/test-message",
    "client/whatsapp-official/templates",
    "client/subscription/checkout",
    "client/subscription/setup-fee/checkout",
    "client/subscription/cancel",
  ],
  PATCH: ["client/conversation-settings", "client/results/settings"],
  PUT: ["client/appointment-confirmation/settings"],
  DELETE: ["client/whatsapp-official"],
};

/** Rotas com parâmetro no caminho, por método (o parâmetro é validado pelo padrão). */
const PORTAL_ROUTE_PATTERNS: Record<string, readonly RegExp[]> = {
  // EDI-140: nome do template no padrão da Meta.
  DELETE: [/^client\/whatsapp-official\/templates\/[a-z0-9_]{1,512}$/],
};

export function isAllowedPortalRoute(method: string, path: string): boolean {
  const upper = method.toUpperCase();
  if (PORTAL_ROUTES[upper]?.includes(path)) return true;
  return PORTAL_ROUTE_PATTERNS[upper]?.some((pattern) => pattern.test(path)) ?? false;
}

/** Rotas que respondem com um token novo — o proxy troca o cookie e não repassa o token. */
export function returnsNewToken(path: string): boolean {
  return path === "client-auth/change-password";
}
