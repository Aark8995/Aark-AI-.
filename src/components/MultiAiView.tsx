import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  MessageSquare,
  Play,
  Plus,
  Trash2,
  Users,
} from 'lucide-react';
import { MessageRenderer } from './MessageRenderer';
import { formatDurationMs } from '../utils/aarkCore';
import type { Lang } from '../i18n/translations';
import { TRANSLATIONS } from '../i18n/translations';
import type { ProjectRecord, ProviderStatusItem } from '../types';

interface MultiAiViewProps {
  lang: Lang;
  providers: ProviderStatusItem[];
  projects: ProjectRecord[];
  activeProjectId: string;
  onFollowUpInStudio: (prompt: string) => void;
}

const ROLE_OPTIONS: Array<{ id: string; fa: string }> = [
  { id: 'Main Developer', fa: 'توسعه‌دهنده اصلی' },
  { id: 'Code Specialist', fa: 'متخصص کد Luau' },
  { id: 'Debugging Specialist', fa: 'متخصص دیباگ' },
  { id: 'Game Designer', fa: 'طراح بازی' },
  { id: 'Builder Architect', fa: 'معمار نقشه و بیلد' },
  { id: 'Security Reviewer', fa: 'بررسی‌کننده امنیت' },
  { id: 'Research Specialist', fa: 'تحلیلگر و پژوهشگر' },
  { id: 'Final Reviewer', fa: 'بازبین نهایی' },
];

interface AgentResult {
  id: string;
  model: string;
  provider: string;
  role: string;
  status: 'ok' | 'error';
  text?: string;
  error?: string;
  durationMs: number;
  usage?: { inputTokens?: number; outputTokens?: number; totalTokens?: number };
}

type WorkflowMode = 'parallel' | 'sequential' | 'debate';

