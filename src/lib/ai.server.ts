import { streamResponse } from "@lovable.dev/ai-gateway";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { VOICE } from "./defaults";
import {
  GATEWAY_MODEL,
  buildGoogleRequest,
  buildOpenaiRequest,
  describeApiError,
  extractGoogleText,
  extractOpenaiText,
  isProvider,
  isUsableKey,
  maskKey,
  parsePosts,
  providerNeedsKey,
  resolveModel,
  type HttpPost,
  type Provider,
} from "./ai-providers";

type DB = SupabaseClient<Database>;

export type GenCategory = { name: string; guidance: string; prompts: string[] };

export type AiEngine = { provider: Provider; model: string; key: string | null };

const FETCH_TIMEOUT_MS = 90_000;

/** Reads the owner's engine choice plus its key. The key never leaves this module. */
export async function loadEngine(supabase: DB, userId: string): Promise<AiEngine> {
  const { data: settings } = await supabase
    .from("ai_settings")
    .select("provider, model")
    .eq("user_id", userId)
    .maybeSingle();
  const provider: Provider = isProvider(settings?.provider) ? settings.provider : "gateway";
  const model = resolveModel(provider, settings?.model);
  let key: string | null = null;
  if (providerNeedsKey(provider)) {
    const { data: row } = await supabase
      .from("ai_provider_keys")
      .select("api_key")
      .eq("user_id", userId)
      .eq("provider", provider)
      .maybeSingle();
    if (typeof row?.api_key === "string" && row.api_key) key = row.api_key;
  }
  return { provider, model, key };
}

/** The owner's active rewrite instructions, newest first. */
export async function loadMemory(supabase: DB, userId: string): Promise<string[]> {
  const { data } = await supabase
    .from("feedback_memories")
    .select("text")
    .eq("user_id", userId)
    .eq("active", true)
    .order("created_at", { ascending: false })
    .limit(40);
  return (data ?? []).map((r) => r.text);
}

/** Remembers a rewrite instruction, skipping exact repeats. */
export async function rememberInstruction(supabase: DB, userId: string, text: string): Promise<void> {
  const t = text.trim();
  if (!t) return;
  const { data } = await supabase.from("feedback_memories").select("id").eq("user_id", userId).ilike("text", t).limit(1);
  if (data?.length) {
    await supabase.from("feedback_memories").update({ active: true }).eq("id", data[0]!.id);
    return;
  }
  await supabase.from("feedback_memories").insert({ user_id: userId, text: t });
}

export async function writePosts(
  opts: {
    category: GenCategory;
    context: string;
    times: string[]; // IST time labels, one per post
    avoid?: string[];
    instruction?: string;
    memory?: string[];
  },
  engine: AiEngine,
): Promise<string[]> {
  const { category, context, times } = opts;
  const prompt = `Category: ${category.name}
Category guidance: ${category.guidance}
Reference examples (use as inspiration, rephrase freshly, vary them, don't copy word for word):
${category.prompts.map((p) => `- ${p}`).join("\n")}

Today's context from the author (weave it in where it fits naturally, not in every post): ${context || "(none today)"}
${opts.memory?.length ? `Standing feedback from the author (learned from past rewrites; always follow these, they show how the author talks and thinks):\n${opts.memory.map((m) => `- ${m}`).join("\n")}\n` : ""}${opts.instruction ? `Extra instruction: ${opts.instruction}\n` : ""}${opts.avoid?.length ? `Do not repeat these existing posts:\n${opts.avoid.map((a) => `- ${a}`).join("\n")}\n` : ""}
Write exactly ${times.length} posts. Post i goes out at IST time times[i], so greetings must match that time of day.
times: ${JSON.stringify(times)}`;

  if (engine.provider === "google" && engine.key) {
    const text = await callHttp(
      buildGoogleRequest({ model: engine.model, key: engine.key, instructions: VOICE, prompt }),
      "Google",
      extractGoogleText,
    );
    return parsePosts(text, times.length);
  }

  if (engine.provider === "openai" && engine.key) {
    const text = await callHttp(
      buildOpenaiRequest({ model: engine.model, key: engine.key, instructions: VOICE, prompt }),
      "OpenAI",
      extractOpenaiText,
    );
    return parsePosts(text, times.length);
  }

  // Built-in engine, or a provider whose key is missing.
  const stream = await streamResponse({
    model: GATEWAY_MODEL,
    instructions: VOICE,
    input: prompt,
    text: {
      format: {
        type: "json_schema",
        name: "posts",
        strict: true,
        schema: {
          type: "object",
          properties: { posts: { type: "array", items: { type: "string" } } },
          required: ["posts"],
          additionalProperties: false,
        },
      },
    },
  });
  let out = "";
  for await (const ev of stream) {
    if (ev.type === "response.output_text.delta") out += ev.delta;
  }
  return parsePosts(out, times.length);
}

