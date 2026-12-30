import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import JSZip from 'jszip';
import { GoogleGenAI } from '@google/genai';
import { createServer as createViteServer } from 'vite';

const PORT = Number(process.env.PORT || 3000);
const isProd = process.env.NODE_ENV === 'production';

// Ephemeral in-memory bridge token if ROBLOX_BRIDGE_TOKEN is not configured in env
const runtimeBridgeToken =
  process.env.ROBLOX_BRIDGE_TOKEN && process.env.ROBLOX_BRIDGE_TOKEN.trim().length > 0
    ? process.env.ROBLOX_BRIDGE_TOKEN.trim()
    : crypto.randomBytes(18).toString('hex');

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY || '',
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

// --- Lightweight in-memory rate limiter ---
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
function rateLimit(maxPerMin: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const key = `${req.ip || 'local'}:${req.path}`;
    const now = Date.now();
    const bucket = rateBuckets.get(key);
    if (!bucket || now > bucket.resetAt) {
      rateBuckets.set(key, { count: 1, resetAt: now + 60_000 });
      next();
      return;
    }
    if (bucket.count >= maxPerMin) {
      res.status(429).json({ error: 'Too many requests. Please wait a moment and try again.' });
      return;
    }
    bucket.count += 1;
    next();
  };
}

// --- Provider catalog (only real, documented models) ---
type ProviderId =
  | 'gemini'
  | 'openai'
  | 'anthropic'
  | 'groq'
  | 'deepseek'
  | 'openrouter'
  | 'ollama';

interface ModelInfo {
  id: string;
  label: string;
  provider: ProviderId;
  capabilities: string[];
  modality: 'text' | 'image';
  paidTierHint?: boolean;
}

const MODEL_CATALOG: ModelInfo[] = [
  {
    id: 'gemini-helium',
    label: 'Gemini Helium',
    provider: 'gemini',
    capabilities: ['chat', 'luau', 'builder', 'debugger', 'bilingual'],
    modality: 'text',
  },
  {
    id: 'gemini-4-neon',
    label: 'Gemini 4 Neon',
    provider: 'gemini',
    capabilities: ['reasoning', 'coding', 'architecture', 'bilingual'],
    modality: 'text',
    paidTierHint: true,
  },
  {
    id: 'gemini-4-carbon',
    label: 'Gemini 4 Carbon',
    provider: 'gemini',
    capabilities: ['deep-debugging', 'security-review', 'architecture'],
    modality: 'text',
    paidTierHint: true,
  },
  {
    id: 'gemini-3.1-flash-lite-image',
    label: 'Gemini Flash Lite Image',
    provider: 'gemini',
    capabilities: ['image-generation', 'image-editing'],
    modality: 'image',
    paidTierHint: true,
  },
  {
    id: 'gemini-nano-banana-3',
    label: 'Gemini Nano Banana 3',
    provider: 'gemini',
    capabilities: ['image-generation', 'image-editing', 'high-res'],
    modality: 'image',
    paidTierHint: true,
  },
  {
    id: 'gpt-4o-mini',
    label: 'GPT-4o mini',
    provider: 'openai',
    capabilities: ['chat', 'luau', 'bilingual'],
    modality: 'text',
  },
  {
    id: 'gpt-4o',
    label: 'GPT-4o',
    provider: 'openai',
    capabilities: ['reasoning', 'coding', 'architecture', 'bilingual'],
    modality: 'text',
  },
  {
    id: 'gpt-image-1',
    label: 'OpenAI Image 1',
    provider: 'openai',
    capabilities: ['image-generation'],
    modality: 'image',
  },
  {
    id: 'claude-3-5-sonnet-latest',
    label: 'Claude 3.5 Sonnet',
    provider: 'anthropic',
    capabilities: ['chat', 'luau', 'code-review', 'bilingual'],
    modality: 'text',
  },
  {
    id: 'claude-3-5-haiku-latest',
    label: 'Claude 3.5 Haiku',
    provider: 'anthropic',
    capabilities: ['fast', 'chat', 'luau'],
    modality: 'text',
  },
  {
    id: 'llama-3.3-70b-versatile',
    label: 'Llama 3.3 70B (Groq)',
    provider: 'groq',
    capabilities: ['fast', 'chat', 'luau', 'bilingual'],
    modality: 'text',
  },
  {
    id: 'deepseek-chat',
    label: 'DeepSeek Chat',
    provider: 'deepseek',
    capabilities: ['coding', 'reasoning', 'luau', 'bilingual'],
    modality: 'text',
  },
  {
    id: 'openrouter-auto',
    label: 'OpenRouter Custom Model',
    provider: 'openrouter',
    capabilities: ['multi-provider', 'chat', 'luau'],
    modality: 'text',
  },
  {
    id: 'ollama-local',
    label: 'Ollama Local Model',
    provider: 'ollama',
    capabilities: ['local-inference', 'chat'],
    modality: 'text',
  },
];

