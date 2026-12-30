import React, { useEffect, useState } from 'react';
import {
  Activity,
  Blocks,
  Brain,
  Check,
  Copy,
  Cpu,
  Download,
  Pencil,
  Plug,
  Plus,
  RefreshCw,
  Save,
  Send,
  Trash2,
} from 'lucide-react';
import { SAMPLE_BLUEPRINTS, type BlueprintBuild } from '../data/blueprints';
import { BlueprintPreview, type BuildStatus } from './BlueprintPreview';
import { MessageRenderer } from './MessageRenderer';
import { AarkRobotMark } from './AarkLogo';
import type { Lang } from '../i18n/translations';
import { TRANSLATIONS } from '../i18n/translations';
import type {
  ActivityEntry,
  BridgeStatus,
  ChatMessage,
  ProjectRecord,
  ProviderStatusItem,
  StudioMode,
} from '../types';

interface StudioViewProps {
  lang: Lang;
  initialMode?: StudioMode;
  initialPrompt?: string;
  providers: ProviderStatusItem[];
  onRefreshProviders: () => void;
  projects: ProjectRecord[];
  activeProjectId: string;
  onSelectProject: (id: string) => void;
  onUpdateProjectMemory: (projectId: string, notes: string) => Promise<void>;
  messages: ChatMessage[];
  onSendMessage: (msg: {
    prompt: string;
    mode: StudioMode;
    model: string;
    projectMemory: string;
  }) => Promise<void>;
  onEditMessage: (id: string, content: string) => void;
  onClearChat: () => void;
  onSaveConversation: (title: string, mode: StudioMode, model: string) => Promise<void>;
  isSending: boolean;
  isSignedIn: boolean;
  activity: ActivityEntry[];
  onLogActivity: (action: string, targetName: string, details: string) => void;
  bridgeStatus: BridgeStatus | null;
  onRefreshBridge: () => void;
  onQueueBridgeJob: (payload: {
    title: string;
    luauCode: string;
    kind: 'script' | 'blueprint';
    targetService: string;
  }) => Promise<void>;
}

type ToolTab = 'build' | 'memory' | 'models' | 'plugins' | 'activity';

