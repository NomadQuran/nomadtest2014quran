import React, { useEffect, useState } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Check, ExternalLink, KeyRound, Loader2, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { useProfile } from '@/context/ProfileContext';
import {
  AI_PROVIDERS,
  clearLocalAiKey,
  maskKey,
  readLocalAiKey,
  removeAiKeyFromAccount,
  resolveAiKey,
  saveAiKeyToAccount,
  writeLocalAiKey,
  type AiProvider,
  type StoredAiKey,
} from '@/lib/ai/userAiKey';
import { listAiModels, testAiKey } from '@/lib/ai/recitationCheck';

/**
 * Lets a learner connect their own AI provider for recitation feedback. The app
 * itself never uses a built-in AI for this — every check runs on their key and
 * their billing.
 */
const MyAiKeySection: React.FC = () => {
  const { user } = useProfile();
  const [saved, setSaved] = useState<StoredAiKey | null>(null);
  const [provider, setProvider] = useState<AiProvider>('google');
  const [model, setModel] = useState(AI_PROVIDERS.google.models[0]!.id);
  const [keyInput, setKeyInput] = useState('');
  const [syncToAccount, setSyncToAccount] = useState(false);
  const [busy, setBusy] = useState(false);
  const [liveModels, setLiveModels] = useState<{ id: string; label: string }[] | null>(null);
  const [loadingModels, setLoadingModels] = useState(false);

  useEffect(() => {
    void resolveAiKey(user?.id).then((existing) => {
      if (!existing) return;
      setSaved(existing);
      setProvider(existing.provider);
      setModel(existing.model);
      setSyncToAccount(existing.synced);
      void refreshModels(existing);
    });
  }, [user?.id]);

  const info = AI_PROVIDERS[provider];

  /** Ask the provider which models the key can use — the catalogue differs per account. */
  const refreshModels = async (candidate?: StoredAiKey) => {
    const source = candidate ?? saved;
    if (!source) return;
    setLoadingModels(true);
    try {
      const models = await listAiModels(source);
      setLiveModels(models);
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setLoadingModels(false);
    }
  };

  const modelChoices = liveModels?.length
    ? liveModels.map((m) => ({
        id: m.id,
        label: m.label || m.id,
        note: info.models.find((known) => known.id === m.id)?.note ?? m.id,
      }))
    : info.models;

  const selectProvider = (next: AiProvider) => {
    setProvider(next);
    setModel(AI_PROVIDERS[next].models[0]!.id);
  };

  const handleSave = async () => {
    const key = keyInput.trim();
    if (!key) {
      toast.error('Paste your API key first');
      return;
    }
    setBusy(true);
    const candidate: StoredAiKey = { provider, model, key, synced: syncToAccount };
    try {
      await testAiKey(candidate);
      writeLocalAiKey(candidate);
      if (syncToAccount && user?.id) await saveAiKeyToAccount(user.id, candidate);
      setSaved(candidate);
      setKeyInput('');
      toast.success('Key verified and saved');
      void refreshModels(candidate);
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleRecheck = async () => {
    if (!saved) return;
    setBusy(true);
    try {
      await testAiKey({ ...saved, model });
      toast.success('Your key is working');
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleModelChange = (nextModel: string) => {
    setModel(nextModel);
    const current = readLocalAiKey();
    if (!current) return;
    const updated = { ...current, model: nextModel };
    writeLocalAiKey(updated);
    setSaved(updated);
    if (updated.synced && user?.id) void saveAiKeyToAccount(user.id, updated);
  };

  const handleRemove = async () => {
    clearLocalAiKey();
    if (user?.id) await removeAiKeyFromAccount(user.id).catch(() => undefined);
    setSaved(null);
    setKeyInput('');
    toast.success('Key removed from this app');
  };

  const handleSyncToggle = async (checked: boolean) => {
    setSyncToAccount(checked);
    if (!saved || !user?.id) return;
    const updated = { ...saved, synced: checked };
    writeLocalAiKey(updated);
    setSaved(updated);
    if (checked) await saveAiKeyToAccount(user.id, updated).catch(() => toast.error('Could not sync the key'));
    else await removeAiKeyFromAccount(user.id).catch(() => undefined);
  };

  return (
    <Card className="card-frosted p-4 space-y-4">
      <div className="flex items-start gap-3">
        <KeyRound className="w-5 h-5 text-primary mt-0.5 shrink-0" />
        <div className="space-y-1">
          <h3 className="text-sm font-semibold text-foreground">My AI key</h3>
          <p className="text-[11px] text-muted-foreground leading-relaxed">
            Recitation feedback runs on your own AI account. Paste a key below and your recordings
            are sent through your provider — billed to you, never to this app. You can remove it at
            any time. Without a key, recording still works for listening back to yourself.
          </p>
        </div>
      </div>

      {saved ? (
        <div className="rounded-xl border border-primary/30 bg-primary/5 p-3 space-y-1">
          <div className="flex items-center gap-2 text-xs font-medium text-foreground">
            <Check className="w-3.5 h-3.5 text-primary" />
            {AI_PROVIDERS[saved.provider].label} connected
          </div>
          <p className="text-[11px] text-muted-foreground">Key {maskKey(saved.key)}</p>
          <p className="text-[11px] text-muted-foreground">
            Model{' '}
            <span className="text-foreground font-medium">
              {AI_PROVIDERS[saved.provider].models.find((m) => m.id === saved.model)?.label ?? saved.model}
            </span>
          </p>
        </div>
      ) : null}

      <div className="space-y-2">
        <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide">Provider</p>
        <div className="grid grid-cols-2 gap-2">
          {Object.values(AI_PROVIDERS).map((entry) => (
            <button
              key={entry.id}
              type="button"
              onClick={() => selectProvider(entry.id)}
              className={cn(
                'rounded-xl border p-3 text-left transition-colors',
                provider === entry.id
                  ? 'border-primary bg-primary/10 text-foreground'
                  : 'border-border/60 bg-muted/30 text-muted-foreground',
              )}
            >
              <span className="block text-xs font-semibold">{entry.label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide">Model</p>
          {saved ? (
            <button
              type="button"
              onClick={() => void refreshModels()}
              disabled={loadingModels}
              className="text-[11px] text-primary disabled:opacity-60"
            >
              {loadingModels ? 'Checking…' : 'Refresh list'}
            </button>
          ) : null}
        </div>
        <div className="space-y-2">
          {modelChoices.map((entry) => (
            <button
              key={entry.id}
              type="button"
              onClick={() => handleModelChange(entry.id)}
              className={cn(
                'w-full rounded-xl border p-3 text-left transition-colors',
                model === entry.id ? 'border-primary bg-primary/10' : 'border-border/60 bg-muted/30',
              )}
            >
              <span className="block text-xs font-semibold text-foreground">{entry.label}</span>
              <span className="block text-[11px] text-muted-foreground">{entry.note}</span>
            </button>
          ))}
        </div>
        <div className="space-y-1 pt-1">
          <p className="text-[11px] text-muted-foreground">Or type another model name from your provider</p>
          <Input
            value={modelChoices.some((m) => m.id === model) ? '' : model}
            placeholder={modelChoices[0]?.id ?? info.models[0]!.id}
            onChange={(event) => handleModelChange(event.target.value.trim())}
            autoComplete="off"
            spellCheck={false}
          />
        </div>
      </div>

      <div className="space-y-2">
        <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide">
          {saved ? 'Replace key' : 'API key'}
        </p>
        <Input
          type="password"
          value={keyInput}
          placeholder={info.keyPlaceholder}
          onChange={(event) => setKeyInput(event.target.value)}
          autoComplete="off"
          spellCheck={false}
        />
        <p className="text-[11px] text-muted-foreground">{info.keyHelp}</p>
        <a
          href={info.consoleUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 text-[11px] text-primary"
        >
          Get a key <ExternalLink className="w-3 h-3" />
        </a>
      </div>

      {user ? (
        <div className="flex items-center justify-between gap-3 rounded-xl bg-muted/30 p-3">
          <div>
            <p className="text-xs font-medium text-foreground">Use on my other devices</p>
            <p className="text-[11px] text-muted-foreground">
              Stores the key in your account, encrypted on this device first. Off means this device only.
            </p>
          </div>
          <Switch checked={syncToAccount} onCheckedChange={(checked) => void handleSyncToggle(checked)} />
        </div>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <Button size="sm" onClick={() => void handleSave()} disabled={busy || !keyInput.trim()}>
          {busy ? <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> : null}
          {saved ? 'Replace and test' : 'Save and test key'}
        </Button>
        {saved ? (
          <>
            <Button size="sm" variant="outline" onClick={() => void handleRecheck()} disabled={busy}>
              Test key
            </Button>
            <Button size="sm" variant="ghost" onClick={() => void handleRemove()} disabled={busy}>
              <Trash2 className="w-3.5 h-3.5 mr-1.5" /> Remove
            </Button>
          </>
        ) : null}
      </div>

      <p className="text-[10px] text-muted-foreground leading-relaxed">
        Feedback covers the Hafs reading only. Clear mistakes — a wrong letter, a skipped word, a
        missing bounce — are reliable. Fine points such as the exact length of a hum are guidance,
        not a ruling.
      </p>
    </Card>
  );
};

export default MyAiKeySection;
