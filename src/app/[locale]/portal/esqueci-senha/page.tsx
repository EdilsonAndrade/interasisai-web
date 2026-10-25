import type { Metadata } from "next";
import { PortalForgotPasswordForm } from "@/components/portal/PortalForgotPasswordForm";
import { portalMetadata } from "../portalMetadata";

type PageProps = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  return portalMetadata(locale);
}

export default function PortalForgotPasswordPage() {
  return <PortalForgotPasswordForm />;
}
