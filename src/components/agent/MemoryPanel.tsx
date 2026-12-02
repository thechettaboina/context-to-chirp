import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Brain, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { deleteMemory, listMemory, saveMemory } from "@/lib/agent.functions";

export function MemoryPanel() {
  const qc = useQueryClient();
  const load = useServerFn(listMemory);
  const save = useServerFn(saveMemory);
  const del = useServerFn(deleteMemory);
  const q = useQuery({ queryKey: ["memory"], queryFn: () => load() });
  const [text, setText] = useState("");
  const refresh = () => qc.invalidateQueries({ queryKey: ["memory"] });
  const onError = (e: unknown) => toast.error((e as Error).message);
  const saveM = useMutation({ mutationFn: (d: { id?: string; text?: string; active?: boolean }) => save({ data: d }), onSuccess: () => { setText(""); refresh(); }, onError });
  const delM = useMutation({ mutationFn: (id: string) => del({ data: { id } }), onSuccess: refresh, onError });

  return (
    <section className="mt-4 space-y-4">
      <div className="rounded-lg border border-border bg-card p-4">
        <h2 className="flex items-center gap-2 font-display text-2xl tracking-wide"><Brain className="size-5 text-primary" /> Feedback memory</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Every instruction you give in "Rewrite with AI" is remembered here and applied to all future posts. Switch one off or delete it if it no longer fits.
        </p>
        <form
          className="mt-3 flex gap-2"
          onSubmit={(e) => { e.preventDefault(); if (text.trim()) saveM.mutate({ text: text.trim() }); }}
        >
          <Input value={text} onChange={(e) => setText(e.target.value)} maxLength={500} placeholder="Add one yourself, e.g. never use exclamation marks" />
          <Button type="submit" disabled={!text.trim() || saveM.isPending}><Plus /> Add</Button>
        </form>
      </div>
      {q.data?.length === 0 && <p className="text-sm text-muted-foreground">Nothing remembered yet. Rewrite a draft with an instruction to teach it.</p>}
      <ul className="space-y-2">
        {q.data?.map((m) => (
          <li key={m.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-md border border-border bg-card p-3">
            <span className={`min-w-0 break-words text-sm ${m.active ? "" : "text-muted-foreground line-through"}`}>{m.text}</span>
            <div className="flex shrink-0 items-center gap-2">
              <Switch checked={m.active} onCheckedChange={(v) => saveM.mutate({ id: m.id, active: v })} aria-label={`Use: ${m.text}`} />
              <Button size="icon" variant="ghost" className="text-destructive" onClick={() => delM.mutate(m.id)} aria-label={`Delete: ${m.text}`}><Trash2 /></Button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
