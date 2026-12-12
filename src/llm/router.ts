export type LlmProvider = 'mozilla-otari' | 'openrouter' | 'openai' | 'groq' | 'ollama-local' | 'offline';

export interface LlmConfig {
  provider: LlmProvider;
  apiKey: string;
  model: string;
  baseUrl: string;
}

export const PROVIDER_PRESETS: Record<LlmProvider, { label: string; baseUrl: string; defaultModel: string; note: string }> = {
  'mozilla-otari': {
    label: 'Mozilla Otari (Recommended)',
    baseUrl: 'https://api.otari.ai/api/v1',
    defaultModel: 'gpt-4o-mini',
    note: 'Open-source LLM router by Mozilla.ai (OpenAI-compatible endpoint).'
  },
  openrouter: {
    label: 'OpenRouter',
    baseUrl: 'https://openrouter.ai/api/v1',
    defaultModel: 'openai/gpt-4o-mini',
    note: 'Multi-model BYOK router.'
  },
  openai: {
    label: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
    defaultModel: 'gpt-4o-mini',
    note: 'Direct OpenAI API.'
  },
  groq: {
    label: 'Groq',
    baseUrl: 'https://api.groq.com/openai/v1',
    defaultModel: 'llama-3.3-70b-versatile',
    note: 'Ultra-fast inference.'
  },
  'ollama-local': {
    label: 'Ollama (Localhost)',
    baseUrl: 'http://localhost:11434/v1',
    defaultModel: 'llama3.2',
    note: '100% local inference without cloud keys.'
  },
  offline: {
    label: 'AWTI Free Demo (7 free turns/day)',
    baseUrl: '/api/demo-chat',
    defaultModel: 'demo-default',
    note: 'Includes 7 free demo turns per day (no API key required). Switch to Mozilla Otari, OpenAI, OpenRouter, or Groq for unlimited BYOK.'
  }
};

const STORAGE_KEY = 'awti_llm_config_v1';
const DEMO_TURNS_KEY = 'awti_demo_turns_used_v1';
export const MAX_FREE_DEMO_TURNS = 7;

export function getDemoTurnsUsed(): number {
  try {
    return Number(localStorage.getItem(DEMO_TURNS_KEY) || '0');
  } catch {
    return 0;
  }
}

export function incrementDemoTurnsUsed(): number {
  const next = getDemoTurnsUsed() + 1;
  try {
    localStorage.setItem(DEMO_TURNS_KEY, String(next));
  } catch {
    // ignore
  }
  return next;
}

export async function callDemoProxy(
  messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>
): Promise<string> {
  if (getDemoTurnsUsed() >= MAX_FREE_DEMO_TURNS) {
    throw new Error('DEMO_LIMIT_REACHED');
  }

  const res = await fetch('/api/demo-chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages })
  });

  if (res.status === 429) {
    throw new Error('DEMO_LIMIT_REACHED');
  }
  if (!res.ok) {
    throw new Error(`DEMO_UNAVAILABLE_${res.status}`);
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = data.choices?.[0]?.message?.content?.trim();
  if (!content) throw new Error('DEMO_EMPTY_RESPONSE');
  incrementDemoTurnsUsed();
  return content;
}

export function loadLlmConfig(): LlmConfig {
  try {
    // Always purge any legacy localStorage key so keys never persist across browser restarts
    localStorage.removeItem(STORAGE_KEY);
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as LlmConfig;
  } catch {
    // ignore storage errors
  }
  return {
    provider: 'offline',
    apiKey: '',
    model: PROVIDER_PRESETS['mozilla-otari'].defaultModel,
    baseUrl: PROVIDER_PRESETS['mozilla-otari'].baseUrl
  };
}

export function saveLlmConfig(config: LlmConfig): void {
  try {
    // Store in sessionStorage so API keys are automatically wiped when the tab closes
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(config));
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

export async function callLlmRouter(
  config: LlmConfig,
  messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>
): Promise<string> {
  if (config.provider === 'offline' || (!config.apiKey && config.provider !== 'ollama-local')) {
    throw new Error('OFFLINE_MODE');
  }

  const endpoint = `${config.baseUrl.replace(/\/+$/, '')}/chat/completions`;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json'
  };
  if (config.apiKey) {
    headers['Authorization'] = `Bearer ${config.apiKey}`;
  }

  const res = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model: config.model,
      messages,
      temperature: 0.2
    })
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`LLM Router error (${res.status}): ${errText.slice(0, 180)}`);
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  return data.choices?.[0]?.message?.content?.trim() || 'No response content returned.';
}