function isProviderConfigured(provider: ProviderId): boolean {
  switch (provider) {
    case 'gemini':
      return Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 0);
    case 'openai':
      return Boolean(process.env.OPENAI_API_KEY && process.env.OPENAI_API_KEY.trim().length > 0);
    case 'anthropic':
      return Boolean(process.env.ANTHROPIC_API_KEY && process.env.ANTHROPIC_API_KEY.trim().length > 0);
    case 'groq':
      return Boolean(process.env.GROQ_API_KEY && process.env.GROQ_API_KEY.trim().length > 0);
    case 'deepseek':
      return Boolean(process.env.DEEPSEEK_API_KEY && process.env.DEEPSEEK_API_KEY.trim().length > 0);
    case 'openrouter':
      return Boolean(process.env.OPENROUTER_API_KEY && process.env.OPENROUTER_API_KEY.trim().length > 0);
    case 'ollama':
      return Boolean(process.env.OLLAMA_BASE_URL && process.env.OLLAMA_BASE_URL.trim().length > 0);
  }
}

function getProviderHint(provider: ProviderId): string {
  switch (provider) {
    case 'gemini':
      return 'Set GEMINI_API_KEY in Settings > Secrets or server .env.';
    case 'openai':
      return 'Set OPENAI_API_KEY in server environment variables (.env).';
    case 'anthropic':
      return 'Set ANTHROPIC_API_KEY in server environment variables (.env).';
    case 'groq':
      return 'Set GROQ_API_KEY in server environment variables (.env).';
    case 'deepseek':
      return 'Set DEEPSEEK_API_KEY in server environment variables (.env).';
    case 'openrouter':
      return 'Set OPENROUTER_API_KEY (and optional OPENROUTER_MODEL) in server .env.';
    case 'ollama':
      return 'Set OLLAMA_BASE_URL (e.g., http://127.0.0.1:11434) in server .env.';
  }
}

function findModel(modelId: string): ModelInfo | undefined {
  return MODEL_CATALOG.find((m) => m.id === modelId);
}

function getFirstConfiguredTextModel(): string | null {
  const priority = [
    'gemini-helium',
    'gpt-4o-mini',
    'gpt-4o',
    'claude-3-5-sonnet-latest',
    'claude-3-5-haiku-latest',
    'llama-3.3-70b-versatile',
    'deepseek-chat',
    'openrouter-auto',
    'ollama-local',
  ];
  for (const id of priority) {
    const info = findModel(id);
    if (info && isProviderConfigured(info.provider)) return id;
  }
  return null;
}

// --- Mode-specific system prompts ---
function buildSystemInstruction(mode: string, language: string, projectMemory?: string, roleOverride?: string): string {
  const langNote =
    language === 'fa'
      ? 'Respond in clear, natural Persian (Farsi) unless the user asks for English. Keep Luau code identifiers and comments readable and accurate.'
      : 'Respond in the same language the user writes in (English or Persian).';

  const roleLine = roleOverride
    ? `Your assigned Multi-AI role is: ${roleOverride}. Focus strictly on responsibilities of this role.`
    : '';

  const memoryBlock =
    projectMemory && projectMemory.trim().length > 0
      ? `\n\nShared Project Memory (explicitly permitted by user):\n${projectMemory.trim().slice(0, 4000)}`
      : '';

  const modePrompt: Record<string, string> = {
    assistant:
      'You are AARK AI, an independent bilingual AI assistant for Roblox game developers. Give practical, accurate guidance about Roblox services, game architecture, Luau best practices, and creative direction.',
    coder:
      'You are AARK Coder, a senior Roblox Luau engineer. Always separate explanation clearly from clean, runnable Luau code inside ```luau fenced blocks. Specify exactly where each script belongs (ServerScriptService, StarterPlayerScripts, ReplicatedStorage, etc.) and mention key edge cases and Roblox API compatibility.',
    builder:
      'You are AARK Builder, a Roblox environment architect. Convert descriptions into structured part specifications (name, group, size, position, color, material) and clean Luau scripts wrapped with ChangeHistoryService waypoints so one Undo removes everything. Never claim changes were already placed in Roblox Studio.',
    debugger:
      'You are AARK Debugger, a Roblox Luau debugging specialist. Diagnose error messages, identify root causes, compare original vs. corrected code in separate ```luau blocks, and explain why the fix works. Require user confirmation before modifying project files.',
    designer:
      'You are AARK Designer, a Roblox game and world designer. Deliver structured design proposals covering layout, atmosphere/lighting, UI flow, core game loop, progression, and asset concepts.',
  };

  return `${modePrompt[mode] || modePrompt.assistant}\n${roleLine}\n${langNote}${memoryBlock}\nNever fabricate Roblox credentials, login cookies, or fake execution confirmations.`;
}

// --- Unified real provider text runner ---
interface ProviderCallResult {
  text: string;
  model: string;
  provider: ProviderId;
  durationMs: number;
  usage?: { inputTokens?: number; outputTokens?: number; totalTokens?: number };
}

