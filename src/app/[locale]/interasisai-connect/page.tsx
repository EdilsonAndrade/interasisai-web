import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import ConnectSalesPage from "@/components/connect/ConnectSalesPage";
import {
  buildConnectBreadcrumbJsonLd,
  buildConnectFaqJsonLd,
  buildConnectServiceJsonLd,
} from "@/components/connect/connectStructuredData";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://interasisai.com.br";

// TODO: replace with a dedicated /images/interasisai-connect-cover.png once the
// requester provides the asset (FR-015) — falls back to the generic site cover so
// openGraph.images is never empty.
const CONNECT_OG_IMAGE = "/images/interasisai_coverpage.png";

type PageProps = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "connect" });

  return {
    title: t("metadata.title"),
    description: t("metadata.description"),
    alternates: {
      canonical: `/${locale}/interasisai-connect`,
      languages: {
        "pt-BR": "/pt-BR/interasisai-connect",
        en: "/en/interasisai-connect",
        es: "/es/interasisai-connect",
        "x-default": "/en/interasisai-connect",
      },
    },
    openGraph: {
      title: t("metadata.title"),
      description: t("metadata.description"),
      url: `/${locale}/interasisai-connect`,
      type: "website",
      locale,
      images: [{ url: CONNECT_OG_IMAGE, width: 1200, height: 630, alt: "InterasisAI Connect" }],
    },
  };
}

export default async function InterasisAIConnectPage({ params }: PageProps) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "connect" });

  const jsonLd = [
    buildConnectServiceJsonLd({
      locale,
      siteUrl,
      name: "InterasisAI Connect",
      description: t("metadata.description"),
    }),
    buildConnectBreadcrumbJsonLd({
      locale,
      siteUrl,
      homeLabel: t("metadata.breadcrumbHomeLabel"),
      pageLabel: t("metadata.title"),
    }),
    buildConnectFaqJsonLd(t.raw("faq.items") as { question: string; answer: string }[]),
  ];

  return (
    <>
      {jsonLd.map((data) => (
        <script
          key={String(data["@type"])}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
        />
      ))}
      <ConnectSalesPage />
    </>
  );
}
