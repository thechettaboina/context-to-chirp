import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { DEFAULT_CATEGORIES } from "./defaults";

type DB = SupabaseClient<Database>;

/** The first account to sign in owns the app; everyone else is refused. Seeds default sets for the owner. */
export async function ensureOwner(supabase: DB, userId: string) {
  const { data: owner } = await supabase.from("app_owner").select("user_id, paused_reason").maybeSingle();
  if (owner && owner.user_id !== userId) throw new Error("This agent belongs to another account.");
  if (!owner) {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("app_owner").insert({ id: true, user_id: userId });
    if (error) throw new Error("This agent belongs to another account.");
    for (const [i, c] of DEFAULT_CATEGORIES.entries()) {
      const { data: cat } = await supabase
        .from("categories")
        .insert({ user_id: userId, name: c.name, guidance: c.guidance, sort: i })
        .select("id")
        .single();
      if (cat) {
        await supabase.from("reference_prompts").insert(c.prompts.map((text) => ({ user_id: userId, category_id: cat.id, text })));
      }
    }
    return { paused_reason: null as string | null };
  }
  return { paused_reason: owner.paused_reason };
}

export async function loadCategories(supabase: DB) {
  const { data: cats } = await supabase.from("categories").select("id, name, guidance, sort").order("sort");
  const { data: prompts } = await supabase.from("reference_prompts").select("id, category_id, text").order("created_at");
  return (cats ?? []).map((c) => ({
    ...c,
    prompts: (prompts ?? []).filter((p) => p.category_id === c.id).map((p) => ({ id: p.id, text: p.text })),
  }));
}
