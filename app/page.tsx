import Landing from "@/components/Landing";
import AppShell from "@/components/AppShell";
import VerifyForm from "@/components/VerifyForm";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return <Landing />;

  let user = null;
  try {
    const result = await supabase.auth.getUser();
    user = result.data.user;
  } catch {
    return <Landing />;
  }
  // Logged-out visitors get the public landing page; /login stays for auth.
  if (!user) return <Landing />;

  const { data: shop } = await supabase
    .from("shops")
    .select("shop_name")
    .eq("owner_id", user.id)
    .maybeSingle();

  const shopName = shop?.shop_name ?? "My Shop";
  return (
    <AppShell active="/" shopName={shopName}>
      <VerifyForm shopName={shopName} />
    </AppShell>
  );
}
