import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ExternalLink } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { getHistory } from "@/lib/agent.functions";
import { istTimeLabel } from "@/lib/schedule";

export function HistoryPanel() {
  const fetchHistory = useServerFn(getHistory);
  const q = useQuery({ queryKey: ["history"], queryFn: () => fetchHistory() });
  if (q.isLoading) return <p className="pt-4 text-muted-foreground">Loading…</p>;
  if (!q.data?.length) return <p className="py-10 text-center text-muted-foreground">Nothing has gone out yet.</p>;
  return (
    <ul className="space-y-2 pt-4">
      {q.data.map((d) => (
        <li key={d.id} className="rounded-lg border border-border bg-card p-3 text-sm">
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span>{new Date(d.slot_at).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" })} · {istTimeLabel(d.slot_at)}</span>
            <Badge variant="outline">{d.status}</Badge>
            <span>{d.category_name}</span>
            {d.tweet_id && (
              <a className="inline-flex items-center gap-1 text-primary" href={`https://x.com/i/web/status/${d.tweet_id}`} target="_blank" rel="noreferrer">
                View on X <ExternalLink className="size-3" />
              </a>
            )}
          </div>
          <p className="mt-1 whitespace-pre-wrap">{d.text}</p>
          {d.error && <p className="mt-1 text-xs text-destructive">{d.error}</p>}
        </li>
      ))}
    </ul>
  );
}
