import React, { useState } from 'react';
import { FolderPlus, MessageSquare, Trash2 } from 'lucide-react';
import type { Lang } from '../i18n/translations';
import { TRANSLATIONS } from '../i18n/translations';
import type { ConversationRecord, ProjectRecord } from '../types';

interface ProjectsViewProps {
  lang: Lang;
  isSignedIn: boolean;
  onSignIn: () => void;
  projects: ProjectRecord[];
  activeProjectId: string;
  onSelectProject: (id: string) => void;
  onCreateProject: (input: { name: string; description: string; robloxPlaceName: string }) => Promise<void>;
  onDeleteProject: (id: string) => Promise<void>;
  conversations: ConversationRecord[];
  onOpenConversation: (conv: ConversationRecord) => void;
  onDeleteConversation: (id: string) => Promise<void>;
}

export const ProjectsView: React.FC<ProjectsViewProps> = ({
  lang,
  isSignedIn,
  onSignIn,
  projects,
  activeProjectId,
  onSelectProject,
  onCreateProject,
  onDeleteProject,
  conversations,
  onOpenConversation,
  onDeleteConversation,
}) => {
  const t = TRANSLATIONS[lang];
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [robloxPlaceName, setRobloxPlaceName] = useState('');
  const [saving, setSaving] = useState(false);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || saving) return;
    setSaving(true);
    try {
      await onCreateProject({
        name: name.trim(),
        description: description.trim(),
        robloxPlaceName: robloxPlaceName.trim(),
      });
      setName('');
      setDescription('');
      setRobloxPlaceName('');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-6 py-10 space-y-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <h1 className="font-display-aark text-3xl text-[#14272b] dark:text-white">{t.projectsTitle}</h1>
          <p className="max-w-2xl text-sm text-[#4f6970] dark:text-[#9cb6bc]">{t.projectsSubtitle}</p>
        </div>
        {!isSignedIn && (
          <button
            type="button"
            onClick={onSignIn}
            className="rounded-lg bg-[#f5c120] px-4 py-2.5 text-sm font-bold text-[#14272b] cursor-pointer"
          >
            {t.signIn}
          </button>
        )}
      </div>

      {!isSignedIn && (
        <div className="rounded-xl border border-[#d5e0e3] dark:border-[#243d44] bg-white dark:bg-[#13262b] p-4 text-sm text-[#486269] dark:text-[#a2bcc2]">
          {t.signInToSave}
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-12">
        <form
          onSubmit={handleCreate}
          className="lg:col-span-5 rounded-2xl border border-[#d5e0e3] dark:border-[#243d44] bg-white dark:bg-[#13262b] p-5 space-y-3 h-fit"
        >
          <h2 className="flex items-center gap-2 text-sm font-bold text-[#14272b] dark:text-white">
            <FolderPlus className="h-4 w-4" />
            {t.createProject}
          </h2>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t.projectNamePlaceholder}
            className="w-full rounded-lg border border-[#cedbe0] dark:border-[#2a4750] bg-[#f7fafb] dark:bg-[#0f2024] px-3 py-2 text-sm"
          />
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={3}
            placeholder={t.projectDescPlaceholder}
            className="w-full rounded-lg border border-[#cedbe0] dark:border-[#2a4750] bg-[#f7fafb] dark:bg-[#0f2024] px-3 py-2 text-sm"
          />
          <input
            type="text"
            value={robloxPlaceName}
            onChange={(e) => setRobloxPlaceName(e.target.value)}
            placeholder={t.placeNamePlaceholder}
            className="w-full rounded-lg border border-[#cedbe0] dark:border-[#2a4750] bg-[#f7fafb] dark:bg-[#0f2024] px-3 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={!name.trim() || saving}
            className="w-full rounded-lg bg-[#14272b] dark:bg-[#f5c120] py-2.5 text-sm font-semibold text-white dark:text-[#14272b] disabled:opacity-45 cursor-pointer"
          >
            {t.createProject}
          </button>
        </form>

        <div className="lg:col-span-7 space-y-8">
          <section className="space-y-3">
            <h2 className="text-base font-bold text-[#14272b] dark:text-white">{t.navProjects}</h2>
            {projects.length === 0 ? (
              <p className="text-sm text-[#577178] dark:text-[#90abb2]">{t.noProjectsYet}</p>
            ) : (
              <ul className="divide-y divide-[#d5e0e3] dark:divide-[#243d44] rounded-xl border border-[#d5e0e3] dark:border-[#243d44] bg-white dark:bg-[#13262b]">
                {projects.map((p) => {
                  const active = p.id === activeProjectId;
                  return (
                    <li key={p.id} className="flex items-start justify-between gap-4 p-4">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onSelectProject(p.id)}
                            className="text-sm font-bold text-[#14272b] dark:text-white hover:underline cursor-pointer text-start"
                          >
                            {p.name}
                          </button>
                          {active && (
                            <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                              · Active
                            </span>
                          )}
                        </div>
                        {p.description && (
                          <p className="text-xs text-[#4f6970] dark:text-[#9cb6bc]">{p.description}</p>
                        )}
                        {p.robloxPlaceName && (
                          <p className="text-[11px] font-mono text-[#627d84] dark:text-[#86a3aa]">
                            Place: {p.robloxPlaceName}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        aria-label={`${t.deleteLabel} ${p.name}`}
                        onClick={() => onDeleteProject(p.id)}
                        className="text-rose-700 dark:text-rose-400 hover:opacity-75 cursor-pointer p-1"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="space-y-3">
            <h2 className="flex items-center gap-2 text-base font-bold text-[#14272b] dark:text-white">
              <MessageSquare className="h-4 w-4" />
              {t.savedConversations}
            </h2>
            {conversations.length === 0 ? (
              <p className="text-sm text-[#577178] dark:text-[#90abb2]">{t.emptyConversations}</p>
            ) : (
              <ul className="divide-y divide-[#d5e0e3] dark:divide-[#243d44] rounded-xl border border-[#d5e0e3] dark:border-[#243d44] bg-white dark:bg-[#13262b]">
                {conversations.map((c) => (
                  <li key={c.id} className="flex items-center justify-between gap-4 p-4">
                    <div>
                      <button
                        type="button"
                        onClick={() => onOpenConversation(c)}
                        className="text-sm font-semibold text-[#14272b] dark:text-white hover:underline cursor-pointer text-start"
                      >
                        {c.title}
                      </button>
                      <p className="text-xs text-[#567178] dark:text-[#92aeb4]">
                        {c.mode} · {c.model}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => onOpenConversation(c)}
                        className="text-xs font-medium text-[#244952] dark:text-[#9bd4e2] cursor-pointer"
                      >
                        {t.loadConversation}
                      </button>
                      <button
                        type="button"
                        aria-label={`${t.deleteLabel} ${c.title}`}
                        onClick={() => onDeleteConversation(c.id)}
                        className="text-rose-700 dark:text-rose-400 p-1 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
