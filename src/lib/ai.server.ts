import { streamResponse } from "@lovable.dev/ai-gateway";
import { VOICE } from "./defaults";

export type GenCategory = { name: string; guidance: string; prompts: string[] };

export async function writePosts(opts: {
  category: GenCategory;
  context: string;
  times: string[]; // IST time labels, one per post
  avoid?: string[];
  instruction?: string;
}): Promise<string[]> {
  const { category, context, times } = opts;
  const prompt = `Category: ${category.name}
Category guidance: ${category.guidance}
Reference examples (use as inspiration, rephrase freshly, vary them, don't copy word for word):
${category.prompts.map((p) => `- ${p}`).join("\n")}

Today's context from the author (weave it in where it fits naturally, not in every post): ${context || "(none today)"}
${opts.instruction ? `Extra instruction: ${opts.instruction}\n` : ""}${opts.avoid?.length ? `Do not repeat these existing posts:\n${opts.avoid.map((a) => `- ${a}`).join("\n")}\n` : ""}
Write exactly ${times.length} posts. Post i goes out at IST time times[i], so greetings must match that time of day.
times: ${JSON.stringify(times)}`;

  const stream = await streamResponse({
    model: "openai/gpt-6-astra",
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
  const parsed = JSON.parse(out) as { posts: string[] };
  return parsed.posts.map((p) => p.trim()).slice(0, times.length);
}
