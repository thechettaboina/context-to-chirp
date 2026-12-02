import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { ensureOwner, loadCategories } from "./agent.server";
import { buildDaySlots, istTimeLabel } from "./schedule";

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const id = z.string().uuid();
const postText = z.string().trim().min(1).max(280);

export const getDashboard = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ day }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const owner = await ensureOwner(supabase, userId);
    const { xKeysConfigured } = await import("./x.server");
    const [{ data: brief }, { data: drafts }, categories] = await Promise.all([
      supabase.from("daily_briefs").select("context").eq("day", data.day).maybeSingle(),
      supabase.from("drafts").select("id, category_id, category_name, slot_at, text, status, error, posted_at").eq("day", data.day).order("slot_at"),
      loadCategories(supabase),
    ]);
    return {
      pausedReason: owner.paused_reason,
      xReady: xKeysConfigured(),
      context: brief?.context ?? "",
      drafts: drafts ?? [],
      categories,
    };
  });

export const getHistory = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await ensureOwner(context.supabase, context.userId);
    const { data } = await context.supabase
      .from("drafts")
      .select("id, category_name, slot_at, text, status, error, posted_at, tweet_id")
      .in("status", ["posted", "failed", "missed"])
      .order("slot_at", { ascending: false })
      .limit(200);
    return data ?? [];
  });

export const saveBrief = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ day, context: z.string().max(4000) }).parse(d))
  .handler(async ({ data, context }) => {
    await ensureOwner(context.supabase, context.userId);
    const { error } = await context.supabase
      .from("daily_briefs")
      .upsert({ user_id: context.userId, day: data.day, context: data.context, updated_at: new Date().toISOString() });
    if (error) throw new Error("Could not save today's context");
    return { ok: true };
  });

export const generateDay = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ day, context: z.string().max(4000) }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    await ensureOwner(supabase, userId);
    await supabase.from("daily_briefs").upsert({ user_id: userId, day: data.day, context: data.context, updated_at: new Date().toISOString() });
    const categories = await loadCategories(supabase);
    if (!categories.length) throw new Error("Add at least one reference set first.");
    // Replace drafts not yet posted for this day.
    await supabase.from("drafts").delete().eq("day", data.day).in("status", ["draft", "approved"]);
    const cutoff = Date.now() + 2 * 60_000;
    const slots = buildDaySlots(data.day, categories.length).filter((s) => s.at.getTime() > cutoff);
    if (!slots.length) return { created: 0, error: null };
    const { writePosts, loadEngine, loadMemory } = await import("./ai.server");
    const [engine, memory] = await Promise.all([loadEngine(supabase, userId), loadMemory(supabase, userId)]);
    const errors: string[] = [];
    const rows = (
      await Promise.all(
        categories.map(async (cat, ci) => {
          const mine = slots.filter((s) => s.categoryIndex === ci);
          if (!mine.length) return [];
          try {
            const posts = await writePosts(
              {
                category: { name: cat.name, guidance: cat.guidance, prompts: cat.prompts.map((p) => p.text) },
                context: data.context,
                times: mine.map((s) => istTimeLabel(s.at.toISOString())),
                memory,
              },
              engine,
            );
            return mine.flatMap((s, i) =>
              posts[i]
                ? [{ user_id: userId, day: data.day, category_id: cat.id, category_name: cat.name, slot_at: s.at.toISOString(), text: posts[i]!.slice(0, 280) }]
                : [],
            );
          } catch (e) {
            console.error("generate failed", cat.name, e);
            errors.push(cat.name);
            return [];
          }
        }),
      )
    ).flat();
    if (rows.length) {
      const { error } = await supabase.from("drafts").insert(rows);
      if (error) throw new Error("Could not save drafts");
    }
    return { created: rows.length, error: errors.length ? `Couldn't write posts for: ${errors.join(", ")}. Try again.` : null };
  });

export const regenerateDraft = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id, instruction: z.string().max(500).optional() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    await ensureOwner(supabase, userId);
    const { data: draft } = await supabase.from("drafts").select("*").eq("id", data.id).single();
    if (!draft || draft.status === "posted") throw new Error("This post can't be changed");
    const cats = await loadCategories(supabase);
    const cat = cats.find((c) => c.id === draft.category_id);
    const { data: brief } = await supabase.from("daily_briefs").select("context").eq("day", draft.day).maybeSingle();
    const { writePosts, loadEngine, loadMemory, rememberInstruction } = await import("./ai.server");
    if (data.instruction?.trim()) await rememberInstruction(supabase, userId, data.instruction);
    const [engine, memory] = await Promise.all([loadEngine(supabase, userId), loadMemory(supabase, userId)]);
    const [text] = await writePosts(
      {
        category: cat
          ? { name: cat.name, guidance: cat.guidance, prompts: cat.prompts.map((p) => p.text) }
          : { name: draft.category_name, guidance: "", prompts: [] },
        context: brief?.context ?? "",
        times: [istTimeLabel(draft.slot_at)],
        avoid: [draft.text],
        memory: memory.filter((m) => m !== data.instruction?.trim()),
        ...(data.instruction ? { instruction: data.instruction } : {}),
      },
      engine,
    );
    if (!text) throw new Error("Couldn't write a new version. Try again.");
    await supabase.from("drafts").update({ text: text.slice(0, 280), status: "draft", error: null }).eq("id", data.id);
    return { text };
  });

