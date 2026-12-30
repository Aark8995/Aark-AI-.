import { useCallback, useEffect, useState } from 'react';
import {
  Download,
  LogIn,
  LogOut,
  Menu,
  Moon,
  Smartphone,
  Sun,
  WifiOff,
  X,
} from 'lucide-react';
import {
  addDoc,
  auth,
  collection,
  db,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  googleProvider,
  handleFirestoreError,
  limit,
  onAuthStateChanged,
  OperationType,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  signInWithPopup,
  signOut,
  testConnection,
  updateDoc,
  where,
  type User,
} from './firebase';
import { AarkRobotMark } from './components/AarkLogo';
import { LandingView } from './components/LandingView';
import { StudioView } from './components/StudioView';
import { ImageStudioView } from './components/ImageStudioView';
import { MultiAiView } from './components/MultiAiView';
import { ProjectsView } from './components/ProjectsView';
import { usePWAInstall } from './hooks/usePWAInstall';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { TRANSLATIONS, type Lang } from './i18n/translations';
import { sanitizeId } from './utils/aarkCore';
import type {
  ActivityEntry,
  AppRoute,
  BridgeStatus,
  ChatMessage,
  ConversationRecord,
  ProjectRecord,
  ProviderStatusItem,
  StudioMode,
} from './types';

function readRouteFromPath(): AppRoute {
  const path = window.location.pathname;
  if (path.startsWith('/studio')) return 'studio';
  if (path.startsWith('/images')) return 'images';
  if (path.startsWith('/multi-ai')) return 'multi-ai';
  if (path.startsWith('/projects')) return 'projects';
  return 'home';
}

