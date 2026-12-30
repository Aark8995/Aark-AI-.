import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Clock } from 'lucide-react';
import { SAMPLE_BLUEPRINTS } from '../data/blueprints';
import { BlueprintPreview, type BuildStatus } from './BlueprintPreview';
import type { Lang } from '../i18n/translations';
import { TRANSLATIONS } from '../i18n/translations';
import type { AppRoute, StudioMode } from '../types';

interface LandingViewProps {
  lang: Lang;
  onNavigate: (route: AppRoute, opts?: { mode?: StudioMode; prompt?: string }) => void;
  onLogActivity: (action: string, targetName: string, details: string) => void;
}

export const LandingView: React.FC<LandingViewProps> = ({ lang, onNavigate, onLogActivity }) => {
  const t = TRANSLATIONS[lang];
  const [selectedId, setSelectedId] = useState(SAMPLE_BLUEPRINTS[0].id);
  const [statusMap, setStatusMap] = useState<Record<string, BuildStatus>>({});
  const [imgFailed, setImgFailed] = useState(false);

  const selectedBuild =
    SAMPLE_BLUEPRINTS.find((b) => b.id === selectedId) || SAMPLE_BLUEPRINTS[0];
  const status: BuildStatus = statusMap[selectedBuild.id] || 'waiting';

  const setStatus = (next: BuildStatus, action: string, details: string) => {
    setStatusMap((prev) => ({ ...prev, [selectedBuild.id]: next }));
    onLogActivity(action, lang === 'fa' ? selectedBuild.nameFa : selectedBuild.name, details);
  };

  const starters: Array<{ mode: StudioMode; title: string; desc: string; prompt: string }> =
    lang === 'fa'
      ? [
          {
            mode: 'assistant',
            title: t.modeAssistant,
            desc: 'طراحی ساختار بازی و راهنمایی درباره سرویس‌های روبلاکس.',
            prompt: 'چطور یک بازی Obby با ۵۰ مرحله بسازم که به‌روزرسانی آن ساده باشد؟',
          },
          {
            mode: 'coder',
            title: t.modeCoder,
            desc: 'تولید اسکریپت کامل Luau همراه با محل دقیق قرارگیری در اکسپلورر.',
            prompt: 'یک سیستم چک‌پوینت بنویس که مرحله بازیکن را با DataStore ذخیره کند.',
          },
          {
            mode: 'builder',
            title: t.modeBuilder,
            desc: 'تبدیل توصیف به قطعات، ابعاد، مختصات و اسکریپت ساخت.',
            prompt: 'یک پل چوبی کوچک به طول ۴۰ استاد با نرده و دو فانوس طراحی کن.',
          },
          {
            mode: 'debugger',
            title: t.modeDebugger,
            desc: 'تحلیل اسکریپت و پیام خطای Output برای یافتن علت اصلی.',
            prompt: 'هنگام ورود بازیکن این خطا رخ می‌دهد: "attempt to index nil with \'leaderstats\'". علت چیست؟',
          },
          {
            mode: 'designer',
            title: t.modeDesigner,
            desc: 'پیشنهاد طراحی نقشه، نورپردازی، رابط کاربری و حلقه گیم‌پلی.',
            prompt: 'یک کانسپت نقشه جزیره بیابانی با نورپردازی غروب و بازار مرکزی پیشنهاد بده.',
          },
        ]
      : [
          {
            mode: 'assistant',
            title: t.modeAssistant,
            desc: 'Talk through a design problem or learn how a Roblox service works.',
            prompt: 'How should I structure an obby with 50 stages so it stays easy to update?',
          },
          {
            mode: 'coder',
            title: t.modeCoder,
            desc: 'Get a complete Luau script and where it belongs in the game.',
            prompt: 'Write a checkpoint system that saves each player’s stage with DataStore.',
          },
          {
            mode: 'builder',
            title: t.modeBuilder,
            desc: 'Turn a description into parts, sizes, positions and a build script.',
            prompt: 'Build a small wooden bridge, 40 studs long, with rails and two lamps.',
          },
          {
            mode: 'debugger',
            title: t.modeDebugger,
            desc: 'Paste the script and the Output error to find the likely cause.',
            prompt: 'This error appears when a player joins: "attempt to index nil with \'leaderstats\'". What usually causes it?',
          },
          {
            mode: 'designer',
            title: t.modeDesigner,
            desc: 'Plan maps, lighting mood, game interfaces, and core loops.',
            prompt: 'Propose a desert market hub map concept with golden hour lighting and shop stalls.',
          },
        ];

  const readyItems =
    lang === 'fa'
      ? [
          'دستیار، کدنویس، سازنده، دیباگر و طراح دوزبانه (فارسی و انگلیسی)',
          'پیش‌نمایش ایزومتریک سه‌بعدی با تأیید، لغو، واگرد و خروجی واقعی Luau',
          'استودیوی تصویر و فضای کار چندمدلی همزمان و ترتیبی',
          'نصب به‌صورت اپلیکیشن وب پیشرونده (PWA) با صفحه آفلاین',
          'دانلود کامل سورس پروژه در قالب فایل ZIP بدون اطلاعات حساس',
        ]
      : [
          'Bilingual Assistant, Coder, Builder, Debugger, and Designer modes',
          'Rotating isometric blueprint preview with approve, cancel, undo, and Luau export',
          'Image Studio and parallel/sequential Multi-AI orchestration workspace',
          'Installable Progressive Web App (PWA) with bilingual offline fallback',
          'One-click complete source code ZIP export excluding secrets',
        ];

  const configItems =
    lang === 'fa'
      ? [
          'اتصال زنده به OpenAI، Anthropic یا Ollama نیازمند متغیرهای محیطی سرور است',
          'تولید و ویرایش تصویر واقعی نیازمند کلید سرور فعال برای Gemini یا OpenAI است',
          'همگام‌سازی ابری حساب کاربری با ورود گوگل و Firebase فعال می‌شود',
          'اتصال زنده به روبلاکس استودیو نیازمند نصب افزونه محلی و فعال‌سازی HTTP Requests است',
        ]
      : [
          'OpenAI, Anthropic, and Ollama require their server environment variables in .env',
          'Image generation/editing requires an active billing-enabled Gemini or OpenAI key',
          'Cloud account sync works once signed in with Google (Firebase Auth & Firestore)',
          'Live Roblox Studio transfer requires installing the included Luau plugin with HTTP enabled',
        ];

  return (
    <div>
      {/* Hero section matching AARK AI's established slate-teal dot-grid visual identity */}
      <section className="aark-dot-grid text-white">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-6 py-14 lg:grid-cols-12 lg:py-20">
          <div className="lg:col-span-7 space-y-6">
            <h1 className="font-display-aark text-4xl leading-tight tracking-tight text-white sm:text-5xl whitespace-pre-line [text-wrap:balance]">
              {t.heroTitle}
            </h1>
            <p className="max-w-xl text-base leading-relaxed text-[#c6d9de] sm:text-lg">
              {t.heroSubtitle}
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => onNavigate('studio')}
                className="inline-flex items-center gap-2 rounded-lg bg-[#f5c120] px-5 py-3 text-sm font-bold text-[#14272b] hover:bg-[#e7b418] transition-colors cursor-pointer whitespace-nowrap"
              >
                {t.openStudio}
                <ArrowRight className={`h-4 w-4 ${lang === 'fa' ? 'rotate-180' : ''}`} />
              </button>
              <a
                href="#build"
                className="inline-flex items-center gap-2 rounded-lg border border-[#3a5c64] bg-[#1a3136] px-5 py-3 text-sm font-semibold text-white hover:bg-[#223f46] transition-colors whitespace-nowrap"
              >
                {t.watchBuild}
              </a>
            </div>
          </div>

          <div className="lg:col-span-5 flex justify-center">
            {!imgFailed ? (
              <img
                src="/src/assets/images/aark_hero_mascot_1798647692322.jpg"
                alt={t.heroImgAlt}
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full max-w-md rounded-2xl border border-[#244249] object-cover"
              />
            ) : (
              <div className="flex h-72 w-full max-w-md items-center justify-center rounded-2xl border border-[#2d525b] bg-[#193035] text-sm text-[#9ec0c8]">
                AARK Builder Mascot
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Interactive Blueprint Approval Section */}
      <section id="build" className="mx-auto max-w-6xl px-6 py-16 lg:py-20">
        <div className="grid items-start gap-10 lg:grid-cols-12">
          <div className="lg:col-span-7 rounded-2xl border border-[#d5e0e3] dark:border-[#243d44] bg-white dark:bg-[#13262b] p-5 sm:p-6">
            <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label={t.sampleBuild}>
              {SAMPLE_BLUEPRINTS.map((bp) => {
                const active = bp.id === selectedBuild.id;
                return (
                  <button
                    key={bp.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSelectedId(bp.id)}
                    className={`rounded-lg px-3.5 py-2 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#14272b] text-white dark:bg-[#f5c120] dark:text-[#14272b]'
                        : 'border border-[#d5e0e3] dark:border-[#2b4951] bg-transparent text-[#234148] dark:text-[#bfd3d8] hover:bg-[#edf3f5] dark:hover:bg-[#1c363d]'
                    }`}
                  >
                    {lang === 'fa' ? bp.nameFa : bp.name}
                  </button>
                );
              })}
            </div>
            <p className="mb-4 text-sm text-[#4a656c] dark:text-[#9cb6bc]">
              {lang === 'fa' ? selectedBuild.descriptionFa : selectedBuild.description}
            </p>
            <BlueprintPreview
              build={selectedBuild}
              status={status}
              lang={lang}
              onApprove={() => setStatus('approved', 'approve', 'Sample blueprint approved for export.')}
              onCancel={() => setStatus('cancelled', 'cancel', 'Sample blueprint cancelled.')}
              onUndo={() => setStatus('undone', 'undo', 'Sample blueprint restored to waiting state.')}
            />
          </div>

          <div className="lg:col-span-5 space-y-5 lg:pt-8">
            <h2 className="font-display-aark text-3xl leading-tight text-[#14272b] dark:text-white [text-wrap:balance]">
              {t.blueprintTitle}
            </h2>
            <p className="text-base leading-relaxed text-[#455e64] dark:text-[#a6bec4]">
              {t.blueprintSub}
            </p>
            <p className="text-sm leading-relaxed text-[#587279] dark:text-[#8eaab1] border-t border-[#d5e0e3] dark:border-[#243d44] pt-4">
              {t.blueprintNote}
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('images')}
                className="rounded-lg border border-[#c7d5d9] dark:border-[#2c4a52] bg-white dark:bg-[#13262b] px-4 py-2 text-sm font-medium text-[#14272b] dark:text-[#e3eff2] hover:bg-[#e8eff2] dark:hover:bg-[#1b353c] transition-colors cursor-pointer whitespace-nowrap"
              >
                {t.navImages}
              </button>
              <button
                type="button"
                onClick={() => onNavigate('multi-ai')}
                className="rounded-lg border border-[#c7d5d9] dark:border-[#2c4a52] bg-white dark:bg-[#13262b] px-4 py-2 text-sm font-medium text-[#14272b] dark:text-[#e3eff2] hover:bg-[#e8eff2] dark:hover:bg-[#1b353c] transition-colors cursor-pointer whitespace-nowrap"
              >
                {t.navMultiAi}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Starter Modules List */}
      <section className="border-t border-[#d5e0e3] dark:border-[#1f373e] bg-white/60 dark:bg-[#0f1f23]">
        <div className="mx-auto max-w-6xl px-6 py-16">
          <h2 className="font-display-aark text-2xl text-[#14272b] dark:text-white sm:text-3xl">
            {t.fourWaysTitle}
          </h2>
          <p className="mt-2 text-sm text-[#4e686f] dark:text-[#99b3b9]">{t.fourWaysSub}</p>

          <ul className="mt-8 divide-y divide-[#d5e0e3] dark:divide-[#20383f] border-y border-[#d5e0e3] dark:border-[#20383f]">
            {starters.map((item) => (
              <li key={item.mode}>
                <button
                  type="button"
                  onClick={() => onNavigate('studio', { mode: item.mode, prompt: item.prompt })}
                  className="grid w-full gap-2 py-5 text-start transition-colors hover:bg-[#edf3f5] dark:hover:bg-[#152a30] px-2 cursor-pointer md:grid-cols-12 md:items-center"
                >
                  <span className="font-semibold text-[#14272b] dark:text-white md:col-span-2">
                    {item.title}
                  </span>
                  <span className="text-sm text-[#4a656c] dark:text-[#9cb6bc] md:col-span-4">
                    {item.desc}
                  </span>
                  <span className="text-sm text-[#244952] dark:text-[#8fd0de] md:col-span-6 md:text-end">
                    “{item.prompt}”
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Rules & Platform Capabilities */}
      <section className="mx-auto max-w-6xl px-6 py-16 space-y-16">
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <h2 className="font-display-aark text-2xl text-[#14272b] dark:text-white sm:text-3xl">
              {t.rulesTitle}
            </h2>
          </div>
          <ul className="lg:col-span-7 space-y-3 text-base text-[#365056] dark:text-[#b4cbd0]">
            {[t.rule1, t.rule2, t.rule3, t.rule4].map((rule, idx) => (
              <li key={idx} className="flex items-start gap-3">
                <span className="mt-1 font-mono text-xs text-[#8a6d0a] dark:text-[#f5c120] tabular-nums">
                  0{idx + 1}.
                </span>
                <span>{rule}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="border-t border-[#d5e0e3] dark:border-[#20383f] pt-14">
          <h2 className="font-display-aark text-2xl text-[#14272b] dark:text-white sm:text-3xl mb-8">
            {t.statusSectionTitle}
          </h2>
          <div className="grid gap-10 md:grid-cols-2">
            <div>
              <h3 className="mb-4 flex items-center gap-2 text-base font-bold text-[#14272b] dark:text-white">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                {t.workingNow}
              </h3>
              <ul className="space-y-2.5 text-sm text-[#435e65] dark:text-[#a4bec4]">
                {readyItems.map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="mb-4 flex items-center gap-2 text-base font-bold text-[#14272b] dark:text-white">
                <Clock className="h-4 w-4 text-amber-600 dark:text-[#f5c120]" />
                {t.needsConfig}
              </h3>
              <ul className="space-y-2.5 text-sm text-[#435e65] dark:text-[#a4bec4]">
                {configItems.map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
