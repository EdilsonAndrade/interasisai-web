import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

/** Metadados comuns do portal do cliente: área logada, fora dos buscadores. */
export async function portalMetadata(locale: string): Promise<Metadata> {
  const t = await getTranslations({ locale, namespace: "portal" });
  return {
    title: t("metadata.title"),
    description: t("metadata.description"),
    robots: { index: false, follow: false },
  };
}
