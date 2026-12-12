import { Download, Sparkles } from 'lucide-react';

interface StarterBundleCardProps {
  targetUrl: string;
}

export function StarterBundleCard({ targetUrl }: StarterBundleCardProps) {
  let host = 'example.com';
  try {
    host = new URL(targetUrl).hostname;
  } catch {
    host = 'example.com';
  }
  const slug = host.replace(/[^a-z0-9]+/gi, '_').toLowerCase();

  const starterManifest = {
    spec_version: '0.3',
    brand: host,
    networks: [
      {
        name: `${slug}_assistant`,
        front_man: `${slug}_guide`,
        hocon: `./networks/${slug}.network.json`,
        description: `Browser-native Open Agentic Web assistant for ${host}.`,
        sample_queries: [
          `What services does ${host} offer?`,
          `How can another agent verify ${host}'s capabilities?`
        ]
      }
    ],
    llm_router: {
      byok_router: 'https://api.otari.ai/api/v1',
      mock: false
    },
    peer_policy: {
      mode: 'closed'
    },
    allowed_peers: [`https://${host}`]
  };

  const downloadFile = (filename: string, content: string) => {
    const blob = new Blob([content], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="rounded-2xl border border-indigo-500/40 bg-indigo-500/10 p-5 backdrop-blur">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
            <Sparkles className="h-4 w-4 text-indigo-400" />
            Make <span className="font-mono text-indigo-300">{host}</span> an Open Agentic Website in 60 seconds
          </h3>
          <p className="mt-1 text-xs text-slate-300">
            This site scored 0/100 because it doesn&apos;t publish <code className="text-cyan-300">/agent-manifest.json</code> yet. Download a ready-to-deploy starter manifest pre-configured for {host}:
          </p>
        </div>
        <button
          onClick={() => downloadFile('agent-manifest.json', JSON.stringify(starterManifest, null, 2))}
          className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-indigo-500 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-400"
        >
          <Download className="h-4 w-4" />
          Download Starter Manifest
        </button>
      </div>
    </div>
  );
}
