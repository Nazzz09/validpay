import { redirect } from "next/navigation";
import AppShell from "@/components/AppShell";
import VerifyForm from "@/components/VerifyForm";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function CheckPage() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect("/login?setup=1");

  let user = null;
  try {
    const result = await supabase.auth.getUser();
    user = result.data.user;
  } catch {
    redirect("/login?setup=1");
  }
  if (!user) redirect("/login");

  return (
    <AppShell active="/check">
      <VerifyForm />
    </AppShell>
  );
}