async function callHttp(
  req: HttpPost,
  who: string,
  extract: (json: unknown) => string,
): Promise<string> {
  const res = await fetch(req.url, {
    method: "POST",
    headers: req.headers,
    body: req.body,
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  }).catch(() => {
    throw new Error(`${who} didn't answer. Try again in a moment.`);
  });
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new Error(describeApiError(res.status, json, who));
  const text = extract(json);
  if (!text.trim()) throw new Error(`${who} returned an empty answer. Try again.`);
  return text;
}

/** One tiny request to prove the key and model actually work. */
export async function testEngine(engine: AiEngine): Promise<{ ok: boolean; message: string }> {
  if (engine.provider !== "gateway" && !engine.key) {
    return { ok: false, message: "No key saved for this engine yet." };
  }
  if (engine.provider === "gateway") {
    try {
      const stream = await streamResponse({
        model: GATEWAY_MODEL,
        instructions: "Reply with exactly: ok",
        input: "ping",
        max_output_tokens: 8,
      });
      for await (const ev of stream) {
        if (ev.type === "response.output_text.delta" && ev.delta) return { ok: true, message: "Built-in engine is ready." };
      }
      return { ok: true, message: "Built-in engine is ready." };
    } catch (e) {
      return { ok: false, message: `Built-in engine didn't answer: ${(e as Error).message}` };
    }
  }
  const who = engine.provider === "google" ? "Google" : "OpenAI";
  const req =
    engine.provider === "google"
      ? buildGoogleRequest({
          model: engine.model,
          key: engine.key!,
          instructions: "Reply with exactly: ok",
          prompt: "ping",
          maxTokens: 8,
        })
      : buildOpenaiRequest({
          model: engine.model,
          key: engine.key!,
          instructions: "Reply with exactly: ok",
          prompt: "ping",
          maxTokens: 8,
        });
  try {
    await callHttp(req, who, engine.provider === "google" ? extractGoogleText : extractOpenaiText);
    return { ok: true, message: `${who} is connected with ${engine.model}.` };
  } catch (e) {
    return { ok: false, message: (e as Error).message };
  }
}

export type SaveEngineResult = { ok: boolean; error: string | null; keyHint: string };

/** Stores the engine choice and (optionally) a new key. Returns only a masked hint. */
export async function saveEngine(
  supabase: DB,
  userId: string,
  input: { provider: Provider; model: string; apiKey?: string },
): Promise<SaveEngineResult> {
  const model = resolveModel(input.provider, input.model);
  let keyHint = "";

  if (input.apiKey !== undefined) {
    const trimmed = input.apiKey.trim();
    if (!trimmed) {
      await supabase.from("ai_provider_keys").delete().eq("user_id", userId).eq("provider", input.provider);
    } else if (!isUsableKey(trimmed)) {
      return { ok: false, error: "That doesn't look like a full API key.", keyHint: "" };
    } else {
      const { error } = await supabase
        .from("ai_provider_keys")
        .upsert({ user_id: userId, provider: input.provider, api_key: trimmed, updated_at: new Date().toISOString() });
      if (error) return { ok: false, error: "Could not save the key.", keyHint: "" };
      keyHint = maskKey(trimmed);
    }
  }

  if (!keyHint) {
    const { data: existing } = await supabase
      .from("ai_provider_keys")
      .select("api_key")
      .eq("user_id", userId)
      .eq("provider", input.provider)
      .maybeSingle();
    if (typeof existing?.api_key === "string") keyHint = maskKey(existing.api_key);
  }

  const { error } = await supabase.from("ai_settings").upsert({
    id: true,
    user_id: userId,
    provider: input.provider,
    model,
    key_hint: keyHint,
    updated_at: new Date().toISOString(),
  });
  if (error) return { ok: false, error: "Could not save the engine settings.", keyHint };
  return { ok: true, error: null, keyHint };
}

export async function clearEngineKey(supabase: DB, userId: string, provider: Provider): Promise<void> {
  await supabase.from("ai_provider_keys").delete().eq("user_id", userId).eq("provider", provider);
  await supabase.from("ai_settings").update({ key_hint: "", updated_at: new Date().toISOString() }).eq("user_id", userId);
}
