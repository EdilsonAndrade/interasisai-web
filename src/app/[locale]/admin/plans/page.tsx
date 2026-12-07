import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { PlanManager } from "@/components/admin/billing/PlanManager";
import { ADMIN_SESSION_COOKIE, hasValidAdminSession } from "@/lib/adminSession";

export const metadata: Metadata = {
  title: "Planos | Interasis AI",
  description: "Planos do InterasisAI Connect: mensalidade, implantação e limite de conversas.",
  openGraph: {
    title: "Planos | Interasis AI",
    description: "Planos do InterasisAI Connect: mensalidade, implantação e limite de conversas.",
  },
};

export default async function PlansPage() {
  const cookieStore = await cookies();
  if (!hasValidAdminSession(cookieStore.get(ADMIN_SESSION_COOKIE)?.value)) {
    redirect("/admin");
  }

  return (
    <main className="mx-auto w-full max-w-5xl space-y-8 px-4 py-10 sm:px-6">
      <header>
        <h1 className="text-3xl font-bold text-text-strong">Planos</h1>
      </header>
      <PlanManager />
    </main>
  );
}