export const StudioView: React.FC<StudioViewProps> = ({
  lang,
  initialMode = 'assistant',
  initialPrompt = '',
  providers,
  onRefreshProviders,
  projects,
  activeProjectId,
  onSelectProject,
  onUpdateProjectMemory,
  messages,
  onSendMessage,
  onEditMessage,
  onClearChat,
  onSaveConversation,
  isSending,
  isSignedIn,
  activity,
  onLogActivity,
  bridgeStatus,
  onRefreshBridge,
  onQueueBridgeJob,
}) => {
  const t = TRANSLATIONS[lang];
  const [mode, setMode] = useState<StudioMode>(initialMode);
  const [input, setInput] = useState(initialPrompt);
  const [selectedModel, setSelectedModel] = useState('gemini-helium');
  const [toolTab, setToolTab] = useState<ToolTab>('build');

  // Build panel state
  const [builds, setBuilds] = useState<BlueprintBuild[]>(SAMPLE_BLUEPRINTS);
  const [activeBuildId, setActiveBuildId] = useState(SAMPLE_BLUEPRINTS[0].id);
  const [buildStatuses, setBuildStatuses] = useState<Record<string, BuildStatus>>({});
  const [buildPrompt, setBuildPrompt] = useState('');
  const [generatingBuild, setGeneratingBuild] = useState(false);
  const [buildError, setBuildError] = useState('');

  // Memory state
  const activeProject = projects.find((p) => p.id === activeProjectId);
  const [memoryDraft, setMemoryDraft] = useState(activeProject?.memoryNotes || '');
  const [savingMemory, setSavingMemory] = useState(false);
  const [includeMemory, setIncludeMemory] = useState(true);

  // Model hub test state
  const [testResults, setTestResults] = useState<Record<string, { ok: boolean; msg: string }>>({});
  const [testingProvider, setTestingProvider] = useState<string | null>(null);

  // Edit message state
  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [editingContent, setEditingContent] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [toast, setToast] = useState('');

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    if (initialPrompt) setInput(initialPrompt);
  }, [initialPrompt]);

  useEffect(() => {
    setMemoryDraft(activeProject?.memoryNotes || '');
  }, [activeProject?.id, activeProject?.memoryNotes]);

  const textModels = providers.flatMap((p) =>
    p.models.filter((m) => m.modality === 'text').map((m) => ({ ...m, configured: p.configured }))
  );

  const activeBuild = builds.find((b) => b.id === activeBuildId) || builds[0];
  const activeBuildStatus: BuildStatus = buildStatuses[activeBuild.id] || 'waiting';

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2800);
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isSending) return;
    setInput('');
    await onSendMessage({
      prompt: trimmed,
      mode,
      model: selectedModel,
      projectMemory: includeMemory ? memoryDraft : '',
    });
  };

  const handleGenerateBlueprint = async () => {
    if (!buildPrompt.trim() || generatingBuild) return;
    setGeneratingBuild(true);
    setBuildError('');
    try {
      const resp = await fetch('/api/ai/builder', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ description: buildPrompt.trim(), language: lang }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Could not generate blueprint.');
      const next: BlueprintBuild = {
        id: data.id,
        name: data.name,
        nameFa: data.name,
        description: data.description,
        descriptionFa: data.description,
        parts: data.parts,
      };
      setBuilds((prev) => [next, ...prev]);
      setActiveBuildId(next.id);
      setBuildStatuses((prev) => ({ ...prev, [next.id]: 'waiting' }));
      setBuildPrompt('');
      onLogActivity('generate_blueprint', next.name, `Generated ${next.parts.length} parts blueprint.`);
    } catch (err) {
      setBuildError(err instanceof Error ? err.message : 'Failed to generate blueprint.');
    } finally {
      setGeneratingBuild(false);
    }
  };

  const handleTestProvider = async (providerId: string) => {
    setTestingProvider(providerId);
    try {
      const resp = await fetch('/api/providers/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider: providerId }),
      });
      const data = await resp.json();
      setTestResults((prev) => ({
        ...prev,
        [providerId]: {
          ok: Boolean(resp.ok && data.ok),
          msg: resp.ok
            ? `${data.message}${data.latencyMs ? ` (${data.latencyMs} ms)` : ''}`
            : data.error || 'Connection failed',
        },
      }));
    } catch (err) {
      setTestResults((prev) => ({
        ...prev,
        [providerId]: { ok: false, msg: err instanceof Error ? err.message : 'Network error' },
      }));
    } finally {
      setTestingProvider(null);
    }
  };

  const handleDownloadPlugin = async () => {
    const pluginCode = `-- Download the complete repository ZIP to obtain roblox-plugin/AARKStudioBridge.server.lua\n-- See roblox-plugin/README.md for setup instructions.\nprint("Open the Source ZIP button in AARK AI header to get the complete Studio Bridge plugin.")`;
    try {
      const resp = await fetch('/api/source-zip');
      if (resp.ok) {
        const blob = await resp.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'aark-ai-source.zip';
        a.click();
        URL.revokeObjectURL(url);
        notify(lang === 'fa' ? 'سورس شامل افزونه دانلود شد.' : 'Source ZIP including Studio plugin downloaded.');
        return;
      }
    } catch {
      // Fallback below
    }
    const blob = new Blob([pluginCode], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'AARKStudioBridge-README.lua';
    a.click();
    URL.revokeObjectURL(url);
  };

  const modes: Array<{ id: StudioMode; label: string }> = [
    { id: 'assistant', label: t.modeAssistant },
    { id: 'coder', label: t.modeCoder },
    { id: 'builder', label: t.modeBuilder },
    { id: 'debugger', label: t.modeDebugger },
    { id: 'designer', label: t.modeDesigner },
  ];

  const toolTabs: Array<{ id: ToolTab; label: string; icon: React.ReactNode }> = [
    { id: 'build', label: t.toolBuild, icon: <Blocks className="h-4 w-4" /> },
    { id: 'memory', label: t.toolMemory, icon: <Brain className="h-4 w-4" /> },
    { id: 'models', label: t.toolModels, icon: <Cpu className="h-4 w-4" /> },
    { id: 'plugins', label: t.toolPlugins, icon: <Plug className="h-4 w-4" /> },
    { id: 'activity', label: t.toolActivity, icon: <Activity className="h-4 w-4" /> },
  ];

  return (
    <div className="mx-auto grid max-w-[1600px] min-h-[calc(100vh-61px)] lg:grid-cols-12">
      {/* Left: Chat Workspace */}
      <section aria-label="Chat" className="flex flex-col border-e border-[#d5e0e3] dark:border-[#1f373e] lg:col-span-7 xl:col-span-8">
        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#d5e0e3] dark:border-[#1f373e] bg-white/70 dark:bg-[#102126] px-4 py-2.5">
          <div className="flex items-center gap-2 text-xs text-[#4b676e] dark:text-[#98b3b9]">
            <label htmlFor="studio-project-select" className="sr-only">
              {t.activeProject}
            </label>
            <select
              id="studio-project-select"
              value={activeProjectId}
              onChange={(e) => onSelectProject(e.target.value)}
              className="rounded-lg border border-[#cedbe0] dark:border-[#2a4750] bg-white dark:bg-[#162d33] px-2.5 py-1.5 text-xs text-[#14272b] dark:text-[#e6eef0]"
            >
              <option value="">{t.noProject}</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={includeMemory}
                onChange={(e) => setIncludeMemory(e.target.checked)}
                className="accent-[#14272b] dark:accent-[#f5c120]"
              />
              <span>{t.toolMemory}</span>
            </label>
          </div>
          <div className="flex items-center gap-2">
            {messages.length > 0 && isSignedIn && (
              <button
                type="button"
                onClick={async () => {
                  const title = messages[0].content.slice(0, 60);
                  await onSaveConversation(title, mode, selectedModel);
                  notify(lang === 'fa' ? 'گفتگو ذخیره شد.' : 'Conversation saved.');
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-[#cedbe0] dark:border-[#2a4750] px-2.5 py-1.5 text-xs font-medium hover:bg-[#edf3f5] dark:hover:bg-[#1c363d] cursor-pointer"
              >
                <Save className="h-3.5 w-3.5" />
                {t.saveChat}
              </button>
            )}
            <button
              type="button"
              onClick={onClearChat}
              className="inline-flex items-center gap-1 rounded-lg border border-[#cedbe0] dark:border-[#2a4750] px-2.5 py-1.5 text-xs font-medium hover:bg-[#edf3f5] dark:hover:bg-[#1c363d] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              {t.newChat}
            </button>
          </div>
        </div>

        {toast && (
          <div role="status" className="mx-4 mt-3 rounded-lg border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/60 px-3 py-2 text-xs text-emerald-800 dark:text-emerald-200">
            {toast}
          </div>
        )}

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-8 space-y-5">
          {messages.length === 0 ? (
            <div className="mx-auto max-w-xl py-10 space-y-4">
              <AarkRobotMark size={48} />
              <h1 className="font-display-aark text-3xl text-[#14272b] dark:text-white">
                {t.studioWelcome}
              </h1>
              <p className="text-sm leading-relaxed text-[#4f6970] dark:text-[#9cb6bc]">
                {t.studioWelcomeSub}
              </p>
              <div className="flex flex-col gap-2 pt-2">
                {(lang === 'fa'
                  ? [
                      'چطور یک سیستم DataStore امن برای ذخیره سکه بسازم؟',
                      'این خطا را برطرف کن: attempt to index nil with WaitForChild',
                    ]
                  : [
                      'How should I structure an obby with 50 stages so it stays easy to update?',
                      'Write a Luau server script for a coin collector with safe DataStore saving.',
                    ]
                ).map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => setInput(q)}
                    className="rounded-xl border border-[#d5e0e3] dark:border-[#243d44] bg-white dark:bg-[#13262b] px-4 py-3 text-start text-sm text-[#14272b] dark:text-[#dfecf0] hover:border-[#89aab2] transition-colors cursor-pointer"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((m) => (
              <div
                key={m.id}
                className={`rounded-xl border p-4 ${
                  m.role === 'user'
                    ? 'ms-auto max-w-2xl border-[#c7d6da] dark:border-[#2d4c54] bg-white dark:bg-[#173036]'
                    : m.error
                    ? 'max-w-3xl border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40'
                    : 'max-w-3xl border-[#d5e0e3] dark:border-[#223d44] bg-white/90 dark:bg-[#122429]'
                }`}
              >
                <div className="mb-2 flex items-center justify-between gap-2 text-xs text-[#557078] dark:text-[#93aeb4]">
                  <span className="font-semibold text-[#14272b] dark:text-[#e6eef0]">
                    {m.role === 'user' ? 'You' : 'AARK AI'}
                  </span>
                  <div className="flex items-center gap-2 tabular-nums">
                    <span>{m.mode}</span>
                    {m.model && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">{m.model}</span>
                      </>
                    )}
                    {m.durationMs !== undefined && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">{m.durationMs} ms</span>
                      </>
                    )}
                    <button
                      type="button"
                      aria-label={t.copyMsg}
                      onClick={async () => {
                        await navigator.clipboard.writeText(m.content);
                        setCopiedId(m.id);
                        setTimeout(() => setCopiedId(null), 1500);
                      }}
                      className="hover:text-[#14272b] dark:hover:text-white cursor-pointer"
                    >
                      {copiedId === m.id ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    </button>
                    {m.role === 'user' && (
                      <button
                        type="button"
                        aria-label={t.editMsg}
                        onClick={() => {
                          setEditingMsgId(m.id);
                          setEditingContent(m.content);
                        }}
                        className="hover:text-[#14272b] dark:hover:text-white cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {editingMsgId === m.id ? (
                  <div className="space-y-2">
                    <textarea
                      value={editingContent}
                      onChange={(e) => setEditingContent(e.target.value)}
                      rows={3}
                      className="w-full rounded-lg border border-[#c7d6da] dark:border-[#2e4d55] bg-[#f7fafb] dark:bg-[#0f2024] p-2 text-sm"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onEditMessage(m.id, editingContent);
                          setEditingMsgId(null);
                        }}
                        className="rounded-lg bg-[#f5c120] px-3 py-1 text-xs font-semibold text-[#14272b] cursor-pointer"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingMsgId(null)}
                        className="rounded-lg border border-[#cbd7db] dark:border-[#2c4a52] px-3 py-1 text-xs cursor-pointer"
                      >
                        {t.cancelBuild}
                      </button>
                    </div>
                  </div>
                ) : (
                  <MessageRenderer
                    content={m.content}
                    lang={lang}
                    onQueueCode={async (code, title) => {
                      await onQueueBridgeJob({
                        title,
                        luauCode: code,
                        kind: 'script',
                        targetService: 'ServerScriptService',
                      });
                      notify(lang === 'fa' ? 'اسکریپت به صف پل استودیو افزوده شد.' : 'Script queued for Roblox Studio Bridge.');
                    }}
                  />
                )}
              </div>
            ))
          )}
          {isSending && (
            <div className="max-w-sm rounded-xl border border-[#d5e0e3] dark:border-[#243d44] bg-white dark:bg-[#122429] px-4 py-3 text-sm text-[#4e6970] dark:text-[#9ab6bc]">
              {t.sending}
            </div>
          )}
        </div>

        {/* Composer */}
        <form
          onSubmit={handleSubmit}
          className="border-t border-[#d5e0e3] dark:border-[#1f373e] bg-[#edf3f5] dark:bg-[#0e1d21] p-4"
        >
          <div className="mx-auto max-w-4xl rounded-xl border border-[#cbd7db] dark:border-[#29464e] bg-white dark:bg-[#13262b] overflow-hidden">
            <div
              className="flex items-center overflow-x-auto border-b border-[#e2ebee] dark:border-[#20383f] px-2"
              role="group"
              aria-label="Mode"
            >
              {modes.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  aria-pressed={mode === m.id}
                  onClick={() => setMode(m.id)}
                  className={`px-3.5 py-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    mode === m.id
                      ? 'border-[#f5c120] text-[#14272b] dark:text-white font-semibold'
                      : 'border-transparent text-[#557178] dark:text-[#8ea9b0] hover:text-[#14272b] dark:hover:text-white'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
            <label htmlFor="studio-chat-input" className="sr-only">
              Message to AARK
            </label>
            <textarea
              id="studio-chat-input"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSubmit();
                }
              }}
              placeholder={t.messagePlaceholder}
              rows={3}
              className="w-full resize-none bg-transparent px-4 py-3 text-sm text-[#14272b] dark:text-[#e6eef0] placeholder:text-[#7c959c] focus:outline-none"
            />
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 pb-3">
              <div className="flex items-center gap-2">
                <label htmlFor="studio-model-select" className="sr-only">
                  {t.modelLabel}
                </label>
                <select
                  id="studio-model-select"
                  value={selectedModel}
                  onChange={(e) => setSelectedModel(e.target.value)}
                  className="rounded-lg border border-[#d5e0e3] dark:border-[#2a4750] bg-[#f7fafb] dark:bg-[#173036] px-2.5 py-1.5 text-xs text-[#14272b] dark:text-[#e6eef0]"
                >
                  {textModels.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label} {m.configured ? '' : '(Unconfigured)'}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="submit"
                disabled={!input.trim() || isSending}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#f5c120] px-4 py-2 text-sm font-semibold text-[#14272b] hover:bg-[#e5b31a] disabled:opacity-45 transition-colors cursor-pointer whitespace-nowrap"
              >
                {t.send}
                <Send className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
          <p className="mx-auto mt-2 max-w-4xl text-xs text-[#5b767d] dark:text-[#86a2a9]">
            {isSignedIn ? t.savedNotice : t.noSavedNotice}
          </p>
        </form>
      </section>

      {/* Right: Tools Panel */}
      <aside aria-label="Tools" className="flex flex-col bg-white/50 dark:bg-[#0f1f23] lg:col-span-5 xl:col-span-4">
        <div className="grid grid-cols-5 border-b border-[#d5e0e3] dark:border-[#1f373e] bg-white dark:bg-[#13262b]" role="group" aria-label="Tools">
          {toolTabs.map((tab) => {
            const active = toolTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-pressed={active}
                onClick={() => setToolTab(tab.id)}
                className={`flex flex-col items-center gap-1 border-b-2 py-2.5 text-[11px] font-medium transition-colors cursor-pointer ${
                  active
                    ? 'border-[#f5c120] text-[#14272b] dark:text-white font-semibold'
                    : 'border-transparent text-[#587279] dark:text-[#8ba6ad] hover:text-[#14272b] dark:hover:text-white'
                }`}
              >
                {tab.icon}
                <span className="truncate max-w-full px-1">{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {toolTab === 'build' && (
            <>
              <div className="flex flex-wrap gap-1.5" role="group" aria-label={t.sampleBuild}>
                {builds.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    aria-pressed={activeBuild.id === b.id}
                    onClick={() => setActiveBuildId(b.id)}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                      activeBuild.id === b.id
                        ? 'bg-[#14272b] text-white dark:bg-[#f5c120] dark:text-[#14272b]'
                        : 'border border-[#d5e0e3] dark:border-[#2a4750] text-[#28474f] dark:text-[#c1d5da]'
                    }`}
                  >
                    {lang === 'fa' ? b.nameFa : b.name}
                  </button>
                ))}
              </div>
              <p className="text-xs text-[#4b676e] dark:text-[#9cb6bc]">
                {lang === 'fa' ? activeBuild.descriptionFa : activeBuild.description}
              </p>
              <BlueprintPreview
                build={activeBuild}
                status={activeBuildStatus}
                lang={lang}
                compact
                onApprove={() => {
                  setBuildStatuses((p) => ({ ...p, [activeBuild.id]: 'approved' }));
                  onLogActivity('approve', activeBuild.name, 'Approved in Studio Build panel.');
                }}
                onCancel={() => {
                  setBuildStatuses((p) => ({ ...p, [activeBuild.id]: 'cancelled' }));
                  onLogActivity('cancel', activeBuild.name, 'Cancelled in Studio Build panel.');
                }}
                onUndo={() => {
                  setBuildStatuses((p) => ({ ...p, [activeBuild.id]: 'undone' }));
                  onLogActivity('undo', activeBuild.name, 'Restored blueprint to waiting state.');
                }}
                onQueueBridge={async (code) => {
                  await onQueueBridgeJob({
                    title: activeBuild.name,
                    luauCode: code,
                    kind: 'blueprint',
                    targetService: 'ServerScriptService',
                  });
                  notify(lang === 'fa' ? 'نقشه به صف پل استودیو ارسال شد.' : 'Blueprint queued for Studio Bridge.');
                }}
              />

              <div className="border-t border-[#d5e0e3] dark:border-[#243d44] pt-4 space-y-2">
                <label htmlFor="custom-build-prompt" className="block text-xs font-semibold text-[#14272b] dark:text-white">
                  {t.generateBuildBtn}
                </label>
                <textarea
                  id="custom-build-prompt"
                  value={buildPrompt}
                  onChange={(e) => setBuildPrompt(e.target.value)}
                  placeholder={t.generateBuildPrompt}
                  rows={2}
                  className="w-full rounded-lg border border-[#cedbe0] dark:border-[#2a4750] bg-white dark:bg-[#13262b] p-2.5 text-xs"
                />
                {buildError && <p className="text-xs text-rose-600 dark:text-rose-400">{buildError}</p>}
                <button
                  type="button"
                  disabled={!buildPrompt.trim() || generatingBuild}
                  onClick={handleGenerateBlueprint}
                  className="w-full rounded-lg bg-[#14272b] dark:bg-[#f5c120] py-2 text-xs font-semibold text-white dark:text-[#14272b] disabled:opacity-45 cursor-pointer"
                >
                  {generatingBuild ? t.generating : t.generateBuildBtn}
                </button>
              </div>
            </>
          )}

          {toolTab === 'memory' && (
            <div className="space-y-3">
              <p className="text-xs text-[#4f6970] dark:text-[#9cb6bc]">
                {activeProject
                  ? `${t.activeProject}: ${activeProject.name}`
                  : lang === 'fa'
                  ? 'یادداشت‌های حافظه برای ارسال اختیاری همراه پیام‌های استودیو و فضای چندمدلی.'
                  : 'Shared project notes sent only when the Memory toggle is checked.'}
              </p>
              <textarea
                value={memoryDraft}
                onChange={(e) => setMemoryDraft(e.target.value)}
                rows={10}
                placeholder={t.memoryPlaceholder}
                className="w-full rounded-lg border border-[#cedbe0] dark:border-[#2a4750] bg-white dark:bg-[#13262b] p-3 text-xs leading-relaxed"
              />
              {activeProject && (
                <button
                  type="button"
                  disabled={savingMemory}
                  onClick={async () => {
                    setSavingMemory(true);
                    try {
                      await onUpdateProjectMemory(activeProject.id, memoryDraft);
                      notify(lang === 'fa' ? 'حافظه پروژه ذخیره شد.' : 'Project memory saved.');
                    } finally {
                      setSavingMemory(false);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#f5c120] px-4 py-2 text-xs font-semibold text-[#14272b] cursor-pointer"
                >
                  <Save className="h-3.5 w-3.5" />
                  {t.saveMemory}
                </button>
              )}
            </div>
          )}

          {toolTab === 'models' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-[#14272b] dark:text-white">Model Hub</h2>
                <button
                  type="button"
                  onClick={onRefreshProviders}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#244952] dark:text-[#9bd4e2] cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Refresh
                </button>
              </div>
              <div className="divide-y divide-[#d5e0e3] dark:divide-[#243d44] border-y border-[#d5e0e3] dark:border-[#243d44]">
                {providers.map((p) => {
                  const result = testResults[p.id];
                  return (
                    <div key={p.id} className="py-3 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-[#14272b] dark:text-white">
                          {p.name}
                        </span>
                        <span
                          className={`text-xs font-medium ${
                            p.configured
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-amber-700 dark:text-amber-400'
                          }`}
                        >
                          {p.configured ? t.configured : t.notConfigured}
                        </span>
                      </div>
                      <p className="text-xs text-[#547077] dark:text-[#94afb5]">{p.setupHint}</p>
                      <p className="text-[11px] font-mono text-[#5f7b82] dark:text-[#86a3aa]">
                        {p.models.map((m) => m.id).join(' · ')}
                      </p>
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          disabled={testingProvider === p.id}
                          onClick={() => handleTestProvider(p.id)}
                          className="rounded-md border border-[#cbd7db] dark:border-[#2b4a52] px-2.5 py-1 text-xs font-medium hover:bg-[#edf3f5] dark:hover:bg-[#1a343b] cursor-pointer"
                        >
                          {testingProvider === p.id ? 'Testing…' : t.testConnection}
                        </button>
                        {result && (
                          <span className={`text-xs ${result.ok ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'}`}>
                            {result.msg}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
              <p className="text-[11px] text-[#5c767d] dark:text-[#8aa5ac]">
                API keys are managed exclusively on the server via environment variables (`Settings &gt; Secrets` or `.env`) and are never sent to the browser.
              </p>
            </div>
          )}

          {toolTab === 'plugins' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-[#d5e0e3] dark:border-[#243d44] bg-white dark:bg-[#13262b] p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-[#14272b] dark:text-white">{t.bridgeInstallTitle}</h2>
                  <button
                    type="button"
                    onClick={onRefreshBridge}
                    aria-label="Refresh Studio Bridge status"
                    className="text-xs text-[#244952] dark:text-[#9bd4e2] cursor-pointer"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                  </button>
                </div>
                <p className="text-xs leading-relaxed text-[#4f6970] dark:text-[#9cb6bc]">
                  {t.bridgeInstallDesc}
                </p>
                <div className="pt-1 text-xs space-y-1 tabular-nums">
                  <div>
                    Status:{' '}
                    <strong className={bridgeStatus?.connected ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}>
                      {bridgeStatus?.connected ? t.studioConnected : t.studioDisconnected}
                    </strong>
                  </div>
                  <div>Pending approved jobs: {bridgeStatus?.pendingCount ?? 0}</div>
                  {bridgeStatus?.studioPlaceName && <div>Place: {bridgeStatus.studioPlaceName}</div>}
                </div>
                <button
                  type="button"
                  onClick={handleDownloadPlugin}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#f5c120] px-3.5 py-2 text-xs font-semibold text-[#14272b] cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  {t.downloadPlugin}
                </button>
              </div>

              <div className="space-y-2">
                <h3 className="text-xs font-semibold text-[#14272b] dark:text-white">
                  Recent Studio Bridge Queue
                </h3>
                {!bridgeStatus?.recentJobs || bridgeStatus.recentJobs.length === 0 ? (
                  <p className="text-xs text-[#5d777e] dark:text-[#8eaab1]">
                    No approved scripts or blueprints queued yet.
                  </p>
                ) : (
                  <ul className="divide-y divide-[#d5e0e3] dark:divide-[#243d44] border-y border-[#d5e0e3] dark:border-[#243d44] text-xs">
                    {bridgeStatus.recentJobs.map((j) => (
                      <li key={j.id} className="py-2 space-y-0.5">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-[#14272b] dark:text-white">{j.title}</span>
                          <span className="font-mono text-[11px] text-[#557178] dark:text-[#98b4ba]">{j.status}</span>
                        </div>
                        <div className="text-[11px] text-[#5c767d] dark:text-[#8aa5ac]">
                          {j.kind} · {j.targetService}
                        </div>
                        {j.report && <div className="text-[11px] text-[#4c676e] dark:text-[#a2bcc2]">{j.report}</div>}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          {toolTab === 'activity' && (
            <div className="space-y-2">
              {activity.length === 0 ? (
                <p className="text-xs text-[#5b767d] dark:text-[#8eaab1]">{t.noActivity}</p>
              ) : (
                <ul className="divide-y divide-[#d5e0e3] dark:divide-[#243d44] border-y border-[#d5e0e3] dark:border-[#243d44]">
                  {activity.map((entry) => (
                    <li key={entry.id} className="py-2.5 text-xs space-y-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#14272b] dark:text-white">
                          {entry.action} — {entry.targetName}
                        </span>
                        <span className="font-mono text-[11px] text-[#5d777e] dark:text-[#8ca8ae] tabular-nums">
                          {new Date(entry.createdAt).toLocaleTimeString()}
                        </span>
                      </div>
                      <p className="text-[#4c676e] dark:text-[#9cb6bc]">{entry.details}</p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
};
