import { useEffect, useState } from 'react';
import { KeyRound, ShieldCheck, Trash2, X } from 'lucide-react';
import { PROVIDER_PRESETS, type LlmConfig, type LlmProvider } from '../llm/router';

interface LlmSettingsModalProps {
  open: boolean;
  config: LlmConfig;
  onSave: (next: LlmConfig) => void;
  onClose: () => void;
}

export function LlmSettingsModal({ open, config, onSave, onClose }: LlmSettingsModalProps) {
  const [draft, setDraft] = useState<LlmConfig>(config);
  // Keep newKeyInput separate so the saved API key is NEVER rendered into the HTML DOM attribute
  const [newKeyInput, setNewKeyInput] = useState('');

  useEffect(() => {
    if (open) {
      setDraft(config);
      setNewKeyInput('');
    }
  }, [open, config]);

  if (!open) return null;

  const hasSavedKey = Boolean(draft.apiKey);
  const maskedHint = hasSavedKey ? `••••${draft.apiKey.slice(-4)}` : '';

  const handleProviderChange = (provider: LlmProvider) => {
    const preset = PROVIDER_PRESETS[provider];
    setDraft({
      ...draft,
      provider,
      baseUrl: preset.baseUrl,
      model: preset.defaultModel
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <div className="flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-cyan-400" />
            <h2 className="text-base font-semibold text-white">LLM Router &amp; BYOK Configuration</h2>
          </div>
          <button onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Provider / Router</label>
            <select
              value={draft.provider}
              onChange={(e) => handleProviderChange(e.target.value as LlmProvider)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-cyan-500 focus:outline-none"
            >
              {(Object.keys(PROVIDER_PRESETS) as LlmProvider[]).map((key) => (
                <option key={key} value={key}>
                  {PROVIDER_PRESETS[key].label}
                </option>
              ))}
            </select>
            <p className="mt-1 text-xs text-slate-400">{PROVIDER_PRESETS[draft.provider].note}</p>
          </div>

          {draft.provider !== 'offline' && (
            <>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">API Base URL</label>
                <input
                  type="text"
                  value={draft.baseUrl}
                  onChange={(e) => setDraft({ ...draft, baseUrl: e.target.value })}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm font-mono text-slate-100 focus:border-cyan-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Model ID</label>
                <input
                  type="text"
                  value={draft.model}
                  onChange={(e) => setDraft({ ...draft, model: e.target.value })}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm font-mono text-slate-100 focus:border-cyan-500 focus:outline-none"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-medium text-slate-300">
                    API Key (session-only · never exposed in DOM)
                  </label>
                  {hasSavedKey && (
                    <button
                      type="button"
                      onClick={() => {
                        const cleared = { ...draft, apiKey: '' };
                        setDraft(cleared);
                        setNewKeyInput('');
                        onSave(cleared);
                      }}
                      className="inline-flex items-center gap-1 text-[11px] text-rose-400 hover:text-rose-300"
                    >
                      <Trash2 className="h-3 w-3" />
                      Clear Saved Key
                    </button>
                  )}
                </div>
                <input
                  type="password"
                  autoComplete="off"
                  placeholder={
                    hasSavedKey
                      ? `Saved in session (${maskedHint}) — paste new key to replace`
                      : 'otari_... or sk-...'
                  }
                  value={newKeyInput}
                  onChange={(e) => setNewKeyInput(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm font-mono text-slate-100 focus:border-cyan-500 focus:outline-none"
                />
                <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-emerald-400/90">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                  Stored only in browser sessionStorage (auto-wiped when tab closes) and never rendered back into HTML.
                </p>
              </div>
            </>
          )}
        </div>

        <div className="mt-6 flex justify-end gap-2">
          <button
            onClick={onClose}
            className="rounded-xl border border-slate-700 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800"
          >
            Cancel
          </button>
          <button
            onClick={() => {
              const finalKey = newKeyInput.trim() ? newKeyInput.trim() : draft.apiKey;
              onSave({ ...draft, apiKey: finalKey });
              setNewKeyInput('');
              onClose();
            }}
            className="rounded-xl bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
          >
            Save Session Config
          </button>
        </div>
      </div>
    </div>
  );
}
