import type { Metadata } from "next";
import { ClientPortal } from "@/components/portal/ClientPortal";
import { portalMetadata } from "./portalMetadata";

type PageProps = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  return portalMetadata(locale);
}

export default function PortalPage() {
  return <ClientPortal />;
}