async function runTextProvider(params: {
  modelId: string;
  prompt: string;
  systemInstruction: string;
  history?: Array<{ role: 'user' | 'assistant'; content: string }>;
  roleOverride?: string;
}): Promise<ProviderCallResult> {
  const model = findModel(params.modelId) || MODEL_CATALOG[0];
  if (!isProviderConfigured(model.provider)) {
    throw Object.assign(
      new Error(`Provider "${model.provider}" is not configured on the server. ${getProviderHint(model.provider)}`),
      { statusCode: 503 }
    );
  }

  const start = Date.now();

  if (model.provider === 'gemini') {
    const inputBlocks: Array<{ type: 'user_input' | 'model_output'; content: Array<{ type: 'text'; text: string }> }> = [];
    if (params.history && params.history.length > 0) {
      for (const h of params.history.slice(-10)) {
        inputBlocks.push({
          type: h.role === 'user' ? 'user_input' : 'model_output',
          content: [{ type: 'text', text: String(h.content).slice(0, 6000) }],
        });
      }
    }
    inputBlocks.push({
      type: 'user_input',
      content: [{ type: 'text', text: params.prompt }],
    });

    const interaction = await ai.interactions.create({
      model: model.id,
      input: inputBlocks.length === 1 ? params.prompt : inputBlocks,
      system_instruction: params.systemInstruction,
      store: false,
    });

    const text = interaction.output_text ?? '';
    return {
      text,
      model: model.id,
      provider: 'gemini',
      durationMs: Date.now() - start,
    };
  }

  const runOpenAiCompatible = async (cfg: {
    endpoint: string;
    apiKey: string;
    modelName: string;
    provider: ProviderId;
    extraHeaders?: Record<string, string>;
  }): Promise<ProviderCallResult> => {
    const messages = [
      { role: 'system', content: params.systemInstruction },
      ...(params.history || []).slice(-10).map((h) => ({ role: h.role, content: String(h.content).slice(0, 6000) })),
      { role: 'user', content: params.prompt },
    ];
    const resp = await fetch(cfg.endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cfg.apiKey}`,
        ...(cfg.extraHeaders || {}),
      },
      body: JSON.stringify({ model: cfg.modelName, messages }),
    });
    const data = (await resp.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
      usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
      error?: { message?: string };
    };
    if (!resp.ok) {
      throw Object.assign(new Error(data.error?.message || `${cfg.provider} returned HTTP ${resp.status}`), {
        statusCode: resp.status,
      });
    }
    return {
      text: data.choices?.[0]?.message?.content || '',
      model: cfg.modelName,
      provider: cfg.provider,
      durationMs: Date.now() - start,
      usage: data.usage
        ? {
            inputTokens: data.usage.prompt_tokens,
            outputTokens: data.usage.completion_tokens,
            totalTokens: data.usage.total_tokens,
          }
        : undefined,
    };
  };

  if (model.provider === 'openai') {
    return runOpenAiCompatible({
      endpoint: 'https://api.openai.com/v1/chat/completions',
      apiKey: process.env.OPENAI_API_KEY || '',
      modelName: model.id,
      provider: 'openai',
    });
  }

  if (model.provider === 'groq') {
    return runOpenAiCompatible({
      endpoint: 'https://api.groq.com/openai/v1/chat/completions',
      apiKey: process.env.GROQ_API_KEY || '',
      modelName: model.id,
      provider: 'groq',
    });
  }

  if (model.provider === 'deepseek') {
    return runOpenAiCompatible({
      endpoint: 'https://api.deepseek.com/chat/completions',
      apiKey: process.env.DEEPSEEK_API_KEY || '',
      modelName: model.id,
      provider: 'deepseek',
    });
  }

  if (model.provider === 'openrouter') {
    return runOpenAiCompatible({
      endpoint: 'https://openrouter.ai/api/v1/chat/completions',
      apiKey: process.env.OPENROUTER_API_KEY || '',
      modelName: process.env.OPENROUTER_MODEL || 'meta-llama/llama-3.3-70b-instruct',
      provider: 'openrouter',
      extraHeaders: {
        'X-Title': 'AARK AI',
      },
    });
  }

  if (model.provider === 'anthropic') {
    const messages = [
      ...(params.history || []).slice(-10).map((h) => ({ role: h.role, content: String(h.content).slice(0, 6000) })),
      { role: 'user', content: params.prompt },
    ];
    const resp = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY || '',
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: model.id,
        max_tokens: 2048,
        system: params.systemInstruction,
        messages,
      }),
    });
    const data = (await resp.json()) as {
      content?: Array<{ type: string; text?: string }>;
      usage?: { input_tokens?: number; output_tokens?: number };
      error?: { message?: string };
    };
    if (!resp.ok) {
      throw Object.assign(new Error(data.error?.message || `Anthropic returned HTTP ${resp.status}`), {
        statusCode: resp.status,
      });
    }
    const text = (data.content || [])
      .filter((c) => c.type === 'text' && c.text)
      .map((c) => c.text)
      .join('');
    return {
      text,
      model: model.id,
      provider: 'anthropic',
      durationMs: Date.now() - start,
      usage: data.usage
        ? {
            inputTokens: data.usage.input_tokens,
            outputTokens: data.usage.output_tokens,
            totalTokens: (data.usage.input_tokens || 0) + (data.usage.output_tokens || 0),
          }
        : undefined,
    };
  }

  // Ollama (uses server-configured OLLAMA_BASE_URL only)
  const baseUrl = (process.env.OLLAMA_BASE_URL || '').replace(/\/+$/, '');
  const resp = await fetch(`${baseUrl}/api/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: process.env.OLLAMA_MODEL || 'llama3.2',
      system: params.systemInstruction,
      prompt: params.prompt,
      stream: false,
    }),
  });
  const data = (await resp.json()) as { response?: string; error?: string };
  if (!resp.ok) {
    throw Object.assign(new Error(data.error || `Ollama returned HTTP ${resp.status}`), {
      statusCode: resp.status,
    });
  }
  return {
    text: data.response || '',
    model: process.env.OLLAMA_MODEL || 'ollama-local',
    provider: 'ollama',
    durationMs: Date.now() - start,
  };
}

