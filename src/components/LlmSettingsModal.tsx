import { useState } from 'react';
import { KeyRound, X } from 'lucide-react';
import { PROVIDER_PRESETS, type LlmConfig, type LlmProvider } from '../llm/router';

interface LlmSettingsModalProps {
  open: boolean;
  config: LlmConfig;
  onSave: (next: LlmConfig) => void;
  onClose: () => void;
}

export function LlmSettingsModal({ open, config, onSave, onClose }: LlmSettingsModalProps) {
  const [draft, setDraft] = useState<LlmConfig>(config);

  if (!open) return null;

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
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  API Key (stored only in your browser localStorage)
                </label>
                <input
                  type="password"
                  placeholder="otari_... or sk-..."
                  value={draft.apiKey}
                  onChange={(e) => setDraft({ ...draft, apiKey: e.target.value })}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm font-mono text-slate-100 focus:border-cyan-500 focus:outline-none"
                />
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
              onSave(draft);
              onClose();
            }}
            className="rounded-xl bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
          >
            Save Local Config
          </button>
        </div>
      </div>
    </div>
  );
}
