import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { CheckCheck, Loader2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { approveAll, generateDay, saveBrief, type getDashboard } from "@/lib/agent.functions";
import { DraftCard } from "./DraftCard";

type Dash = Awaited<ReturnType<typeof getDashboard>>;

export function TodayPanel({ day, setDay, data, loading }: { day: string; setDay: (d: string) => void; data: Dash | undefined; loading: boolean }) {
  const qc = useQueryClient();
  const [context, setContext] = useState("");
  useEffect(() => setContext(data?.context ?? ""), [data?.context, day]);
  const gen = useServerFn(generateDay);
  const save = useServerFn(saveBrief);
  const approve = useServerFn(approveAll);
  const refresh = () => qc.invalidateQueries({ queryKey: ["dashboard", day] });

  const genM = useMutation({
    mutationFn: () => gen({ data: { day, context } }),
    onSuccess: (r) => {
      if (r.error) toast.error(r.error);
      else if (r.created === 0) toast.message("No time slots left for this day.");
      else toast.success(`${r.created} drafts ready for review`);
      refresh();
    },
    onError: (e) => toast.error((e as Error).message),
  });
  const saveM = useMutation({ mutationFn: () => save({ data: { day, context } }), onSuccess: () => { toast.success("Context saved"); refresh(); } });
  const approveM = useMutation({ mutationFn: () => approve({ data: { day } }), onSuccess: () => { toast.success("All drafts approved"); refresh(); } });

  const drafts = data?.drafts ?? [];
  const counts = drafts.reduce<Record<string, number>>((a, d) => ((a[d.status] = (a[d.status] ?? 0) + 1), a), {});

  return (
    <div className="space-y-6 pt-4">
      <section className="rounded-lg border border-border bg-card p-4">
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_180px]">
          <div className="space-y-2">
            <Label htmlFor="ctx">Today's context</Label>
            <Textarea
              id="ctx"
              rows={4}
              value={context}
              onChange={(e) => setContext(e.target.value)}
              placeholder="What's on your mind today? e.g. shipped dark mode for my app, thinking about pricing, watched Interstellar again"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="day">Day (IST)</Label>
            <Input id="day" type="date" value={day} onChange={(e) => e.target.value && setDay(e.target.value)} />
            <p className="text-xs text-muted-foreground">Posts go out 12 PM – 12 AM IST, 4 every hour.</p>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button onClick={() => genM.mutate()} disabled={genM.isPending}>
            {genM.isPending ? <Loader2 className="animate-spin" /> : <Sparkles />}
            {genM.isPending ? "Writing your posts… (about a minute)" : drafts.length ? "Rewrite all drafts" : "Write today's 48 drafts"}
          </Button>
          <Button variant="outline" onClick={() => saveM.mutate()} disabled={saveM.isPending}>Save context</Button>
          {!!counts["draft"] && (
            <Button variant="secondary" onClick={() => approveM.mutate()} disabled={approveM.isPending}>
              <CheckCheck /> Approve all {counts["draft"]} drafts
            </Button>
          )}
        </div>
        {drafts.length > 0 && (
          <p className="mt-3 text-xs text-muted-foreground">
            {Object.entries(counts).map(([k, v]) => `${v} ${k}`).join(" · ")}
            {" — "}rewriting replaces drafts that haven't been posted yet.
          </p>
        )}
      </section>

      {loading && <p className="text-muted-foreground">Loading…</p>}
      {!loading && drafts.length === 0 && (
        <p className="py-10 text-center text-muted-foreground">No drafts for this day yet. Add your context and hit write.</p>
      )}
      <div className="space-y-3">
        {drafts.map((d) => (
          <DraftCard key={d.id} draft={d} day={day} />
        ))}
      </div>
    </div>
  );
}