export default function App() {
  const [route, setRoute] = useState<AppRoute>(readRouteFromPath);
  const [lang, setLang] = useState<Lang>(() =>
    localStorage.getItem('aark_lang') === 'fa' ? 'fa' : 'en'
  );
  const [theme, setTheme] = useState<'light' | 'dark'>(() =>
    localStorage.getItem('aark_theme') === 'dark' ? 'dark' : 'light'
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  const [studioInitMode, setStudioInitMode] = useState<StudioMode>('assistant');
  const [studioInitPrompt, setStudioInitPrompt] = useState('');

  // Auth & Firestore state
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState('');

  // Live backend status
  const [providers, setProviders] = useState<ProviderStatusItem[]>([]);
  const [bridgeStatus, setBridgeStatus] = useState<BridgeStatus | null>(null);

  // Workspace data
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [activeProjectId, setActiveProjectId] = useState('');
  const [conversations, setConversations] = useState<ConversationRecord[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isSending, setIsSending] = useState(false);
  const [activity, setActivity] = useState<ActivityEntry[]>([]);
  const [downloadingZip, setDownloadingZip] = useState(false);

  const handleDownloadZip = async () => {
    if (downloadingZip) return;
    setDownloadingZip(true);
    setAuthError('');
    try {
      const resp = await fetch('/api/source-zip');
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'aark-ai-source.zip';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      setAuthError(
        lang === 'fa'
          ? 'دانلود فایل ZIP ناموفق بود. لطفاً دوباره تلاش کنید.'
          : `Could not download ZIP: ${err instanceof Error ? err.message : 'Network error'}`
      );
    } finally {
      setDownloadingZip(false);
    }
  };

  const isOnline = useOnlineStatus();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const t = TRANSLATIONS[lang];

  // Sync RTL/LTR, notranslate guard & theme class to <html>
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'fa' ? 'rtl' : 'ltr';
    document.documentElement.setAttribute('translate', 'no');
    document.documentElement.classList.add('notranslate');
    localStorage.setItem('aark_lang', lang);
  }, [lang]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    localStorage.setItem('aark_theme', theme);
  }, [theme]);

  // History navigation sync
  useEffect(() => {
    const onPop = () => setRoute(readRouteFromPath());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // Test Firestore connection on boot
  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      setAuthReady(true);
      if (u && u.emailVerified) {
        try {
          const ref = doc(db, 'users', u.uid);
          const snap = await getDoc(ref);
          if (!snap.exists()) {
            await setDoc(ref, {
              uid: u.uid,
              displayName: (u.displayName || 'Developer').slice(0, 120),
              ...(u.email ? { email: u.email.slice(0, 200) } : {}),
              language: lang,
              theme,
              defaultModel: 'gemini-helium',
              preferredProvider: 'gemini',
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          } else {
            const data = snap.data();
            if (data.language === 'fa' || data.language === 'en') setLang(data.language);
            if (data.theme === 'dark' || data.theme === 'light') setTheme(data.theme);
          }
        } catch (err) {
          console.error('Profile sync skipped:', err);
        }
      }
    });
    return () => unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const refreshProviders = useCallback(async () => {
    try {
      const r = await fetch('/api/providers/status');
      if (r.ok) {
        const data = await r.json();
        setProviders(data.providers || []);
      }
    } catch {
      // Leave current state intact when offline
    }
  }, []);

  const refreshBridge = useCallback(async () => {
    try {
      const r = await fetch('/api/bridge/status');
      if (r.ok) {
        setBridgeStatus(await r.json());
      }
    } catch {
      // Leave current state intact when offline
    }
  }, []);

  useEffect(() => {
    refreshProviders();
    refreshBridge();
  }, [refreshProviders, refreshBridge]);

  // Load user-scoped Firestore collections once authenticated
  useEffect(() => {
    if (!authReady || !user) {
      setProjects([]);
      setConversations([]);
      return;
    }
    const loadUserData = async () => {
      try {
        const projSnap = await getDocs(
          query(
            collection(db, 'projects'),
            where('ownerId', '==', user.uid),
            limit(30)
          )
        );
        const loadedProjects: ProjectRecord[] = projSnap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            name: String(data.name || ''),
            description: String(data.description || ''),
            memoryNotes: String(data.memoryNotes || ''),
            robloxPlaceName: data.robloxPlaceName ? String(data.robloxPlaceName) : undefined,
            updatedAt: data.updatedAt?.toDate?.()?.toISOString?.() || new Date().toISOString(),
          };
        });
        setProjects(loadedProjects);
        if (loadedProjects.length > 0 && !activeProjectId) {
          setActiveProjectId(loadedProjects[0].id);
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'projects');
      }

      try {
        const convSnap = await getDocs(
          query(
            collection(db, 'conversations'),
            where('ownerId', '==', user.uid),
            limit(30)
          )
        );
        const loadedConvs: ConversationRecord[] = convSnap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            projectId: data.projectId ? String(data.projectId) : undefined,
            title: String(data.title || 'Conversation'),
            mode: (data.mode || 'assistant') as StudioMode,
            model: String(data.model || 'gemini-helium'),
            updatedAt: data.updatedAt?.toDate?.()?.toISOString?.() || new Date().toISOString(),
          };
        });
        setConversations(loadedConvs);
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'conversations');
      }

      try {
        const logSnap = await getDocs(
          query(
            collection(db, 'activityLogs'),
            where('ownerId', '==', user.uid),
            orderBy('createdAt', 'desc'),
            limit(25)
          )
        );
        setActivity(
          logSnap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              action: String(data.action || ''),
              targetName: String(data.targetName || ''),
              details: String(data.details || ''),
              createdAt: data.createdAt?.toDate?.()?.toISOString?.() || new Date().toISOString(),
            };
          })
        );
      } catch {
        // Composite index may not exist yet; keep session activity working cleanly
      }
    };
    loadUserData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, user?.uid]);

  const navigate = (next: AppRoute, opts?: { mode?: StudioMode; prompt?: string }) => {
    setRoute(next);
    setMobileMenuOpen(false);
    if (opts?.mode) setStudioInitMode(opts.mode);
    if (opts?.prompt) setStudioInitPrompt(opts.prompt);
    const targetPath = next === 'home' ? '/' : `/${next}`;
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const logActivity = async (action: string, targetName: string, details: string) => {
    const entry: ActivityEntry = {
      id: `act-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      action,
      targetName,
      details,
      createdAt: new Date().toISOString(),
    };
    setActivity((prev) => [entry, ...prev].slice(0, 40));

    if (user && user.emailVerified) {
      try {
        await addDoc(collection(db, 'activityLogs'), {
          ownerId: user.uid,
          action: action.slice(0, 60),
          targetName: targetName.slice(0, 160),
          details: details.slice(0, 500),
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        console.error('Activity log cloud write failed:', err);
      }
    }
  };

  const handleSignIn = async () => {
    setAuthError('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Google sign-in was cancelled.');
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const handleSendMessage = async ({
    prompt,
    mode,
    model,
    projectMemory,
  }: {
    prompt: string;
    mode: StudioMode;
    model: string;
    projectMemory: string;
  }) => {
    const userMsg: ChatMessage = {
      id: `m-${Date.now()}`,
      role: 'user',
      content: prompt,
      mode,
      model,
      createdAt: new Date().toISOString(),
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setIsSending(true);

    try {
      const resp = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt,
          mode,
          model,
          language: lang,
          projectMemory,
          history: messages.slice(-8).map((m) => ({ role: m.role, content: m.content })),
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || `Server error (${resp.status})`);
      }
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: data.text || '(Empty response)',
          mode,
          model: data.model,
          durationMs: data.durationMs,
          createdAt: new Date().toISOString(),
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          content: err instanceof Error ? err.message : 'Request failed. Check server provider settings.',
          mode,
          model,
          createdAt: new Date().toISOString(),
          error: true,
        },
      ]);
    } finally {
      setIsSending(false);
    }
  };

  const handleCreateProject = async (input: {
    name: string;
    description: string;
    robloxPlaceName: string;
  }) => {
    const id = sanitizeId(`proj-${Date.now()}`);
    if (user && user.emailVerified) {
      try {
        await setDoc(doc(db, 'projects', id), {
          ownerId: user.uid,
          name: input.name.slice(0, 120),
          description: input.description.slice(0, 2000),
          memoryNotes: '',
          ...(input.robloxPlaceName ? { robloxPlaceName: input.robloxPlaceName.slice(0, 120) } : {}),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `projects/${id}`);
      }
    }
    const created: ProjectRecord = {
      id,
      name: input.name,
      description: input.description,
      memoryNotes: '',
      robloxPlaceName: input.robloxPlaceName || undefined,
      updatedAt: new Date().toISOString(),
    };
    setProjects((prev) => [created, ...prev]);
    setActiveProjectId(id);
    logActivity('create_project', input.name, 'Created Roblox project workspace.');
  };

  const handleDeleteProject = async (id: string) => {
    if (user && user.emailVerified) {
      try {
        await deleteDoc(doc(db, 'projects', id));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `projects/${id}`);
      }
    }
    setProjects((prev) => prev.filter((p) => p.id !== id));
    if (activeProjectId === id) setActiveProjectId('');
  };

  const handleUpdateProjectMemory = async (projectId: string, notes: string) => {
    if (user && user.emailVerified) {
      try {
        await updateDoc(doc(db, 'projects', projectId), {
          memoryNotes: notes.slice(0, 8000),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `projects/${projectId}`);
      }
    }
    setProjects((prev) =>
      prev.map((p) => (p.id === projectId ? { ...p, memoryNotes: notes, updatedAt: new Date().toISOString() } : p))
    );
    logActivity('save_memory', projectId, 'Updated project memory context.');
  };

  const handleSaveConversation = async (title: string, mode: StudioMode, model: string) => {
    if (!user || !user.emailVerified || messages.length === 0) return;
    const convId = sanitizeId(`conv-${Date.now()}`);
    try {
      await setDoc(doc(db, 'conversations', convId), {
        ownerId: user.uid,
        ...(activeProjectId ? { projectId: activeProjectId } : {}),
        title: title.slice(0, 160),
        mode,
        model,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      for (const m of messages.slice(-20)) {
        const msgId = sanitizeId(`msg-${m.id}`);
        await setDoc(doc(db, 'conversations', convId, 'messages', msgId), {
          ownerId: user.uid,
          role: m.role,
          content: m.content.slice(0, 24000),
          mode: m.mode,
          ...(m.model ? { model: m.model.slice(0, 100) } : {}),
          createdAt: serverTimestamp(),
        });
      }
      setConversations((prev) => [
        { id: convId, projectId: activeProjectId || undefined, title, mode, model, updatedAt: new Date().toISOString() },
        ...prev,
      ]);
      logActivity('save_chat', title, `Saved ${messages.length} messages.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `conversations/${convId}`);
    }
  };

  const handleOpenConversation = async (conv: ConversationRecord) => {
    if (user) {
      try {
        const snap = await getDocs(
          query(
            collection(db, 'conversations', conv.id, 'messages'),
            where('ownerId', '==', user.uid),
            limit(50)
          )
        );
        const loaded: ChatMessage[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              role: (data.role === 'user' ? 'user' : 'assistant') as 'user' | 'assistant',
              content: String(data.content || ''),
              mode: (data.mode || conv.mode) as StudioMode,
              model: data.model ? String(data.model) : undefined,
              createdAt: data.createdAt?.toDate?.()?.toISOString?.() || '',
            };
          })
          .sort((a, b) => (a.createdAt > b.createdAt ? 1 : -1));
        setMessages(loaded);
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, `conversations/${conv.id}/messages`);
      }
    }
    navigate('studio', { mode: conv.mode });
  };

  const handleDeleteConversation = async (id: string) => {
    if (user && user.emailVerified) {
      try {
        await deleteDoc(doc(db, 'conversations', id));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `conversations/${id}`);
      }
    }
    setConversations((prev) => prev.filter((c) => c.id !== id));
  };

  const handleQueueBridgeJob = async (payload: {
    title: string;
    luauCode: string;
    kind: 'script' | 'blueprint';
    targetService: string;
  }) => {
    const resp = await fetch('/api/bridge/queue', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...payload, approved: true }),
    });
    if (resp.ok) {
      logActivity('bridge_queue', payload.title, `Queued approved ${payload.kind} for ${payload.targetService}.`);
      refreshBridge();
    }
  };

  const handleSaveImageMeta = async (meta: {
    prompt: string;
    category: string;
    aspectRatio: string;
    provider: string;
    model: string;
    operation: 'generate' | 'edit';
    localAssetId: string;
  }) => {
    if (!user || !user.emailVerified) return;
    const id = sanitizeId(`img-${Date.now()}`);
    try {
      await setDoc(doc(db, 'imageItems', id), {
        ownerId: user.uid,
        ...(activeProjectId ? { projectId: activeProjectId } : {}),
        prompt: meta.prompt.slice(0, 2000),
        category: meta.category.slice(0, 80),
        aspectRatio: meta.aspectRatio.slice(0, 20),
        provider: meta.provider.slice(0, 40),
        model: meta.model.slice(0, 100),
        operation: meta.operation,
        localAssetId: meta.localAssetId.slice(0, 128),
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      console.error('Image metadata sync skipped:', err);
    }
  };

  const navItems: Array<{ id: AppRoute; label: string }> = [
    { id: 'home', label: t.navHome },
    { id: 'studio', label: t.navStudio },
    { id: 'images', label: t.navImages },
    { id: 'multi-ai', label: t.navMultiAi },
    { id: 'projects', label: t.navProjects },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#edf3f5] dark:bg-[#0c181b] text-[#14272b] dark:text-[#e6eef0]">
      {/* Sticky Top Navigation Header — clean 3-zone contract */}
      <header className="sticky top-0 z-40 h-[61px] border-b border-[#223d44] bg-[#14272b] text-white">
        <div className="mx-auto flex h-full max-w-[1600px] items-center justify-between gap-4 px-4 sm:px-6">
          {/* Zone 1: Brand mark */}
          <button
            type="button"
            onClick={() => navigate('home')}
            className="inline-flex items-center gap-2.5 text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            <AarkRobotMark size={26} />
            <span className="font-display-aark text-base sm:text-lg">{t.brand}</span>
          </button>

          {/* Zone 2: 5 clean single-line navigation links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#b9d0d6]">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer py-1 border-b-2 ${
                  route === item.id
                    ? 'border-[#f5c120] text-white'
                    : 'border-transparent hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: Compact Utility & Primary Action */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setLang((l) => (l === 'en' ? 'fa' : 'en'))}
              aria-label={t.langSwitchLabel}
              className="rounded-md px-2.5 py-1.5 text-xs font-medium text-[#d5e7eb] hover:bg-[#1f3b41] whitespace-nowrap cursor-pointer"
            >
              {t.langSwitch}
            </button>
            <button
              type="button"
              onClick={() => setTheme((th) => (th === 'light' ? 'dark' : 'light'))}
              aria-label={theme === 'light' ? t.themeDark : t.themeLight}
              className="flex h-8 w-8 items-center justify-center rounded-md text-[#d5e7eb] hover:bg-[#1f3b41] cursor-pointer"
            >
              {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={handleDownloadZip}
              disabled={downloadingZip}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg bg-[#f5c120] px-3 py-1.5 text-xs font-bold text-[#14272b] hover:bg-[#e5b31a] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              {downloadingZip ? (lang === 'fa' ? 'در حال آماده‌سازی…' : 'Preparing…') : t.downloadZip}
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((o) => !o)}
              aria-label="Toggle navigation menu"
              className="flex md:hidden h-8 w-8 items-center justify-center rounded-md text-[#d5e7eb] hover:bg-[#1f3b41] cursor-pointer"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Mobile navigation drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-b border-[#223d44] bg-[#14272b] px-4 py-3 space-y-2">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={`block w-full rounded-lg px-3 py-2 text-start text-sm font-medium cursor-pointer ${
                  route === item.id ? 'bg-[#1f3c42] text-[#f5c120]' : 'text-[#d1e3e7]'
                }`}
              >
                {item.label}
              </button>
            ))}
            <div className="flex flex-wrap gap-2 pt-2 border-t border-[#223d44]">
              <button
                type="button"
                onClick={handleDownloadZip}
                disabled={downloadingZip}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#f5c120] px-3 py-1.5 text-xs font-bold text-[#14272b] disabled:opacity-60 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                {downloadingZip ? (lang === 'fa' ? 'در حال آماده‌سازی…' : 'Preparing…') : t.downloadZip}
              </button>
              {user ? (
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#3a5c64] px-3 py-1.5 text-xs text-white"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  {t.signOut}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleSignIn}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#3a5c64] px-3 py-1.5 text-xs text-white"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  {t.signIn}
                </button>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Secondary slim account/PWA bar (keeps top header strictly 3-zone) */}
      {authError && (
        <div role="alert" className="bg-rose-100 dark:bg-rose-950/60 px-4 py-2 text-xs text-rose-800 dark:text-rose-200 text-center">
          {authError}
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1">
        {route === 'home' && (
          <LandingView lang={lang} onNavigate={navigate} onLogActivity={logActivity} />
        )}
        {route === 'studio' && (
          <StudioView
            lang={lang}
            initialMode={studioInitMode}
            initialPrompt={studioInitPrompt}
            providers={providers}
            onRefreshProviders={refreshProviders}
            projects={projects}
            activeProjectId={activeProjectId}
            onSelectProject={setActiveProjectId}
            onUpdateProjectMemory={handleUpdateProjectMemory}
            messages={messages}
            onSendMessage={handleSendMessage}
            onEditMessage={(id, content) =>
              setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, content } : m)))
            }
            onClearChat={() => setMessages([])}
            onSaveConversation={handleSaveConversation}
            isSending={isSending}
            isSignedIn={Boolean(user)}
            activity={activity}
            onLogActivity={logActivity}
            bridgeStatus={bridgeStatus}
            onRefreshBridge={refreshBridge}
            onQueueBridgeJob={handleQueueBridgeJob}
          />
        )}
        {route === 'images' && (
          <ImageStudioView lang={lang} providers={providers} onSaveMeta={handleSaveImageMeta} />
        )}
        {route === 'multi-ai' && (
          <MultiAiView
            lang={lang}
            providers={providers}
            projects={projects}
            activeProjectId={activeProjectId}
            onFollowUpInStudio={(followUp) => navigate('studio', { mode: 'assistant', prompt: followUp })}
          />
        )}
        {route === 'projects' && (
          <ProjectsView
            lang={lang}
            isSignedIn={Boolean(user)}
            onSignIn={handleSignIn}
            projects={projects}
            activeProjectId={activeProjectId}
            onSelectProject={setActiveProjectId}
            onCreateProject={handleCreateProject}
            onDeleteProject={handleDeleteProject}
            conversations={conversations}
            onOpenConversation={handleOpenConversation}
            onDeleteConversation={handleDeleteConversation}
          />
        )}
      </main>

      {/* Quiet Footer with Account, PWA Install & Disclaimer */}
      <footer className="border-t border-[#d5e0e3] dark:border-[#1f373e] bg-white dark:bg-[#0f1f23] px-6 py-6">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-4 text-xs text-[#547077] dark:text-[#92aeb4]">
          <div className="flex items-center gap-2.5">
            <AarkRobotMark size={20} />
            <span className="font-display-aark font-bold text-[#14272b] dark:text-white">{t.brand}</span>
            <span aria-hidden="true">·</span>
            <span>{t.footerDisclaimer}</span>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            {!isInstalled && isInstallable && (
              <button
                type="button"
                onClick={install}
                className="inline-flex items-center gap-1.5 font-semibold text-[#14272b] dark:text-[#f5c120] hover:underline cursor-pointer"
              >
                <Smartphone className="h-3.5 w-3.5" />
                {t.installApp}
              </button>
            )}
            {!isInstalled && !isInstallable && isIOS && (
              <button
                type="button"
                onClick={() => setShowIOSGuide(true)}
                className="inline-flex items-center gap-1.5 font-semibold text-[#14272b] dark:text-[#f5c120] hover:underline cursor-pointer"
              >
                <Smartphone className="h-3.5 w-3.5" />
                {t.installApp}
              </button>
            )}
            {user ? (
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex items-center gap-1.5 hover:text-[#14272b] dark:hover:text-white cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>{user.displayName || user.email} · {t.signOut}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSignIn}
                className="inline-flex items-center gap-1.5 hover:text-[#14272b] dark:hover:text-white cursor-pointer"
              >
                <LogIn className="h-3.5 w-3.5" />
                {t.signIn}
              </button>
            )}
          </div>
        </div>
      </footer>

      {/* Offline Connectivity Banner */}
      {!isOnline && (
        <div
          role="status"
          className="fixed bottom-4 start-4 z-50 flex items-center gap-2 rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-medium text-white shadow-lg"
        >
          <WifiOff className="h-4 w-4 shrink-0" />
          <span>{t.offlineBanner}</span>
        </div>
      )}

      {/* iOS PWA Install Guide Modal */}
      {showIOSGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-xl border border-[#d5e0e3] dark:border-[#243d44] bg-white dark:bg-[#13262b] p-6 space-y-3">
            <h2 className="text-base font-bold text-[#14272b] dark:text-white">{t.iosInstallTitle}</h2>
            <p className="text-sm text-[#4f6970] dark:text-[#9cb6bc]">{t.iosInstallBody}</p>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="w-full rounded-lg bg-[#f5c120] py-2 text-sm font-semibold text-[#14272b] cursor-pointer"
            >
              {t.close}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
