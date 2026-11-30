import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";

// Called by the scheduler every 5 minutes during the IST posting window.
// Posts approved drafts whose time has come. Bounded, idempotent, pauses on X errors.
export const Route = createFileRoute("/api/public/jobs/post-due")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const authFailure = await authenticateCronRequest(request);
        if (authFailure) return authFailure;
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { postToX, xKeysConfigured } = await import("@/lib/x.server");

        const { data: owner } = await supabaseAdmin.from("app_owner").select("user_id, paused_reason").maybeSingle();
        if (!owner) return Response.json({ skipped: "no owner" });
        if (owner.paused_reason) return Response.json({ skipped: "paused" });
        if (!xKeysConfigured()) return Response.json({ skipped: "no X keys" });

        const now = Date.now();
        const lateLimit = new Date(now - 20 * 60_000).toISOString();
        // Posts more than 20 minutes late are skipped so they don't pile up.
        await supabaseAdmin.from("drafts").update({ status: "missed", error: "Wasn't approved or posted in time" })
          .eq("user_id", owner.user_id).in("status", ["approved", "draft"]).lt("slot_at", lateLimit);

        const { data: due } = await supabaseAdmin.from("drafts").select("id, text")
          .eq("user_id", owner.user_id).eq("status", "approved")
          .lte("slot_at", new Date(now).toISOString()).gte("slot_at", lateLimit)
          .order("slot_at").limit(3);

        let posted = 0;
        for (const d of due ?? []) {
          // Claim the row so a parallel run can't post it twice.
          const { data: claimed } = await supabaseAdmin.from("drafts").update({ status: "posting" })
            .eq("id", d.id).eq("status", "approved").select("id");
          if (!claimed?.length) continue;
          const res = await postToX(d.text);
          if (res.ok) {
            await supabaseAdmin.from("drafts").update({ status: "posted", tweet_id: res.id, posted_at: new Date().toISOString(), error: null }).eq("id", d.id);
            posted++;
          } else {
            await supabaseAdmin.from("drafts").update({ status: "failed", error: res.error }).eq("id", d.id);
            if ([401, 402, 403, 429].includes(res.status)) {
              await supabaseAdmin.from("app_owner").update({ paused_reason: res.error }).eq("user_id", owner.user_id);
              break;
            }
          }
        }
        return Response.json({ posted });
      },
    },
  },
});
