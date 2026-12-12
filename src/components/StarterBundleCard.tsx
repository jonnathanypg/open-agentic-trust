import { ArrowRight, Sparkles } from 'lucide-react';

interface StarterBundleCardProps {
  targetUrl: string;
  onOpenAgentifier?: () => void;
}

export function StarterBundleCard({ targetUrl, onOpenAgentifier }: StarterBundleCardProps) {
  let host = 'example.com';
  try {
    host = new URL(targetUrl).hostname;
  } catch {
    host = 'example.com';
  }

  return (
    <div className="rounded-2xl border border-indigo-500/40 bg-indigo-500/10 p-5 backdrop-blur">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
            <Sparkles className="h-4 w-4 text-indigo-400" />
            Auto-Agentify <span className="font-mono text-indigo-300">{host}</span> to 100/100 (A+) in One Run
          </h3>
          <p className="mt-1 text-xs text-slate-300">
            This site scored 0/100 because it doesn&apos;t publish <code className="text-cyan-300">/agent-manifest.json</code> yet. Use our Zero-Account AI Agentifier (1-line CLI, self-deleting PHP/Node installer, or HTML bridge) to crawl its public &amp; legal pages and install a signed A+ bundle + <code className="text-cyan-300">llms.txt</code>.
          </p>
        </div>
        {onOpenAgentifier && (
          <button
            onClick={onOpenAgentifier}
            className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-indigo-500 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-400"
          >
            Open 1-Run AI Installer
            <ArrowRight className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}