function formatUpstreamError(err: unknown): { status: number; message: string } {
  const e = err as { statusCode?: number; status?: number; message?: string };
  const rawMessage = e?.message || 'Unexpected AI provider error.';
  const status = e?.statusCode || e?.status || 500;

  if (/RESOURCE_EXHAUSTED|429|quota/i.test(rawMessage)) {
    return {
      status: 429,
      message: 'Quota exceeded or this model requires a billing-enabled API key. Check Settings > Secrets.',
    };
  }
  if (/API_KEY_INVALID|PERMISSION_DENIED|401|403/i.test(rawMessage)) {
    return {
      status: 403,
      message: 'Provider authentication failed. Verify the server API key in Settings > Secrets.',
    };
  }
  return { status: status >= 400 && status < 600 ? status : 500, message: rawMessage };
}

// --- Roblox Studio Bridge in-memory queue (token-authenticated plugin endpoint) ---
interface BridgeJob {
  id: string;
  kind: 'script' | 'blueprint';
  title: string;
  luauCode: string;
  targetService: string;
  createdAt: string;
  status: 'pending' | 'delivered' | 'executed' | 'failed';
  report?: string;
}

const bridgeState = {
  lastHeartbeatAt: 0,
  studioPlaceName: '',
  jobs: [] as BridgeJob[],
};

function requireBridgeToken(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization || '';
  const supplied = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const a = Buffer.from(supplied);
  const b = Buffer.from(runtimeBridgeToken);
  if (!supplied || a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    res.status(401).json({ error: 'Invalid or missing Roblox Studio Bridge bearer token.' });
    return;
  }
  next();
}