export const updateDraft = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({ id, text: postText.optional(), status: z.enum(["draft", "approved"]).optional() }).parse(d),
  )
  .handler(async ({ data, context }) => {
    await ensureOwner(context.supabase, context.userId);
    const patch: { text?: string; status?: string; error?: null } = {};
    if (data.text !== undefined) patch.text = data.text;
    if (data.status !== undefined) {
      patch.status = data.status;
      patch.error = null;
    }
    const { error } = await context.supabase.from("drafts").update(patch).eq("id", data.id).in("status", ["draft", "approved", "failed"]);
    if (error) throw new Error("Could not save the post");
    return { ok: true };
  });

export const approveAll = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ day }).parse(d))
  .handler(async ({ data, context }) => {
    await ensureOwner(context.supabase, context.userId);
    await context.supabase.from("drafts").update({ status: "approved" }).eq("day", data.day).eq("status", "draft").gt("slot_at", new Date().toISOString());
    return { ok: true };
  });

export const deleteDraft = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id }).parse(d))
  .handler(async ({ data, context }) => {
    await ensureOwner(context.supabase, context.userId);
    await context.supabase.from("drafts").delete().eq("id", data.id).neq("status", "posted");
    return { ok: true };
  });

export const resumeAgent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await ensureOwner(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("app_owner").update({ paused_reason: null }).eq("user_id", context.userId);
    return { ok: true };
  });

// Reference sets
export const saveCategory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: id.optional(), name: z.string().trim().min(1).max(80), guidance: z.string().max(1000) }).parse(d))
  .handler(async ({ data, context }) => {
    await ensureOwner(context.supabase, context.userId);
    if (data.id) {
      await context.supabase.from("categories").update({ name: data.name, guidance: data.guidance }).eq("id", data.id);
    } else {
      await context.supabase.from("categories").insert({ user_id: context.userId, name: data.name, guidance: data.guidance, sort: Date.now() % 1_000_000 });
    }
    return { ok: true };
  });

export const deleteCategory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id }).parse(d))
  .handler(async ({ data, context }) => {
    await ensureOwner(context.supabase, context.userId);
    await context.supabase.from("categories").delete().eq("id", data.id);
    return { ok: true };
  });

export const savePrompt = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: id.optional(), categoryId: id, text: z.string().trim().min(1).max(500) }).parse(d))
  .handler(async ({ data, context }) => {
    await ensureOwner(context.supabase, context.userId);
    if (data.id) await context.supabase.from("reference_prompts").update({ text: data.text }).eq("id", data.id);
    else await context.supabase.from("reference_prompts").insert({ user_id: context.userId, category_id: data.categoryId, text: data.text });
    return { ok: true };
  });

export const deletePrompt = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id }).parse(d))
  .handler(async ({ data, context }) => {
    await ensureOwner(context.supabase, context.userId);
    await context.supabase.from("reference_prompts").delete().eq("id", data.id);
    return { ok: true };
  });

// Feedback memory
export const listMemory = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await ensureOwner(context.supabase, context.userId);
    const { data } = await context.supabase.from("feedback_memories").select("id, text, active, created_at").order("created_at", { ascending: false });
    return data ?? [];
  });

export const saveMemory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: id.optional(), text: z.string().trim().min(1).max(500).optional(), active: z.boolean().optional() }).parse(d))
  .handler(async ({ data, context }) => {
    await ensureOwner(context.supabase, context.userId);
    if (data.id) {
      const patch: { text?: string; active?: boolean } = {};
      if (data.text !== undefined) patch.text = data.text;
      if (data.active !== undefined) patch.active = data.active;
      await context.supabase.from("feedback_memories").update(patch).eq("id", data.id);
    } else if (data.text) {
      await context.supabase.from("feedback_memories").insert({ user_id: context.userId, text: data.text });
    }
    return { ok: true };
  });

export const deleteMemory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id }).parse(d))
  .handler(async ({ data, context }) => {
    await ensureOwner(context.supabase, context.userId);
    await context.supabase.from("feedback_memories").delete().eq("id", data.id);
    return { ok: true };
  });
