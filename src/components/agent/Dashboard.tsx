import { useState } from "react";
import { useRouter } from "@tanstack/react-router";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Clapperboard, LogOut, UserCog } from "lucide-react";
import { lovable } from "@/integrations/lovable-client";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getDashboard, resumeAgent } from "@/lib/agent.functions";
import { istToday } from "@/lib/schedule";
import { TodayPanel } from "./TodayPanel";
import { ReferencesPanel } from "./ReferencesPanel";
import { HistoryPanel } from "./HistoryPanel";
import { EnginePanel } from "./EnginePanel";
import { MemoryPanel } from "./MemoryPanel";

type User = { name?: string | null; email?: string | null; image?: string | null };

export function Dashboard({ user }: { user: User }) {
  const router = useRouter();
  const [day, setDay] = useState(istToday());
  const fetchDash = useServerFn(getDashboard);
  const resume = useServerFn(resumeAgent);
  const qc = useQueryClient();
  const dash = useQuery({ queryKey: ["dashboard", day], queryFn: () => fetchDash({ data: { day } }) });
  const resumeM = useMutation({ mutationFn: () => resume(), onSuccess: () => qc.invalidateQueries({ queryKey: ["dashboard"] }) });

  return (
    <div className="min-h-screen">
      <header className="border-b border-border">
        <div className="mx-auto grid max-w-5xl grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3">
          <div className="flex min-w-0 items-center gap-2">
            <Clapperboard className="size-6 shrink-0 text-primary" />
            <span className="truncate font-display text-3xl tracking-wide">Daily Reel</span>
          </div>
          <div className="flex items-center gap-2">
            {user.image ? <img src={user.image} alt="" className="size-7 rounded-full" /> : null}
            <span className="hidden max-w-48 truncate text-sm text-muted-foreground sm:inline">{user.name || user.email}</span>
            <Button variant="ghost" size="sm" onClick={() => lovable.auth.openAccount({ locale: "en" })}>
              <UserCog /> <span className="hidden sm:inline">Manage account</span>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={async () => {
                const { error } = await lovable.auth.signOut({ callbackURL: "/" });
                if (!error) router.invalidate();
              }}
            >
              <LogOut /> <span className="hidden sm:inline">Sign out</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6">
        {dash.isError && <p className="rounded-md border border-destructive p-4 text-destructive">{(dash.error as Error).message}</p>}
        {dash.data?.pausedReason && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-md border border-destructive/60 bg-destructive/10 p-3 text-sm">
            <span>Posting is paused because X refused a post: {dash.data.pausedReason}</span>
            <Button size="sm" variant="outline" onClick={() => resumeM.mutate()} disabled={resumeM.isPending}>Resume posting</Button>
          </div>
        )}
        {dash.data && !dash.data.xReady && (
          <div className="mb-4 rounded-md border border-primary/50 bg-primary/10 p-3 text-sm">
            Your X keys aren't connected yet, so approved posts won't go out. You can still draft and review.
          </div>
        )}
        <Tabs defaultValue="today">
          <TabsList className="h-auto flex-wrap">
            <TabsTrigger value="today">Today's reel</TabsTrigger>
            <TabsTrigger value="references">Reference posts</TabsTrigger>
            <TabsTrigger value="history">History</TabsTrigger>
            <TabsTrigger value="memory">Memory</TabsTrigger>
            <TabsTrigger value="engine">AI engine</TabsTrigger>
          </TabsList>
          <TabsContent value="today">
            <TodayPanel day={day} setDay={setDay} data={dash.data} loading={dash.isLoading} />
          </TabsContent>
          <TabsContent value="references">
            <ReferencesPanel categories={dash.data?.categories ?? []} />
          </TabsContent>
          <TabsContent value="history">
            <HistoryPanel />
          </TabsContent>
          <TabsContent value="memory">
            <MemoryPanel />
          </TabsContent>
          <TabsContent value="engine">
            <EnginePanel />
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
