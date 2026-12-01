import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { KeyRound, PlugZap, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getAiSettings, removeAiKey, saveAiSettings, testAiConnection } from "@/lib/ai.functions";
import { DEFAULT_MODEL, GATEWAY_MODEL, MODEL_OPTIONS, PROVIDERS, isProvider, type Provider } from "@/lib/ai-providers";

export function EnginePanel() {
  const qc = useQueryClient();
  const load = useServerFn(getAiSettings);
  const save = useServerFn(saveAiSettings);
  const test = useServerFn(testAiConnection);
  const drop = useServerFn(removeAiKey);

  const q = useQuery({ queryKey: ["ai-settings"], queryFn: () => load() });

  const [provider, setProvider] = useState<Provider>("gateway");
  const [model, setModel] = useState(DEFAULT_MODEL.gateway);
  const [key, setKey] = useState("");
  const [edited, setEdited] = useState(false);

  useEffect(() => {
    if (!q.data || edited) return;
    if (isProvider(q.data.provider)) {
      setProvider(q.data.provider);
      setModel(q.data.model || DEFAULT_MODEL[q.data.provider]);
    }
  }, [q.data, edited]);

  const pickProvider = (next: Provider) => {
    setEdited(true);
    setProvider(next);
    const stillValid = MODEL_OPTIONS[next].some((m) => m.id === model);
    setModel(stillValid ? model : DEFAULT_MODEL[next]);
  };

  const refresh = () => qc.invalidateQueries({ queryKey: ["ai-settings"] });

  const saveM = useMutation({
    mutationFn: () =>
      save({
        data: {
          provider,
          model: model.trim(),
          ...(key.trim() ? { apiKey: key.trim() } : {}),
        },
      }),
    onSuccess: (r) => {
      if (r.error) toast.error(r.error);
      else toast.success("AI engine saved");
      setKey("");
      setEdited(false);
      refresh();
    },
    onError: (e) => toast.error((e as Error).message),
  });

  const testM = useMutation({
    mutationFn: () => test(),
    onSuccess: (r) => (r.ok ? toast.success(r.message) : toast.error(r.message)),
    onError: (e) => toast.error((e as Error).message),
  });

  const dropM = useMutation({
    mutationFn: () => drop({ data: { provider } }),
    onSuccess: () => {
      toast.success("Key removed");
      setEdited(false);
      refresh();
    },
    onError: (e) => toast.error((e as Error).message),
  });

  const active = q.data;
  const needsKey = PROVIDERS.find((p) => p.id === provider)?.needsKey ?? false;
  const noKeyYet = needsKey && !active?.keyHint;

  return (
    <div className="space-y-6 pt-4">
      <section className="rounded-lg border border-border bg-card p-4">
        <h2 className="font-display text-2xl tracking-wide">AI engine</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Picks which model writes your drafts. Swap the key any time it runs out or expires — nothing else changes.
        </p>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {PROVIDERS.map((p) => {
            const on = provider === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => pickProvider(p.id)}
                aria-pressed={on}
                className={`rounded-md border p-3 text-left transition-colors ${
                  on ? "border-primary bg-primary/10" : "border-border hover:border-primary/50"
                }`}
              >
                <span className="block text-sm font-semibold">{p.label}</span>
                <span className="mt-1 block text-xs text-muted-foreground">{p.blurb}</span>
              </button>
            );
          })}
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          {needsKey ? (
            <div className="space-y-2">
              <Label htmlFor="engine-model">Model</Label>
              <Input
                id="engine-model"
                list="engine-model-options"
                value={model}
                onChange={(e) => {
                  setEdited(true);
                  setModel(e.target.value);
                }}
                placeholder={DEFAULT_MODEL[provider]}
              />
              <datalist id="engine-model-options">
                {MODEL_OPTIONS[provider].map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </datalist>
              <p className="text-xs text-muted-foreground">Pick one from the list or type a newer model name.</p>
            </div>
          ) : (
            <div className="space-y-2">
              <Label>Model</Label>
              <p className="text-sm text-muted-foreground">
                The built-in engine writes with {GATEWAY_MODEL}. Add your own key to pick a model.
              </p>
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="engine-key">{provider === "google" ? "Google API key" : provider === "openai" ? "OpenAI API key" : "API key"}</Label>
            <Input
              id="engine-key"
              type="password"
              value={key}
              onChange={(e) => {
                setEdited(true);
                setKey(e.target.value);
              }}
              placeholder={active?.keyHint ? `Saved ${active.keyHint} — paste a new one to replace` : "Paste your key"}
              disabled={!needsKey}
            />
            {needsKey ? (
              <p className="text-xs text-muted-foreground">
                {active?.keyHint
                  ? `Current key ends ${active.keyHint}. Stored for this app only, never sent back to your browser.`
                  : "No key saved yet — the built-in engine writes your drafts until you add one."}
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">This engine needs no key.</p>
            )}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <Button onClick={() => saveM.mutate()} disabled={saveM.isPending}>
            <KeyRound /> {saveM.isPending ? "Saving…" : "Save engine"}
          </Button>
          <Button variant="outline" onClick={() => testM.mutate()} disabled={testM.isPending}>
            <PlugZap /> {testM.isPending ? "Testing…" : "Test connection"}
          </Button>
          {active?.keyHint && (
            <Button variant="ghost" onClick={() => dropM.mutate()} disabled={dropM.isPending}>
              <Trash2 /> Remove key
            </Button>
          )}
        </div>

        {testM.data && !testM.data.ok && (
          <p className="mt-3 rounded-md border border-destructive/60 bg-destructive/10 p-3 text-sm text-destructive">
            {testM.data.message}
          </p>
        )}
        {testM.data?.ok && (
          <p className="mt-3 rounded-md border border-primary/50 bg-primary/10 p-3 text-sm">{testM.data.message}</p>
        )}
      </section>

      <section className="rounded-lg border border-border bg-card p-4 text-sm">
        <p className="font-semibold">Right now</p>
        <p className="mt-1 text-muted-foreground">
          {active
            ? `Drafts are written by ${PROVIDERS.find((p) => p.id === active.provider)?.label ?? active.provider}${
                active.model ? ` using ${active.model}` : ""
              }${active.keyHint ? `, key ending ${active.keyHint}` : ""}.`
            : "Loading…"}
        </p>
        {noKeyYet && (
          <p className="mt-2 text-muted-foreground">
            No key for this engine yet, so the built-in engine is writing your drafts. Add a key above to switch over.
          </p>
        )}
        <p className="mt-2 text-muted-foreground">
          Whatever engine you pick, nothing reaches X until you approve the post yourself.
        </p>
      </section>
    </div>
  );
}