async function createApp() {
  const app = express();
  app.set('trust proxy', 1);

  // Security headers
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use(express.json({ limit: '12mb' }));

  // --- Provider Hub endpoints ---
  app.get('/api/providers/status', (_req, res) => {
    const providers: Array<{
      id: ProviderId;
      name: string;
      configured: boolean;
      setupHint: string;
      models: ModelInfo[];
    }> = [
      {
        id: 'gemini',
        name: 'Google Gemini',
        configured: isProviderConfigured('gemini'),
        setupHint: getProviderHint('gemini'),
        models: MODEL_CATALOG.filter((m) => m.provider === 'gemini'),
      },
      {
        id: 'openai',
        name: 'OpenAI',
        configured: isProviderConfigured('openai'),
        setupHint: getProviderHint('openai'),
        models: MODEL_CATALOG.filter((m) => m.provider === 'openai'),
      },
      {
        id: 'anthropic',
        name: 'Anthropic Claude',
        configured: isProviderConfigured('anthropic'),
        setupHint: getProviderHint('anthropic'),
        models: MODEL_CATALOG.filter((m) => m.provider === 'anthropic'),
      },
      {
        id: 'groq',
        name: 'Groq (Llama 3.3)',
        configured: isProviderConfigured('groq'),
        setupHint: getProviderHint('groq'),
        models: MODEL_CATALOG.filter((m) => m.provider === 'groq'),
      },
      {
        id: 'deepseek',
        name: 'DeepSeek',
        configured: isProviderConfigured('deepseek'),
        setupHint: getProviderHint('deepseek'),
        models: MODEL_CATALOG.filter((m) => m.provider === 'deepseek'),
      },
      {
        id: 'openrouter',
        name: 'OpenRouter',
        configured: isProviderConfigured('openrouter'),
        setupHint: getProviderHint('openrouter'),
        models: MODEL_CATALOG.filter((m) => m.provider === 'openrouter'),
      },
      {
        id: 'ollama',
        name: 'Ollama (Local)',
        configured: isProviderConfigured('ollama'),
        setupHint: getProviderHint('ollama'),
        models: MODEL_CATALOG.filter((m) => m.provider === 'ollama'),
      },
    ];
    res.json({ providers, updatedAt: new Date().toISOString() });
  });

  app.post('/api/providers/test', rateLimit(15), async (req, res) => {
    const provider = String(req.body?.provider || '') as ProviderId;
    if (!['gemini', 'openai', 'anthropic', 'groq', 'deepseek', 'openrouter', 'ollama'].includes(provider)) {
      res.status(400).json({ ok: false, error: 'Unsupported provider.' });
      return;
    }
    if (!isProviderConfigured(provider)) {
      res.status(503).json({ ok: false, error: `Not configured. ${getProviderHint(provider)}` });
      return;
    }
    const start = Date.now();
    try {
      if (provider === 'gemini') {
        const result = await ai.interactions.create({
          model: 'gemini-helium',
          input: 'Reply with the single word OK.',
          store: false,
        });
        res.json({
          ok: true,
          latencyMs: Date.now() - start,
          message: `Connected (${(result.output_text || 'OK').trim().slice(0, 40)})`,
        });
        return;
      }
      if (provider === 'openai') {
        const r = await fetch('https://api.openai.com/v1/models', {
          headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
        });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        res.json({ ok: true, latencyMs: Date.now() - start, message: 'OpenAI API reachable.' });
        return;
      }
      if (provider === 'groq') {
        const r = await fetch('https://api.groq.com/openai/v1/models', {
          headers: { Authorization: `Bearer ${process.env.GROQ_API_KEY}` },
        });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        res.json({ ok: true, latencyMs: Date.now() - start, message: 'Groq API reachable.' });
        return;
      }
      if (provider === 'deepseek') {
        const r = await fetch('https://api.deepseek.com/models', {
          headers: { Authorization: `Bearer ${process.env.DEEPSEEK_API_KEY}` },
        });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        res.json({ ok: true, latencyMs: Date.now() - start, message: 'DeepSeek API reachable.' });
        return;
      }
      if (provider === 'openrouter') {
        const r = await fetch('https://openrouter.ai/api/v1/models', {
          headers: { Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}` },
        });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        res.json({ ok: true, latencyMs: Date.now() - start, message: 'OpenRouter API reachable.' });
        return;
      }
      if (provider === 'anthropic') {
        res.json({
          ok: true,
          latencyMs: Date.now() - start,
          message: 'Anthropic key is present on the server. Send a chat request to verify model quota.',
        });
        return;
      }
      const baseUrl = (process.env.OLLAMA_BASE_URL || '').replace(/\/+$/, '');
      const r = await fetch(`${baseUrl}/api/tags`);
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      res.json({ ok: true, latencyMs: Date.now() - start, message: 'Ollama endpoint reachable.' });
    } catch (err) {
      const formatted = formatUpstreamError(err);
      res.status(formatted.status).json({ ok: false, error: formatted.message });
    }
  });

  // --- Core Chat / Coder / Builder / Debugger / Designer ---
  app.post('/api/ai/chat', rateLimit(30), async (req, res) => {
    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
    const mode = typeof req.body?.mode === 'string' ? req.body.mode : 'assistant';
    const modelId = typeof req.body?.model === 'string' ? req.body.model : 'gemini-helium';
    const language = req.body?.language === 'fa' ? 'fa' : 'en';
    const projectMemory = typeof req.body?.projectMemory === 'string' ? req.body.projectMemory : '';
    const history = Array.isArray(req.body?.history) ? req.body.history : [];

    if (!prompt || prompt.length > 12000) {
      res.status(400).json({ error: 'Prompt must be between 1 and 12,000 characters.' });
      return;
    }

    try {
      const result = await runTextProvider({
        modelId,
        prompt,
        history,
        systemInstruction: buildSystemInstruction(mode, language, projectMemory),
      });
      res.json(result);
    } catch (err) {
      const formatted = formatUpstreamError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // --- Structured Builder Blueprint Generation ---
  app.post('/api/ai/builder', rateLimit(15), async (req, res) => {
    const description = typeof req.body?.description === 'string' ? req.body.description.trim() : '';
    const language = req.body?.language === 'fa' ? 'fa' : 'en';
    if (!description || description.length > 2000) {
      res.status(400).json({ error: 'Please provide a build description (max 2,000 characters).' });
      return;
    }
    if (!isProviderConfigured('gemini')) {
      res.status(503).json({ error: `Gemini is not configured. ${getProviderHint('gemini')}` });
      return;
    }

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: `Design a clean, compact Roblox Studio build blueprint (between 8 and 24 parts) for: "${description}". Keep coordinates centered around (0, 0, 0) in studs with Y >= 0 above ground. Use realistic hex colors and valid Roblox Enum.Material names (SmoothPlastic, WoodPlanks, Cobblestone, Grass, Slate, Brick, Neon, Glass, Sand, Metal). Respond in JSON only. Title/description language: ${language === 'fa' ? 'Persian' : 'English'}.`,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              name: { type: 'string' },
              description: { type: 'string' },
              parts: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    id: { type: 'string' },
                    name: { type: 'string' },
                    group: { type: 'string' },
                    material: { type: 'string' },
                    color: { type: 'string' },
                    position: {
                      type: 'array',
                      items: { type: 'number' },
                    },
                    size: {
                      type: 'array',
                      items: { type: 'number' },
                    },
                  },
                  required: ['id', 'name', 'group', 'material', 'color', 'position', 'size'],
                },
              },
            },
            required: ['name', 'description', 'parts'],
          },
        },
      });

      const parsed = JSON.parse((interaction.output_text || '{}').trim());
      if (!parsed || !Array.isArray(parsed.parts) || parsed.parts.length === 0) {
        res.status(502).json({ error: 'Model returned an empty blueprint. Try clarifying dimensions or theme.' });
        return;
      }
      res.json({
        id: `gen-${Date.now()}`,
        name: String(parsed.name || 'Generated Build').slice(0, 120),
        description: String(parsed.description || description).slice(0, 600),
        parts: parsed.parts.slice(0, 48).map((p: Record<string, unknown>, idx: number) => ({
          id: String(p.id || `p-${idx + 1}`),
          name: String(p.name || `Part_${idx + 1}`).slice(0, 60),
          group: String(p.group || 'Main').slice(0, 40),
          material: String(p.material || 'SmoothPlastic').slice(0, 40),
          color: /^#[0-9a-fA-F]{6}$/.test(String(p.color)) ? String(p.color) : '#9ca3af',
          position: Array.isArray(p.position) && p.position.length === 3 ? p.position.map(Number) : [0, 2, 0],
          size: Array.isArray(p.size) && p.size.length === 3 ? p.size.map((n) => Math.max(0.5, Number(n) || 2)) : [4, 2, 4],
        })),
      });
    } catch (err) {
      const formatted = formatUpstreamError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // --- Image Studio: Real Generation & Editing ---
  app.post('/api/images/generate', rateLimit(10), async (req, res) => {
    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
    const modelId = typeof req.body?.model === 'string' ? req.body.model : 'gemini-3.1-flash-lite-image';
    const aspectRatio = ['1:1', '16:9', '9:16', '4:3', '3:4'].includes(req.body?.aspectRatio)
      ? req.body.aspectRatio
      : '1:1';
    const imageSize = ['1K', '2K', '4K'].includes(req.body?.imageSize) ? req.body.imageSize : '1K';
    const category = typeof req.body?.category === 'string' ? req.body.category.slice(0, 60) : 'Roblox Environment';

    if (!prompt || prompt.length > 2000) {
      res.status(400).json({ error: 'Prompt must be between 1 and 2,000 characters.' });
      return;
    }

    const model = findModel(modelId);
    if (!model || model.modality !== 'image') {
      res.status(400).json({ error: 'Selected model does not support image generation.' });
      return;
    }
    if (!isProviderConfigured(model.provider)) {
      res.status(503).json({ error: `Provider "${model.provider}" is not configured. ${getProviderHint(model.provider)}` });
      return;
    }

    const enrichedPrompt = `${category}: ${prompt}`;
    try {
      if (model.provider === 'gemini') {
        const format: Record<string, unknown> = { type: 'image', aspect_ratio: aspectRatio };
        if (model.id === 'gemini-nano-banana-3') {
          format.image_size = imageSize;
        }
        const interaction = await ai.interactions.create({
          model: model.id,
          input: enrichedPrompt,
          response_format: format as unknown as { type: 'image'; aspect_ratio: string },
          store: false,
        });
        const img = interaction.output_image;
        if (!img?.data) {
          res.status(502).json({ error: 'No image data was returned by the model.' });
          return;
        }
        const mimeType = img.mime_type || 'image/png';
        res.json({
          dataUrl: `data:${mimeType};base64,${img.data}`,
          mimeType,
          model: model.id,
          provider: 'gemini',
          aspectRatio,
          category,
          prompt,
        });
        return;
      }

      // OpenAI Image 1
      const sizeMap: Record<string, string> = {
        '1:1': '1024x1024',
        '16:9': '1536x1024',
        '4:3': '1536x1024',
        '9:16': '1024x1536',
        '3:4': '1024x1536',
      };
      const resp = await fetch('https://api.openai.com/v1/images/generations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        },
        body: JSON.stringify({
          model: 'gpt-image-1',
          prompt: enrichedPrompt,
          size: sizeMap[aspectRatio] || '1024x1024',
        }),
      });
      const data = (await resp.json()) as {
        data?: Array<{ b64_json?: string; url?: string }>;
        error?: { message?: string };
      };
      if (!resp.ok || !data.data?.[0]?.b64_json) {
        throw new Error(data.error?.message || `OpenAI image generation failed (HTTP ${resp.status})`);
      }
      res.json({
        dataUrl: `data:image/png;base64,${data.data[0].b64_json}`,
        mimeType: 'image/png',
        model: 'gpt-image-1',
        provider: 'openai',
        aspectRatio,
        category,
        prompt,
      });
    } catch (err) {
      const formatted = formatUpstreamError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/images/edit', rateLimit(10), async (req, res) => {
    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
    const imageBase64 = typeof req.body?.imageBase64 === 'string' ? req.body.imageBase64 : '';
    const mimeType = ['image/png', 'image/jpeg', 'image/webp'].includes(req.body?.mimeType)
      ? req.body.mimeType
      : '';
    const modelId = typeof req.body?.model === 'string' ? req.body.model : 'gemini-3.1-flash-lite-image';

    if (!prompt || prompt.length > 2000) {
      res.status(400).json({ error: 'Editing instruction is required (max 2,000 characters).' });
      return;
    }
    if (!imageBase64 || !mimeType) {
      res.status(400).json({ error: 'Please upload a valid PNG, JPEG, or WebP reference image.' });
      return;
    }
    if (imageBase64.length > 8_000_000) {
      res.status(413).json({ error: 'Reference image is too large. Keep uploads under 5 MB.' });
      return;
    }
    if (!isProviderConfigured('gemini')) {
      res.status(503).json({ error: `Gemini is required for image editing. ${getProviderHint('gemini')}` });
      return;
    }

    try {
      const interaction = await ai.interactions.create({
        model: modelId === 'gemini-nano-banana-3' ? 'gemini-nano-banana-3' : 'gemini-3.1-flash-lite-image',
        input: [
          { type: 'image', data: imageBase64, mime_type: mimeType },
          { type: 'text', text: prompt },
        ],
        response_format: { type: 'image' },
        store: false,
      });
      const edited = interaction.output_image;
      if (!edited?.data) {
        res.status(502).json({ error: 'No edited image was returned by the model.' });
        return;
      }
      const outMime = edited.mime_type || 'image/png';
      res.json({
        dataUrl: `data:${outMime};base64,${edited.data}`,
        mimeType: outMime,
        model: modelId,
        provider: 'gemini',
        prompt,
      });
    } catch (err) {
      const formatted = formatUpstreamError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // --- Multi-AI Workspace: Parallel, Sequential, or Collaborative Team Debate ---
  app.post('/api/multi-ai/run', rateLimit(10), async (req, res) => {
    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
    const language = req.body?.language === 'fa' ? 'fa' : 'en';
    const projectMemory = typeof req.body?.projectMemory === 'string' ? req.body.projectMemory : '';
    const rawMode = String(req.body?.workflowMode || 'parallel');
    const workflowMode: 'parallel' | 'sequential' | 'debate' =
      rawMode === 'sequential' || rawMode === 'debate' ? rawMode : 'parallel';
    const synthesize = Boolean(req.body?.synthesize);
    const participants = Array.isArray(req.body?.participants) ? req.body.participants.slice(0, 5) : [];

    if (!prompt || prompt.length > 8000) {
      res.status(400).json({ error: 'Prompt must be between 1 and 8,000 characters.' });
      return;
    }
    if (participants.length === 0) {
      res.status(400).json({ error: 'Select at least one model participant.' });
      return;
    }

    type ParticipantOut = {
      id: string;
      model: string;
      provider: string;
      role: string;
      status: 'ok' | 'error';
      text?: string;
      error?: string;
      durationMs: number;
      usage?: { inputTokens?: number; outputTokens?: number; totalTokens?: number };
    };

    const runOne = async (
      p: { model: string; role: string },
      customPrompt: string,
      idx: number,
      idPrefix = 'agent',
      roleOverrideLabel?: string
    ): Promise<ParticipantOut> => {
      const modelId = String(p.model || 'gemini-helium');
      const role = String(p.role || 'Main Developer').slice(0, 60);
      const info = findModel(modelId);

      const t0 = Date.now();
      try {
        const result = await runTextProvider({
          modelId,
          prompt: customPrompt,
          systemInstruction: buildSystemInstruction('assistant', language, projectMemory, roleOverrideLabel || role),
        });
        return {
          id: `${idPrefix}-${idx}-${Date.now()}`,
          model: result.model,
          provider: result.provider,
          role,
          status: 'ok',
          text: result.text,
          durationMs: result.durationMs,
          usage: result.usage,
        };
      } catch (err) {
        const formatted = formatUpstreamError(err);
        return {
          id: `${idPrefix}-${idx}-${Date.now()}`,
          model: modelId,
          provider: info?.provider || 'unknown',
          role,
          status: 'error',
          error: formatted.message,
          durationMs: Date.now() - t0,
        };
      }
    };

    const results: ParticipantOut[] = [];
    const critiqueResults: ParticipantOut[] = [];

    if (workflowMode === 'parallel' || workflowMode === 'debate') {
      const settled = await Promise.all(
        participants.map((p: { model: string; role: string }, idx: number) => runOne(p, prompt, idx, 'r1'))
      );
      results.push(...settled);

      if (workflowMode === 'debate') {
        const round1Ok = results.filter((r) => r.status === 'ok' && r.text);
        if (round1Ok.length >= 2) {
          const peerSettled = await Promise.all(
            participants.map((p: { model: string; role: string }, idx: number) => {
              const own = results[idx];
              if (!own || own.status !== 'ok' || !own.text) {
                return Promise.resolve(null);
              }
              const peerDigest = results
                .filter((other, oIdx) => oIdx !== idx && other.status === 'ok' && other.text)
                .map((other) => `### ${other.role} (${other.model})\n${(other.text || '').slice(0, 2200)}`)
                .join('\n\n')
                .slice(0, 7000);
              const critiquePrompt =
                `Original problem:\n${prompt}\n\n` +
                `Your Round 1 proposal (${own.role}):\n${(own.text || '').slice(0, 2200)}\n\n` +
                `Teammates' Round 1 proposals:\n${peerDigest}\n\n` +
                `Now collaborate as ${own.role}: briefly note strong points you agree with, point out any bugs/risks/edge cases from your role's perspective, and give concrete refinements to strengthen the final team solution.`;
              return runOne(
                p,
                critiquePrompt,
                idx,
                'r2',
                `${p.role} (Round 2 Peer Critique & Collaboration)`
              );
            })
          );
          for (const item of peerSettled) {
            if (item) critiqueResults.push(item);
          }
        }
      }
    } else {
      let runningContext = '';
      for (let i = 0; i < participants.length; i++) {
        const combinedPrompt = runningContext
          ? `${prompt}\n\n--- Previous Agent Findings ---\n${runningContext.slice(0, 6000)}`
          : prompt;
        const out = await runOne(participants[i], combinedPrompt, i, 'seq');
        results.push(out);
        if (out.status === 'ok' && out.text) {
          runningContext += `\n[${out.role} · ${out.model}]:\n${out.text}\n`;
        }
      }
    }

    let synthesis: ParticipantOut | null = null;
    const successful = results.filter((r) => r.status === 'ok' && r.text);
    const synthModel = getFirstConfiguredTextModel();
    if ((synthesize || workflowMode === 'debate') && successful.length >= 2 && synthModel) {
      const round1Digest = successful
        .map((s) => `### [Round 1] ${s.role} (${s.model})\n${(s.text || '').slice(0, 2500)}`)
        .join('\n\n')
        .slice(0, 7500);
      const round2Digest = critiqueResults
        .filter((c) => c.status === 'ok' && c.text)
        .map((c) => `### [Round 2 Critique] ${c.role} (${c.model})\n${(c.text || '').slice(0, 2000)}`)
        .join('\n\n')
        .slice(0, 5000);
      const t0 = Date.now();
      try {
        const synthPrompt = round2Digest
          ? `Original problem:\n${prompt}\n\n${round1Digest}\n\n${round2Digest}\n\nProduce the final, conflict-free, production-ready Roblox consensus answer incorporating the best ideas and resolved critiques.`
          : `Original problem:\n${prompt}\n\nSynthesize the best, conflict-free final answer from these agent outputs:\n\n${round1Digest}`;
        const synth = await runTextProvider({
          modelId: synthModel,
          prompt: synthPrompt,
          systemInstruction: buildSystemInstruction('assistant', language, projectMemory, 'Final Reviewer & Team Synthesizer'),
        });
        synthesis = {
          id: `synth-${Date.now()}`,
          model: synth.model,
          provider: synth.provider,
          role: 'Final Synthesis',
          status: 'ok',
          text: synth.text,
          durationMs: synth.durationMs,
        };
      } catch (err) {
        const formatted = formatUpstreamError(err);
        synthesis = {
          id: `synth-${Date.now()}`,
          model: synthModel,
          provider: findModel(synthModel)?.provider || 'gemini',
          role: 'Final Synthesis',
          status: 'error',
          error: formatted.message,
          durationMs: Date.now() - t0,
        };
      }
    }

    res.json({ results, critiqueResults, synthesis, workflowMode });
  });

  // --- Roblox Studio Bridge endpoints ---
  app.get('/api/bridge/status', (_req, res) => {
    const connected = Date.now() - bridgeState.lastHeartbeatAt < 20_000;
    res.json({
      connected,
      lastHeartbeatAt: bridgeState.lastHeartbeatAt || null,
      studioPlaceName: bridgeState.studioPlaceName || null,
      pendingCount: bridgeState.jobs.filter((j) => j.status === 'pending').length,
      totalJobs: bridgeState.jobs.length,
      usingEnvToken: Boolean(process.env.ROBLOX_BRIDGE_TOKEN && process.env.ROBLOX_BRIDGE_TOKEN.trim()),
      recentJobs: bridgeState.jobs.slice(0, 20),
    });
  });

  app.post('/api/bridge/queue', rateLimit(20), (req, res) => {
    if (req.body?.approved !== true) {
      res.status(400).json({ error: 'Explicit user approval is required before queueing Studio actions.' });
      return;
    }
    const title = String(req.body?.title || '').trim().slice(0, 120);
    const luauCode = String(req.body?.luauCode || '').trim();
    const targetService = String(req.body?.targetService || 'ServerScriptService').slice(0, 60);
    const kind = req.body?.kind === 'blueprint' ? 'blueprint' : 'script';

    if (!title || !luauCode || luauCode.length > 50_000) {
      res.status(400).json({ error: 'Provide a valid title and Luau code (max 50 KB).' });
      return;
    }
    const job: BridgeJob = {
      id: `job-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      kind,
      title,
      luauCode,
      targetService,
      createdAt: new Date().toISOString(),
      status: 'pending',
    };
    bridgeState.jobs.unshift(job);
    if (bridgeState.jobs.length > 50) bridgeState.jobs.pop();
    res.status(201).json({ ok: true, job });
  });

  app.get('/api/bridge/poll', requireBridgeToken, (req, res) => {
    bridgeState.lastHeartbeatAt = Date.now();
    if (typeof req.query.placeName === 'string') {
      bridgeState.studioPlaceName = req.query.placeName.slice(0, 120);
    }
    const pending = bridgeState.jobs.filter((j) => j.status === 'pending').slice(0, 5);
    for (const j of pending) {
      j.status = 'delivered';
    }
    res.json({ jobs: pending });
  });

  app.post('/api/bridge/report', requireBridgeToken, (req, res) => {
    const jobId = String(req.body?.jobId || '');
    const status = req.body?.status === 'executed' ? 'executed' : 'failed';
    const report = String(req.body?.report || '').slice(0, 1000);
    const job = bridgeState.jobs.find((j) => j.id === jobId);
    if (!job) {
      res.status(404).json({ error: 'Job not found.' });
      return;
    }
    job.status = status;
    job.report = report;
    res.json({ ok: true });
  });

  // --- Complete Source Code ZIP Export (strictly excludes secrets/node_modules/dist) ---
  app.get('/api/source-zip', rateLimit(5), async (_req, res) => {
    const rootDir = path.resolve(process.cwd());
    const excludedDirs = new Set([
      'node_modules',
      'dist',
      '.git',
      '.playwright-cli',
      '.aistudio',
    ]);
    const excludedFiles = new Set(['.env', '.env.local', '.env.production', 'bun.lockb']);

    const zip = new JSZip();

    function walk(currentDir: string) {
      const entries = fs.readdirSync(currentDir, { withFileTypes: true });
      for (const entry of entries) {
        if (entry.name.startsWith('.env') && entry.name !== '.env.example') continue;
        if (excludedFiles.has(entry.name)) continue;

        const fullPath = path.resolve(currentDir, entry.name);
        if (!fullPath.startsWith(rootDir + path.sep)) continue;

        if (entry.isDirectory()) {
          if (excludedDirs.has(entry.name)) continue;
          walk(fullPath);
        } else if (entry.isFile()) {
          const stat = fs.statSync(fullPath);
          if (stat.size > 5 * 1024 * 1024) continue;
          const relPath = path.relative(rootDir, fullPath).replace(/\\/g, '/');
          zip.file(relPath, fs.readFileSync(fullPath));
        }
      }
    }

    try {
      walk(rootDir);
      const buffer = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="aark-ai-source.zip"');
      res.send(buffer);
    } catch (err) {
      console.error('ZIP generation failed:', err);
      res.status(500).json({ error: 'Unable to build source ZIP archive.' });
    }
  });

  // --- Vite middleware (dev) or static dist serving (prod) ---
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AARK AI server listening on http://localhost:${PORT}`);
  });
}

createApp().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
