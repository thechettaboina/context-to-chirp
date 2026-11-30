import { createFileRoute, useRouter } from "@tanstack/react-router";
import { Clapperboard } from "lucide-react";
import { lovable } from "@/integrations/lovable-client";
import { Button } from "@/components/ui/button";
import { Dashboard } from "@/components/agent/Dashboard";

export const Route = createFileRoute("/")({
  validateSearch: (s: Record<string, unknown>): { error?: string } =>
    typeof s["error"] === "string" ? { error: s["error"] } : {},
  head: () => ({
    meta: [
      { title: "Daily Reel — your X posting agent" },
      { name: "description", content: "Give it today's idea. It drafts 48 human posts from 12 PM to 12 AM IST for you to review." },
      { property: "og:title", content: "Daily Reel — your X posting agent" },
      { property: "og:description", content: "Give it today's idea. It drafts 48 human posts for you to review and schedule." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

function Index() {
  const { data: session } = lovable.auth.useSession();
  const { error } = Route.useSearch();
  const router = useRouter();

  if (!session) {
    return (
      <main className="flex min-h-screen items-center justify-center px-6">
        <div className="max-w-lg text-center">
          <Clapperboard className="mx-auto size-12 text-primary" />
          <h1 className="mt-4 font-display text-6xl tracking-wide text-foreground">Daily Reel</h1>
          <p className="mt-3 text-muted-foreground">
            Drop today's idea. Get 48 posts that sound like you, scheduled from 12 PM to 12 AM IST. Nothing goes out until you approve it.
          </p>
          {error && <p className="mt-4 text-sm text-destructive">Sign-in didn't finish. Please try again.</p>}
          <Button
            size="lg"
            className="mt-6"
            onClick={async () => {
              const { error } = await lovable.auth.signIn({ callbackURL: "/", errorCallbackURL: "/", locale: "en" });
              if (!error) router.invalidate();
            }}
          >
            Sign in
          </Button>
        </div>
      </main>
    );
  }
  return <Dashboard user={session.user} />;
}