export const MultiAiView: React.FC<MultiAiViewProps> = ({
  lang,
  providers,
  projects,
  activeProjectId,
  onFollowUpInStudio,
}) => {
  const t = TRANSLATIONS[lang];
  const textModels = providers.flatMap((p) =>
    p.models.filter((m) => m.modality === 'text').map((m) => ({ ...m, configured: p.configured }))
  );
  const configuredTextModels = textModels.filter((m) => m.configured);

  const pickConfiguredModel = (index: number): string => {
    if (configuredTextModels.length === 0) return 'gemini-helium';
    return configuredTextModels[index % configuredTextModels.length].id;
  };

  const roleLabel = (roleId: string): string => {
    if (lang !== 'fa') return roleId;
    return ROLE_OPTIONS.find((r) => r.id === roleId)?.fa || roleId;
  };

  const [participants, setParticipants] = useState<Array<{ model: string; role: string }>>([
    { model: 'gemini-helium', role: 'Main Developer' },
    { model: 'gemini-helium', role: 'Code Specialist' },
    { model: 'gemini-helium', role: 'Security Reviewer' },
  ]);
  const [didInitDefaults, setDidInitDefaults] = useState(false);
  const [workflowMode, setWorkflowMode] = useState<WorkflowMode>('debate');
  const [synthesize, setSynthesize] = useState(true);
  const [shareMemory, setShareMemory] = useState(true);
  const [prompt, setPrompt] = useState('');
  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');
  const [results, setResults] = useState<AgentResult[]>([]);
  const [critiqueResults, setCritiqueResults] = useState<AgentResult[]>([]);
  const [synthesis, setSynthesis] = useState<AgentResult | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showProvidersGuide, setShowProvidersGuide] = useState(false);

  // Automatically pick diverse configured models when provider list loads
  useEffect(() => {
    if (!didInitDefaults && configuredTextModels.length > 0) {
      setParticipants([
        { model: pickConfiguredModel(0), role: 'Main Developer' },
        { model: pickConfiguredModel(1), role: 'Code Specialist' },
        { model: pickConfiguredModel(2), role: 'Security Reviewer' },
      ]);
      setDidInitDefaults(true);
    }
  }, [didInitDefaults, configuredTextModels.length]);

  const activeProject = projects.find((p) => p.id === activeProjectId);

  const applyTeamPreset = (preset: 'dev' | 'debug' | 'design') => {
    const rolesByPreset: Record<typeof preset, string[]> = {
      dev: ['Main Developer', 'Code Specialist', 'Security Reviewer'],
      debug: ['Debugging Specialist', 'Code Specialist', 'Final Reviewer'],
      design: ['Game Designer', 'Builder Architect', 'Research Specialist'],
    };
    setParticipants(
      rolesByPreset[preset].map((role, idx) => ({
        model: pickConfiguredModel(idx),
        role,
      }))
    );
    setWorkflowMode('debate');
    setSynthesize(true);
  };

  const handleAdd = () => {
    if (participants.length >= 5) return;
    setParticipants((prev) => [
      ...prev,
      {
        model: pickConfiguredModel(prev.length),
        role: ROLE_OPTIONS[prev.length % ROLE_OPTIONS.length].id,
      },
    ]);
  };

  const handleRun = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim() || running || participants.length === 0) return;
    setRunning(true);
    setError('');
    setResults([]);
    setCritiqueResults([]);
    setSynthesis(null);

    try {
      const resp = await fetch('/api/multi-ai/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: prompt.trim(),
          workflowMode,
          synthesize,
          language: lang,
          projectMemory: shareMemory && activeProject ? activeProject.memoryNotes : '',
          participants,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Multi-AI run failed.');
      setResults(data.results || []);
      setCritiqueResults(data.critiqueResults || []);
      setSynthesis(data.synthesis || null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to execute Multi-AI workflow.');
    } finally {
      setRunning(false);
    }
  };

  const renderResultCard = (r: AgentResult) => (
    <article
      key={r.id}
      className="rounded-xl border border-[#d5e0e3] dark:border-[#243d44] bg-white dark:bg-[#13262b] p-5 flex flex-col gap-3"
    >
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#e5edf0] dark:border-[#1f373e] pb-3">
        <div>
          <h3 className="text-sm font-bold text-[#14272b] dark:text-white">{roleLabel(r.role)}</h3>
          <p className="text-xs font-mono text-[#567178] dark:text-[#93aeb4] tabular-nums">
            {r.model} · {r.provider} · {formatDurationMs(r.durationMs)}
            {r.usage?.totalTokens ? ` · ${r.usage.totalTokens} tokens` : ''}
          </p>
        </div>
        <span
          className={`text-xs font-semibold ${
            r.status === 'ok'
              ? 'text-emerald-700 dark:text-emerald-400'
              : 'text-rose-700 dark:text-rose-400'
          }`}
        >
          {r.status === 'ok' ? (lang === 'fa' ? 'پاسخ داده شد' : 'Responded') : lang === 'fa' ? 'ناموفق' : 'Failed'}
        </span>
      </div>

      {r.status === 'ok' && r.text ? (
        <div className="flex-1">
          <MessageRenderer content={r.text} lang={lang} />
        </div>
      ) : (
        <p className="text-xs text-rose-700 dark:text-rose-400 leading-relaxed">{r.error}</p>
      )}

      {r.status === 'ok' && r.text && (
        <div className="flex items-center gap-4 border-t border-[#e5edf0] dark:border-[#1f373e] pt-3 text-xs">
          <button
            type="button"
            onClick={async () => {
              await navigator.clipboard.writeText(r.text || '');
              setCopiedId(r.id);
              setTimeout(() => setCopiedId(null), 1500);
            }}
            className="inline-flex items-center gap-1 font-medium text-[#244952] dark:text-[#9bd4e2] cursor-pointer"
          >
            {copiedId === r.id ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copiedId === r.id ? t.copied : t.copyMsg}
          </button>
          <button
            type="button"
            onClick={() =>
              onFollowUpInStudio(
                `Review and build on this response from ${r.role} (${r.model}):\n\n${r.text?.slice(0, 1800)}`
              )
            }
            className="inline-flex items-center gap-1 font-medium text-[#14272b] dark:text-[#f5c120] cursor-pointer"
          >
            {t.sendToAnother}
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </article>
  );

  return (
    <div className="mx-auto max-w-6xl px-6 py-10 space-y-8">
      <div className="space-y-2">
        <h1 className="font-display-aark text-3xl text-[#14272b] dark:text-white">{t.multiTitle}</h1>
        <p className="max-w-2xl text-sm text-[#4f6970] dark:text-[#9cb6bc]">{t.multiSubtitle}</p>
        <p className="text-xs text-[#607b82] dark:text-[#86a3aa]">{t.costNote}</p>
      </div>

      {/* Connect more AI providers guide */}
      <section className="rounded-xl border border-[#d5e0e3] dark:border-[#243d44] bg-white dark:bg-[#13262b]">
        <button
          type="button"
          onClick={() => setShowProvidersGuide((v) => !v)}
          className="flex w-full items-center justify-between gap-3 px-4 py-3 text-start cursor-pointer"
        >
          <div className="flex items-center gap-2.5">
            <Users className="h-4 w-4 text-[#14272b] dark:text-[#f5c120]" />
            <span className="text-sm font-semibold text-[#14272b] dark:text-white">
              {t.providersGuideTitle}
            </span>
            <span className="text-xs font-mono text-[#567178] dark:text-[#93aeb4] tabular-nums">
              {providers.filter((p) => p.configured).length}/{providers.length}{' '}
              {lang === 'fa' ? 'فعال' : 'active'}
            </span>
          </div>
          {showProvidersGuide ? (
            <ChevronUp className="h-4 w-4 text-[#567178]" />
          ) : (
            <ChevronDown className="h-4 w-4 text-[#567178]" />
          )}
        </button>
        {showProvidersGuide && (
          <div className="border-t border-[#e5edf0] dark:border-[#1f373e] px-4 py-4 space-y-3">
            <p className="text-xs text-[#4f6970] dark:text-[#9cb6bc]">{t.providersGuideDesc}</p>
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {providers.map((p) => (
                <div
                  key={p.id}
                  className="rounded-lg border border-[#d5e0e3] dark:border-[#2a4750] bg-[#f7fafb] dark:bg-[#0f2024] p-3 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#14272b] dark:text-white">{p.name}</span>
                    <span
                      className={`text-[11px] font-semibold ${
                        p.configured
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-[#607b82] dark:text-[#86a3aa]'
                      }`}
                    >
                      {p.configured ? (lang === 'fa' ? 'متصل' : 'Active') : lang === 'fa' ? 'تنظیم‌نشده' : 'Not set'}
                    </span>
                  </div>
                  <p className="text-[11px] font-mono text-[#567178] dark:text-[#93aeb4] break-words">
                    {p.setupHint}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      <form
        onSubmit={handleRun}
        className="rounded-2xl border border-[#d5e0e3] dark:border-[#243d44] bg-white dark:bg-[#13262b] p-5 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#edf3f5] dark:bg-[#0d1c20] p-1">
            {(['debate', 'parallel', 'sequential'] as WorkflowMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setWorkflowMode(mode)}
                className={`rounded-md px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
                  workflowMode === mode
                    ? 'bg-white dark:bg-[#1c363d] text-[#14272b] dark:text-white shadow-sm'
                    : 'text-[#557178] dark:text-[#8faab1]'
                }`}
              >
                {mode === 'debate'
                  ? t.workflowDebate
                  : mode === 'parallel'
                    ? t.workflowParallel
                    : t.workflowSequential}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs text-[#3b575e] dark:text-[#adc5cb]">
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={synthesize || workflowMode === 'debate'}
                disabled={workflowMode === 'debate'}
                onChange={(e) => setSynthesize(e.target.checked)}
                className="accent-[#14272b] dark:accent-[#f5c120]"
              />
              <span>{t.synthesizeToggle}</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={shareMemory}
                onChange={(e) => setShareMemory(e.target.checked)}
                className="accent-[#14272b] dark:accent-[#f5c120]"
              />
              <span>{t.sharedMemoryToggle}</span>
            </label>
          </div>
        </div>

        {workflowMode === 'debate' && (
          <p className="rounded-lg border border-[#e5d599] dark:border-[#5e4f1c] bg-[#fffbeb] dark:bg-[#1f2412] px-3 py-2 text-xs text-[#4f4720] dark:text-[#e3d79e]">
            {t.workflowDebateHint}
          </p>
        )}

        {/* Quick AI team presets */}
        <div className="flex flex-wrap items-center gap-2 border-b border-[#e5edf0] dark:border-[#1f373e] pb-4">
          <span className="text-xs font-medium text-[#567178] dark:text-[#93aeb4]">
            {t.teamPresetsLabel}:
          </span>
          <button
            type="button"
            onClick={() => applyTeamPreset('dev')}
            className="rounded-md border border-[#d5e0e3] dark:border-[#2a4750] bg-[#f7fafb] dark:bg-[#0f2024] px-3 py-1 text-xs font-medium text-[#14272b] dark:text-white hover:border-[#f5c120] cursor-pointer"
          >
            {t.presetDev}
          </button>
          <button
            type="button"
            onClick={() => applyTeamPreset('debug')}
            className="rounded-md border border-[#d5e0e3] dark:border-[#2a4750] bg-[#f7fafb] dark:bg-[#0f2024] px-3 py-1 text-xs font-medium text-[#14272b] dark:text-white hover:border-[#f5c120] cursor-pointer"
          >
            {t.presetDebug}
          </button>
          <button
            type="button"
            onClick={() => applyTeamPreset('design')}
            className="rounded-md border border-[#d5e0e3] dark:border-[#2a4750] bg-[#f7fafb] dark:bg-[#0f2024] px-3 py-1 text-xs font-medium text-[#14272b] dark:text-white hover:border-[#f5c120] cursor-pointer"
          >
            {t.presetDesign}
          </button>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold text-[#14272b] dark:text-white">{t.participantsTitle}</h2>
            <button
              type="button"
              disabled={participants.length >= 5}
              onClick={handleAdd}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#244952] dark:text-[#9bd4e2] disabled:opacity-40 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              {t.addParticipant}
            </button>
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {participants.map((p, idx) => (
              <div
                key={idx}
                className="flex items-center gap-2 rounded-lg border border-[#d5e0e3] dark:border-[#2a4750] bg-[#f7fafb] dark:bg-[#0f2024] p-2"
              >
                <div className="flex-1 space-y-1.5 min-w-0">
                  <select
                    aria-label={`Model for participant ${idx + 1}`}
                    value={p.model}
                    onChange={(e) =>
                      setParticipants((prev) =>
                        prev.map((it, i) => (i === idx ? { ...it, model: e.target.value } : it))
                      )
                    }
                    className="w-full rounded border border-[#d5e0e3] dark:border-[#2a4750] bg-white dark:bg-[#13262b] px-2 py-1 text-xs"
                  >
                    {textModels.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label} {m.configured ? '' : lang === 'fa' ? '(کلید نیاز دارد)' : '(Unconfigured)'}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label={`Role for participant ${idx + 1}`}
                    value={p.role}
                    onChange={(e) =>
                      setParticipants((prev) =>
                        prev.map((it, i) => (i === idx ? { ...it, role: e.target.value } : it))
                      )
                    }
                    className="w-full rounded border border-[#d5e0e3] dark:border-[#2a4750] bg-white dark:bg-[#13262b] px-2 py-1 text-xs"
                  >
                    {ROLE_OPTIONS.map((r) => (
                      <option key={r.id} value={r.id}>
                        {lang === 'fa' ? r.fa : r.id}
                      </option>
                    ))}
                  </select>
                </div>
                {participants.length > 1 && (
                  <button
                    type="button"
                    aria-label={`Remove participant ${idx + 1}`}
                    onClick={() => setParticipants((prev) => prev.filter((_, i) => i !== idx))}
                    className="p-1.5 text-rose-700 dark:text-rose-400 hover:opacity-75 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        <textarea
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          rows={3}
          placeholder={t.multiPromptPlaceholder}
          className="w-full rounded-lg border border-[#cedbe0] dark:border-[#2a4750] bg-[#f7fafb] dark:bg-[#0f2024] p-3 text-sm"
        />

        {error && (
          <div role="alert" className="rounded-lg border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 p-3 text-xs text-rose-800 dark:text-rose-200">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={running || !prompt.trim()}
          className="inline-flex items-center gap-2 rounded-lg bg-[#f5c120] px-5 py-2.5 text-sm font-bold text-[#14272b] hover:bg-[#e5b31a] disabled:opacity-45 cursor-pointer"
        >
          <Play className="h-4 w-4" />
          {running ? t.runningMulti : t.runMultiBtn}
        </button>
      </form>

      {/* Final Synthesis */}
      {synthesis && (
        <section className="rounded-2xl border border-[#e2c254] dark:border-[#6e5a16] bg-[#fffbeb] dark:bg-[#1f2412] p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[#14272b] dark:text-[#f5c120]">
              {t.finalSynthesisTitle}
            </h2>
            <span className="text-xs font-mono text-[#5b6944] dark:text-[#c7bc83] tabular-nums">
              {synthesis.model} · {formatDurationMs(synthesis.durationMs)}
            </span>
          </div>
          {synthesis.status === 'ok' && synthesis.text ? (
            <>
              <MessageRenderer content={synthesis.text} lang={lang} />
              <div className="flex items-center gap-4 border-t border-[#e8d99b] dark:border-[#4b3f16] pt-3 text-xs">
                <button
                  type="button"
                  onClick={async () => {
                    await navigator.clipboard.writeText(synthesis.text || '');
                    setCopiedId(synthesis.id);
                    setTimeout(() => setCopiedId(null), 1500);
                  }}
                  className="inline-flex items-center gap-1 font-medium text-[#244952] dark:text-[#e3d79e] cursor-pointer"
                >
                  {copiedId === synthesis.id ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedId === synthesis.id ? t.copied : t.copyMsg}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onFollowUpInStudio(`Continue from this team consensus:\n\n${synthesis.text?.slice(0, 1800)}`)
                  }
                  className="inline-flex items-center gap-1 font-medium text-[#14272b] dark:text-[#f5c120] cursor-pointer"
                >
                  {t.sendToAnother}
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </>
          ) : (
            <p className="text-xs text-rose-700 dark:text-rose-400">{synthesis.error}</p>
          )}
        </section>
      )}

      {/* Round 1 results */}
      {results.length > 0 && (
        <section className="space-y-4">
          {critiqueResults.length > 0 && (
            <h2 className="text-sm font-bold text-[#14272b] dark:text-white">{t.round1Title}</h2>
          )}
          <div className="grid gap-5 md:grid-cols-2">{results.map(renderResultCard)}</div>
        </section>
      )}

      {/* Round 2 peer critiques (Team Debate mode) */}
      {critiqueResults.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <MessageSquare className="h-4 w-4 text-[#14272b] dark:text-[#f5c120]" />
            <h2 className="text-sm font-bold text-[#14272b] dark:text-white">{t.round2Title}</h2>
          </div>
          <div className="grid gap-5 md:grid-cols-2">{critiqueResults.map(renderResultCard)}</div>
        </section>
      )}
    </div>
  );
};
