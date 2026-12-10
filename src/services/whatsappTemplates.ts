// ============================================================================
// Templates do WhatsApp Oficial (EDI-140) — portal do cliente e painel admin.
// Portal: proxy /api/portal/client/whatsapp-official/* (JWT em cookie httpOnly).
// Admin: route handlers /api/admin/... que validam a sessão e injetam a X-Admin-Key.
// ============================================================================

export type TemplateCategory = "UTILITY" | "MARKETING";

export type TemplateButton = { type: "QUICK_REPLY"; text: string };

/** Status vem como a Meta manda; os conhecidos têm rótulo, o resto aparece cru. */
export type WhatsAppTemplate = {
  name: string;
  language: string;
  category: string;
  status: string;
  body: string;
  examples: string[];
  buttons: TemplateButton[];
  rejected_reason: string | null;
  updated_at: string | null;
};

export type TemplateList = { templates: WhatsAppTemplate[]; synced: boolean };

export type TemplateSuggestion = {
  key: string;
  title: string;
  name: string;
  language: string;
  category: TemplateCategory;
  body: string;
  examples: string[];
  buttons: TemplateButton[];
};

export type TemplateInput = {
  name: string;
  language: string;
  category: TemplateCategory;
  body: string;
  examples: string[];
  buttons: TemplateButton[];
};

export type TemplatesResult<T> = { ok: true; data: T } | { ok: false; status: number; detail: string | null };

export type TemplatesApi = {
  list: () => Promise<TemplatesResult<TemplateList>>;
  create: (input: TemplateInput) => Promise<TemplatesResult<WhatsAppTemplate>>;
  remove: (name: string) => Promise<TemplatesResult<null>>;
  suggestions: () => Promise<TemplatesResult<TemplateSuggestion[]>>;
};

async function request<T>(path: string, init?: RequestInit): Promise<TemplatesResult<T>> {
  let response: Response;
  try {
    response = await fetch(path, {
      ...init,
      headers: init?.body ? { "Content-Type": "application/json" } : undefined,
      cache: "no-store",
    });
  } catch {
    return { ok: false, status: 0, detail: null };
  }
  const payload = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) {
    const detail =
      payload && typeof payload === "object" && "detail" in payload && typeof payload.detail === "string"
        ? payload.detail
        : null;
    return { ok: false, status: response.status, detail };
  }
  return { ok: true, data: payload as T };
}

function buildApi(templatesPath: string, suggestionsPath: string): TemplatesApi {
  return {
    list: () => request<TemplateList>(templatesPath),
    create: (input) => request<WhatsAppTemplate>(templatesPath, { method: "POST", body: JSON.stringify(input) }),
    remove: (name) => request<null>(`${templatesPath}/${encodeURIComponent(name)}`, { method: "DELETE" }),
    suggestions: () => request<TemplateSuggestion[]>(suggestionsPath),
  };
}

export const portalTemplatesApi: TemplatesApi = buildApi(
  "/api/portal/client/whatsapp-official/templates",
  "/api/portal/client/whatsapp-official/template-suggestions",
);

export function adminTemplatesApi(tenantId: string): TemplatesApi {
  return buildApi(
    `/api/admin/tenants/${encodeURIComponent(tenantId)}/whatsapp-templates`,
    "/api/admin/whatsapp-template-suggestions",
  );
}

const VARIABLE_PATTERN = /\{\{\s*(\d+)\s*\}\}/g;

/** Números das variáveis do texto, na ordem crescente e sem repetição. */
export function templateVariables(body: string): number[] {
  const numbers = new Set<number>();
  for (const match of body.matchAll(VARIABLE_PATTERN)) numbers.add(Number(match[1]));
  return [...numbers].sort((a, b) => a - b);
}

/** Nome no padrão da Meta: minúsculas, números e "_". */
export function normalizeTemplateName(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, "_");
}
