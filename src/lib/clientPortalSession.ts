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
    "client/conversation-settings",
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
    "client/subscription/checkout",
    "client/subscription/setup-fee/checkout",
    "client/subscription/cancel",
  ],
  PATCH: ["client/conversation-settings"],
  DELETE: ["client/whatsapp-official"],
};

export function isAllowedPortalRoute(method: string, path: string): boolean {
  return PORTAL_ROUTES[method.toUpperCase()]?.includes(path) ?? false;
}

/** Rotas que respondem com um token novo — o proxy troca o cookie e não repassa o token. */
export function returnsNewToken(path: string): boolean {
  return path === "client-auth/change-password";
}
