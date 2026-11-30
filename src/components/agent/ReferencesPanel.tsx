import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Pencil, Plus, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { deleteCategory, deletePrompt, saveCategory, savePrompt } from "@/lib/agent.functions";

type Cat = { id: string; name: string; guidance: string; prompts: { id: string; text: string }[] };

function useRefresh() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: ["dashboard"] });
}

export function ReferencesPanel({ categories }: { categories: Cat[] }) {
  const refresh = useRefresh();
  const saveCat = useServerFn(saveCategory);
  const [name, setName] = useState("");
  const addM = useMutation({
    mutationFn: () => saveCat({ data: { name, guidance: "" } }),
    onSuccess: () => { setName(""); refresh(); },
    onError: (e) => toast.error((e as Error).message),
  });
  return (
    <div className="space-y-4 pt-4">
      <p className="text-sm text-muted-foreground">
        Each set gets an equal share of the 48 daily posts. The AI uses these as inspiration and rewrites them in your voice.
      </p>
      {categories.map((c) => <CategoryCard key={c.id} cat={c} />)}
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (name.trim()) addM.mutate(); }}>
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="New set name" aria-label="New set name" />
        <Button type="submit" disabled={!name.trim() || addM.isPending}><Plus /> Add set</Button>
      </form>
    </div>
  );
}

function CategoryCard({ cat }: { cat: Cat }) {
  const refresh = useRefresh();
  const saveCat = useServerFn(saveCategory);
  const delCat = useServerFn(deleteCategory);
  const saveP = useServerFn(savePrompt);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(cat.name);
  const [guidance, setGuidance] = useState(cat.guidance);
  const [newPrompt, setNewPrompt] = useState("");
  const onErr = (e: unknown) => toast.error((e as Error).message);

  const saveM = useMutation({ mutationFn: () => saveCat({ data: { id: cat.id, name, guidance } }), onSuccess: () => { setEditing(false); refresh(); }, onError: onErr });
  const delM = useMutation({ mutationFn: () => delCat({ data: { id: cat.id } }), onSuccess: refresh, onError: onErr });
  const addM = useMutation({ mutationFn: () => saveP({ data: { categoryId: cat.id, text: newPrompt } }), onSuccess: () => { setNewPrompt(""); refresh(); }, onError: onErr });

  return (
    <section className="rounded-lg border border-border bg-card p-4">
      {editing ? (
        <div className="space-y-2">
          <Input value={name} onChange={(e) => setName(e.target.value)} aria-label="Set name" />
          <Textarea value={guidance} onChange={(e) => setGuidance(e.target.value)} rows={2} placeholder="How should posts in this set feel?" aria-label="Set guidance" />
          <div className="flex gap-2">
            <Button size="sm" onClick={() => saveM.mutate()} disabled={!name.trim()}>Save</Button>
            <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>Cancel</Button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
          <div className="min-w-0">
            <h2 className="font-display text-2xl tracking-wide">{cat.name}</h2>
            {cat.guidance && <p className="text-sm text-muted-foreground">{cat.guidance}</p>}
          </div>
          <div className="flex shrink-0">
            <Button size="icon" variant="ghost" aria-label="Edit set" onClick={() => setEditing(true)}><Pencil /></Button>
            <Button size="icon" variant="ghost" aria-label="Delete set" className="text-destructive"
              onClick={() => { if (confirm(`Delete "${cat.name}" and its reference posts?`)) delM.mutate(); }}><Trash2 /></Button>
          </div>
        </div>
      )}
      <ul className="mt-3 space-y-1">
        {cat.prompts.map((p) => <PromptRow key={p.id} prompt={p} categoryId={cat.id} />)}
      </ul>
      <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (newPrompt.trim()) addM.mutate(); }}>
        <Input value={newPrompt} onChange={(e) => setNewPrompt(e.target.value)} placeholder="Add a reference post" aria-label={`Add reference to ${cat.name}`} />
        <Button type="submit" size="sm" variant="secondary" disabled={!newPrompt.trim() || addM.isPending}><Plus /> Add</Button>
      </form>
    </section>
  );
}

function PromptRow({ prompt, categoryId }: { prompt: { id: string; text: string }; categoryId: string }) {
  const refresh = useRefresh();
  const saveP = useServerFn(savePrompt);
  const delP = useServerFn(deletePrompt);
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(prompt.text);
  const saveM = useMutation({ mutationFn: () => saveP({ data: { id: prompt.id, categoryId, text } }), onSuccess: () => { setEditing(false); refresh(); } });
  const delM = useMutation({ mutationFn: () => delP({ data: { id: prompt.id } }), onSuccess: refresh });
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-md px-2 py-1 hover:bg-muted">
      {editing ? (
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (text.trim()) saveM.mutate(); }}>
          <Input value={text} onChange={(e) => setText(e.target.value)} aria-label="Edit reference" autoFocus />
          <Button size="sm" type="submit">Save</Button>
        </form>
      ) : (
        <span className="min-w-0 text-sm">{prompt.text}</span>
      )}
      <div className="flex shrink-0">
        {editing ? (
          <Button size="icon" variant="ghost" aria-label="Cancel" onClick={() => { setText(prompt.text); setEditing(false); }}><X /></Button>
        ) : (
          <Button size="icon" variant="ghost" aria-label="Edit reference" onClick={() => setEditing(true)}><Pencil /></Button>
        )}
        <Button size="icon" variant="ghost" aria-label="Delete reference" className="text-destructive" onClick={() => delM.mutate()}><Trash2 /></Button>
      </div>
    </li>
  );
}
