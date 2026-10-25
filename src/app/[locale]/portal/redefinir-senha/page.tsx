import type { Metadata } from "next";
import { PortalResetPasswordForm } from "@/components/portal/PortalResetPasswordForm";
import { portalMetadata } from "../portalMetadata";

type PageProps = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ token?: string | string[] }>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  return portalMetadata(locale);
}

export default async function PortalResetPasswordPage({ searchParams }: PageProps) {
  const { token } = await searchParams;
  return <PortalResetPasswordForm token={typeof token === "string" && token ? token : null} />;
}
