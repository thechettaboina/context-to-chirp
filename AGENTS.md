<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## X posting agent
- Single-owner app: the first signed-in account claims `app_owner`; every server function calls `ensureOwner` (src/lib/agent.server.ts). Why: posts go to one X account via project secrets.
- Posting: managed HTTP schedule `post-due-x-posts` hits /api/public/jobs/post-due every 5 min during IST window; it only posts `approved` drafts, claims rows via conditional update, skips >20 min late, pauses on X 401/402/403/429. Why: review-before-post + no double posts.
- X auth uses OAuth 1.0a user keys in secrets X_CONSUMER_KEY/X_CONSUMER_SECRET/X_ACCESS_TOKEN/X_ACCESS_TOKEN_SECRET (src/lib/x.server.ts). Why: the built-in X connector is read-only.
- Slot logic lives in src/lib/schedule.ts (pure, tested in src/test/schedule.test.ts).
- AI engine: the owner picks provider/model and pastes their own key in-app (src/lib/ai.functions.ts, src/lib/ai-providers.ts). Keys live in public.ai_provider_keys behind owner-only RLS and are never returned to the client — only a masked hint. The built-in engine path stays on one literal gateway model id. Why: the owner rotates Google/OpenAI keys themselves without a redeploy, and a leaked client bundle must not carry a key.
- Feedback memory: rewrite instructions are saved to public.feedback_memories (owner-only RLS) and active ones are injected into every generate/rewrite prompt via loadMemory (src/lib/ai.server.ts). Why: the agent learns the owner's voice from their own corrections.
