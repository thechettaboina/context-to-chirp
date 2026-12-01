import { describe, expect, it } from "vitest";
import {
  DEFAULT_MODEL,
  GATEWAY_MODEL,
  buildGoogleRequest,
  buildOpenaiRequest,
  extractGoogleText,
  extractOpenaiText,
  isUsableKey,
  maskKey,
  describeApiError,
  parsePosts,
  resolveModel,
  stripCodeFence,
} from "@/lib/ai-providers";

describe("engine choice", () => {
  it("always uses the built-in engine's own model", () => {
    expect(resolveModel("gateway", "google/gemini-3.8-flash")).toBe(GATEWAY_MODEL);
    expect(resolveModel("gateway", "")).toBe(GATEWAY_MODEL);
  });

  it("keeps a google model as typed", () => {
    expect(resolveModel("google", "gemini-4-carbon")).toBe("gemini-4-carbon");
    expect(resolveModel("google", "  ")).toBe(DEFAULT_MODEL.google);
  });
});

describe("keys", () => {
  it("accepts a full key and rejects a short or spaced one", () => {
    expect(isUsableKey("AIzaSyABCDEFGHIJKLMNOPQRSTUVWXYZ12345")).toBe(true);
    expect(isUsableKey("short")).toBe(false);
    expect(isUsableKey("AIzaSy ABCDEFGHIJKLMNOPQRSTUVWXYZ")).toBe(false);
  });

  it("masks everything but the last four characters", () => {
    expect(maskKey("AIzaSyABCDEFGHIJKLMNOPQRSTUVWXYZ1234")).toBe("••••1234");
    expect(maskKey("abc")).toBe("");
  });
});

describe("error messages", () => {
  it("calls a rejected key a rejected key, even when google answers 400", () => {
    expect(
      describeApiError(
        400,
        { error: { message: "API key not valid. Please pass a valid API key.", status: "INVALID_ARGUMENT" } },
        "Google",
      ),
    ).toBe("Google refused this key. Check it in the AI engine tab or save a new one.");
    expect(describeApiError(403, {}, "OpenAI")).toBe("OpenAI refused this key. Check it in the AI engine tab or save a new one.");
  });

  it("names the model when the name is wrong", () => {
    expect(describeApiError(404, { error: { message: "Model not found." } }, "Google")).toBe(
      "Google doesn't know that model name. Check the model in the AI engine tab.",
    );
  });

  it("mentions rate limits and falls back to the status code", () => {
    expect(describeApiError(429, {}, "Google")).toBe("Google is rate limiting this key. Try again shortly.");
    expect(describeApiError(500, {}, "Google")).toBe("Google returned an error (500).");
  });
});

describe("google request", () => {
  const req = buildGoogleRequest({
    model: "gemini-4-carbon",
    key: "AIzaTESTKEY",
    instructions: "voice rules",
    prompt: "write 2 posts",
  });

  it("puts the model in the url and the key in the header", () => {
    expect(req.url).toBe("https://generativelanguage.googleapis.com/v1beta/models/gemini-4-carbon:generateContent");
    expect(req.headers["x-goog-api-key"]).toBe("AIzaTESTKEY");
  });

  it("asks for the posts as JSON and passes the voice as system instruction", () => {
    const body = JSON.parse(req.body);
    expect(body.system_instruction.parts[0].text).toBe("voice rules");
    expect(body.generationConfig.responseMimeType).toBe("application/json");
    expect(body.generationConfig.responseSchema.properties.posts.type).toBe("ARRAY");
    expect(body.contents[0].parts[0].text).toBe("write 2 posts");
  });
});

describe("openai request", () => {
  const req = buildOpenaiRequest({
    model: "gpt-5.2",
    key: "sk-test",
    instructions: "voice rules",
    prompt: "write 2 posts",
  });

  it("sends a bearer key and a strict json schema", () => {
    expect(req.headers["authorization"]).toBe("Bearer sk-test");
    const body = JSON.parse(req.body);
    expect(body.model).toBe("gpt-5.2");
    expect(body.response_format.type).toBe("json_schema");
    expect(body.response_format.json_schema.strict).toBe(true);
    expect(body.messages[0].role).toBe("system");
  });
});

describe("response parsing", () => {
  it("reads google's candidate parts", () => {
    expect(
      extractGoogleText({ candidates: [{ content: { parts: [{ text: '{"posts":' }, { text: '["a","b"]}' }] } }] }),
    ).toBe('{"posts":["a","b"]}');
  });

  it("reads openai's message content", () => {
    expect(extractOpenaiText({ choices: [{ message: { content: '{"posts":["a"]}' } }] })).toBe('{"posts":["a"]}');
  });

  it("returns empty text when the payload is missing", () => {
    expect(extractGoogleText({})).toBe("");
    expect(extractOpenaiText(null)).toBe("");
  });

  it("strips a code fence before parsing", () => {
    expect(stripCodeFence('```json\n{"posts":["a"]}\n```')).toBe('{"posts":["a"]}');
  });

  it("parses posts and never returns more than asked for", () => {
    expect(parsePosts('{"posts":["a","b","c"]}', 2)).toEqual(["a", "b"]);
    expect(parsePosts('```json\n{"posts":["a"]}\n```', 1)).toEqual(["a"]);
  });

  it("throws on garbage instead of inventing posts", () => {
    expect(() => parsePosts("not json at all", 1)).toThrow();
  });
});
