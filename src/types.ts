export type AppRoute = 'home' | 'studio' | 'images' | 'multi-ai' | 'projects';

export type StudioMode = 'assistant' | 'coder' | 'builder' | 'debugger' | 'designer';

export type ProviderId =
  | 'gemini'
  | 'openai'
  | 'anthropic'
  | 'groq'
  | 'deepseek'
  | 'openrouter'
  | 'ollama';

export interface ProviderModel {
  id: string;
  label: string;
  provider: ProviderId;
  capabilities: string[];
  modality: 'text' | 'image';
  paidTierHint?: boolean;
}

export interface ProviderStatusItem {
  id: ProviderId;
  name: string;
  configured: boolean;
  setupHint: string;
  models: ProviderModel[];
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  mode: StudioMode;
  model?: string;
  durationMs?: number;
  createdAt: string;
  error?: boolean;
}

export interface ProjectRecord {
  id: string;
  name: string;
  description: string;
  memoryNotes: string;
  robloxPlaceName?: string;
  updatedAt: string;
}

export interface ConversationRecord {
  id: string;
  projectId?: string;
  title: string;
  mode: StudioMode;
  model: string;
  updatedAt: string;
}

export interface ActivityEntry {
  id: string;
  action: string;
  targetName: string;
  details: string;
  createdAt: string;
}

export interface BridgeJobRecord {
  id: string;
  kind: 'script' | 'blueprint';
  title: string;
  targetService: string;
  status: 'pending' | 'delivered' | 'executed' | 'failed';
  createdAt: string;
  report?: string;
}

export interface BridgeStatus {
  connected: boolean;
  lastHeartbeatAt: number | null;
  studioPlaceName: string | null;
  pendingCount: number;
  totalJobs: number;
  usingEnvToken: boolean;
  recentJobs: BridgeJobRecord[];
}
