// Pure, browser-safe AI engine helpers: provider catalog, request builders,
// response parsing and key masking. No network calls, no secrets.

export type Provider = "gateway" | "google" | "openai";

export const PROVIDERS = [
  {
    id: "gateway",
    label: "Built-in engine",
    needsKey: false,
    blurb: "No key needed. Works the moment you sign in.",
  },
  {
    id: "google",
    label: "Google Gemini",
    needsKey: true,
    blurb: "Writes posts with your own Google AI Studio key and its credits.",
  },
  {
    id: "openai",
    label: "OpenAI",
    needsKey: true,
    blurb: "Writes posts with your own OpenAI key.",
  },
] as const;

export function isProvider(value: unknown): value is Provider {
  return value === "gateway" || value === "google" || value === "openai";
}

/** The built-in engine always writes with this one model. */
export const GATEWAY_MODEL = "openai/gpt-6-astra";

export const DEFAULT_MODEL: Record<Provider, string> = {
  gateway: GATEWAY_MODEL,
  google: "gemini-4-carbon",
  openai: "gpt-5.2",
};

/** Model ids worth offering for each engine. The built-in engine has nothing to pick. */
export const MODEL_OPTIONS: Record<Provider, { id: string; label: string }[]> = {
  gateway: [],
  google: [
    { id: "gemini-4-carbon", label: "Gemini 4 Carbon — strongest reasoning" },
    { id: "gemini-4-neon", label: "Gemini 4 Neon — frontier, quicker" },
    { id: "gemini-4-hydrogen", label: "Gemini 4 Hydrogen — fast and cheap" },
    { id: "gemini-4-argon", label: "Gemini 4 Argon" },
    { id: "gemini-3.8-flash", label: "Gemini 3.8 Flash — budget" },
    { id: "gemini-3.5-flash-lite", label: "Gemini 3.5 Flash-Lite — cheapest" },
  ],
  openai: [
    { id: "gpt-5.2", label: "GPT-5.2" },
    { id: "gpt-5.1", label: "GPT-5.1" },
    { id: "gpt-5-mini", label: "GPT-5 mini" },
  ],
};

/** The built-in engine ignores the saved model; your own key uses whatever you typed. */
export function resolveModel(provider: Provider, model: string | null | undefined): string {
  if (provider === "gateway") return GATEWAY_MODEL;
  const trimmed = (model ?? "").trim();
  return trimmed || DEFAULT_MODEL[provider];
}

export function providerNeedsKey(provider: Provider): boolean {
  return PROVIDERS.find((p) => p.id === provider)?.needsKey ?? false;
}

// ---------- key handling ----------

/** A key must look like a key: long enough, no spaces or newlines. */
export function isUsableKey(value: string): boolean {
  const v = value.trim();
  return v.length >= 20 && !/\s/.test(v);
}

/** Only the tail is ever shown or stored for display. */
export function maskKey(value: string): string {
  const v = value.trim();
  if (v.length <= 4) return "";
  return `••••${v.slice(-4)}`;
}

// ---------- request builders ----------

export type HttpPost = { url: string; headers: Record<string, string>; body: string };

const POSTS_JSON_SCHEMA = {
  type: "object",
  properties: { posts: { type: "array", items: { type: "string" } } },
  required: ["posts"],
  additionalProperties: false,
};

export type EngineCall = {
  model: string;
  key: string;
  instructions: string;
  prompt: string;
  maxTokens?: number;
};

export function buildGoogleRequest(o: EngineCall): HttpPost {
  const generationConfig: Record<string, unknown> = {
    temperature: 0.9,
    responseMimeType: "application/json",
    responseSchema: {
      type: "OBJECT",
      properties: { posts: { type: "ARRAY", items: { type: "STRING" } } },
      required: ["posts"],
    },
  };
  if (o.maxTokens) generationConfig["maxOutputTokens"] = o.maxTokens;
  return {
    url: `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(o.model)}:generateContent`,
    headers: { "content-type": "application/json", "x-goog-api-key": o.key },
    body: JSON.stringify({
      system_instruction: { parts: [{ text: o.instructions }] },
      contents: [{ role: "user", parts: [{ text: o.prompt }] }],
      generationConfig,
    }),
  };
}

export function buildOpenaiRequest(o: EngineCall): HttpPost {
  const body: Record<string, unknown> = {
    model: o.model,
    temperature: 0.9,
    messages: [
      { role: "system", content: o.instructions },
      { role: "user", content: o.prompt },
    ],
    response_format: {
      type: "json_schema",
      json_schema: { name: "posts", strict: true, schema: POSTS_JSON_SCHEMA },
    },
  };
  if (o.maxTokens) body["max_tokens"] = o.maxTokens;
  return {
    url: "https://api.openai.com/v1/chat/completions",
    headers: { "content-type": "application/json", authorization: `Bearer ${o.key}` },
    body: JSON.stringify(body),
  };
}

// ---------- response parsing ----------

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : null;
}

function firstArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

/** Google shape: candidates[0].content.parts[].text */
export function extractGoogleText(json: unknown): string {
  const candidate = firstArray(asRecord(json)?.["candidates"])[0];
  const parts = firstArray(asRecord(asRecord(candidate)?.["content"])?.["parts"]);
  return parts
    .map((p) => {
      const text = asRecord(p)?.["text"];
      return typeof text === "string" ? text : "";
    })
    .join("");
}

/** OpenAI shape: choices[0].message.content */
export function extractOpenaiText(json: unknown): string {
  const choice = firstArray(asRecord(json)?.["choices"])[0];
  const content = asRecord(asRecord(choice)?.["message"])?.["content"];
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .map((c) => {
        const t = asRecord(c)?.["text"];
        return typeof t === "string" ? t : "";
      })
      .join("");
  }
  return "";
}

/** Turns a provider's error payload into something worth showing the author. */
export function describeApiError(status: number, json: unknown, who: string): string {
  const err = asRecord(asRecord(json)?.["error"]);
  const raw = err?.["message"];
  const msg = (typeof raw === "string" ? raw : "").toLowerCase();
  if (status === 429 || msg.includes("rate")) return `${who} is rate limiting this key. Try again shortly.`;
  if (status === 401 || status === 403 || msg.includes("api key") || msg.includes("permission") || msg.includes("unauth"))
    return `${who} refused this key. Check it in the AI engine tab or save a new one.`;
  if (status === 404 || msg.includes("model")) return `${who} doesn't know that model name. Check the model in the AI engine tab.`;
  return `${who} returned an error (${status}).`;
}

/** Models sometimes wrap JSON in a code fence; strip it before parsing. */
export function stripCodeFence(text: string): string {
  const t = text.trim();
  const match = t.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return match ? match[1]!.trim() : t;
}

export function parsePosts(text: string, expected: number): string[] {
  const parsed = JSON.parse(stripCodeFence(text)) as { posts?: unknown };
  const posts = firstArray(parsed.posts)
    .filter((p): p is string => typeof p === "string")
    .map((p) => p.trim())
    .filter(Boolean);
  return posts.slice(0, expected);
}
