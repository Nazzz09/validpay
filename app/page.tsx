import { redirect } from "next/navigation";
import VerifyForm from "@/components/VerifyForm";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function HomePage() {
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

  const { data: shop } = await supabase
    .from("shops")
    .select("shop_name")
    .eq("owner_id", user.id)
    .maybeSingle();

  return <VerifyForm shopName={shop?.shop_name ?? "My Shop"} />;
}
