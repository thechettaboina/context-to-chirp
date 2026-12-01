import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { ensureOwner } from "./agent.server";
import { isProvider, providerNeedsKey, type Provider } from "./ai-providers";
import { clearEngineKey, loadEngine, saveEngine, testEngine } from "./ai.server";

export const getAiSettings = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    await ensureOwner(supabase, userId);
    const { data } = await supabase.from("ai_settings").select("provider, model, key_hint").eq("user_id", userId).maybeSingle();
    const provider: Provider = isProvider(data?.provider) ? data.provider : "gateway";
    return {
      provider,
      model: data?.model ?? "",
      keyHint: data?.key_hint ?? "",
      needsKey: providerNeedsKey(provider),
    };
  });

export const saveAiSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        provider: z.enum(["gateway", "google", "openai"]),
        model: z.string().max(120),
        apiKey: z.string().max(400).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    await ensureOwner(supabase, userId);
    const result = await saveEngine(supabase, userId, {
      provider: data.provider,
      model: data.model,
      ...(data.apiKey !== undefined ? { apiKey: data.apiKey } : {}),
    });
    return result;
  });

export const testAiConnection = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    await ensureOwner(supabase, userId);
    const engine = await loadEngine(supabase, userId);
    return testEngine(engine);
  });

export const removeAiKey = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ provider: z.enum(["gateway", "google", "openai"]) }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    await ensureOwner(supabase, userId);
    await clearEngineKey(supabase, userId, data.provider);
    return { ok: true };
  });
