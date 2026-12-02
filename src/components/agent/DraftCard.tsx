import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Check, Copy, Loader2, RotateCcw, Trash2, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { deleteDraft, regenerateDraft, updateDraft } from "@/lib/agent.functions";
import { istTimeLabel } from "@/lib/schedule";

type Draft = { id: string; category_name: string; slot_at: string; text: string; status: string; error: string | null };

const statusStyle: Record<string, string> = {
  draft: "border-border text-muted-foreground",
  approved: "border-primary text-primary",
  posting: "border-primary text-primary",
  posted: "border-success text-success",
  failed: "border-destructive text-destructive",
  missed: "border-border text-muted-foreground",
};

export function DraftCard({ draft, day }: { draft: Draft; day: string }) {
  const qc = useQueryClient();
  const [text, setText] = useState(draft.text);
  const [instr, setInstr] = useState("");
  const [showInstr, setShowInstr] = useState(false);
  useEffect(() => setText(draft.text), [draft.text]);
  const upd = useServerFn(updateDraft);
  const regen = useServerFn(regenerateDraft);
  const del = useServerFn(deleteDraft);
  const refresh = () => qc.invalidateQueries({ queryKey: ["dashboard", day] });
  const onErr = (e: unknown) => toast.error((e as Error).message);

  const locked = draft.status === "posted" || draft.status === "posting" || draft.status === "missed";
  const dirty = text.trim() !== draft.text;

  const saveM = useMutation({
    mutationFn: (status?: "draft" | "approved") => upd({ data: { id: draft.id, ...(dirty ? { text: text.trim() } : {}), ...(status ? { status } : {}) } }),
    onSuccess: refresh,
    onError: onErr,
  });
  const regenM = useMutation({
    mutationFn: () => regen({ data: { id: draft.id, ...(instr.trim() ? { instruction: instr.trim() } : {}) } }),
    onSuccess: () => { setInstr(""); setShowInstr(false); refresh(); qc.invalidateQueries({ queryKey: ["memory"] }); },
    onError: onErr,
  });
  const delM = useMutation({ mutationFn: () => del({ data: { id: draft.id } }), onSuccess: refresh, onError: onErr });

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Copied — paste it on X");
    } catch {
      toast.error("Couldn't copy. Select the text and copy it instead.");
    }
  };

  return (
    <article className="rounded-lg border border-border bg-card p-4" data-testid="draft-card">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="font-display text-xl tracking-wide text-primary">{istTimeLabel(draft.slot_at)}</span>
        <Badge variant="secondary">{draft.category_name}</Badge>
        <Badge variant="outline" className={statusStyle[draft.status] ?? ""}>{draft.status}</Badge>
        <Button size="sm" variant="outline" className="ml-auto" onClick={copy} disabled={!text.trim()}>
          <Copy /> Copy
        </Button>
      </div>
      <Textarea
        className="mt-3"
        rows={3}
        value={text}
        disabled={locked}
        onChange={(e) => setText(e.target.value)}
        aria-label={`Post at ${istTimeLabel(draft.slot_at)}`}
      />
      <div className="mt-1 flex justify-between text-xs text-muted-foreground">
        <span className={text.length > 280 ? "text-destructive" : ""}>{text.length}/280</span>
        {draft.error && <span className="text-destructive">{draft.error}</span>}
      </div>
      {showInstr && !locked && (
        <div className="mt-2 flex gap-2">
          <Input value={instr} onChange={(e) => setInstr(e.target.value)} placeholder="What to change — I'll remember it for future posts" />
          <Button size="sm" onClick={() => regenM.mutate()} disabled={regenM.isPending}>
            {regenM.isPending ? <Loader2 className="animate-spin" /> : null} Rewrite
          </Button>
        </div>
      )}
      {!locked && (
        <div className="mt-3 flex flex-wrap gap-2">
          {draft.status !== "approved" ? (
            <Button size="sm" onClick={() => saveM.mutate("approved")} disabled={saveM.isPending || text.length > 280 || !text.trim()}>
              <Check /> {dirty ? "Save & approve" : "Approve"}
            </Button>
          ) : (
            <Button size="sm" variant="outline" onClick={() => saveM.mutate("draft")} disabled={saveM.isPending}>
              <Undo2 /> Back to draft
            </Button>
          )}
          {dirty && (
            <Button size="sm" variant="outline" onClick={() => saveM.mutate(undefined)} disabled={saveM.isPending || text.length > 280 || !text.trim()}>
              Save edit
            </Button>
          )}
          <Button size="sm" variant="ghost" onClick={() => setShowInstr((v) => !v)}>
            <RotateCcw /> Rewrite with AI
          </Button>
          <Button size="sm" variant="ghost" className="text-destructive" onClick={() => delM.mutate()} disabled={delM.isPending}>
            <Trash2 /> Delete
          </Button>
        </div>
      )}
    </article>
  );
}
