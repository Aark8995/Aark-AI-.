import React, { useEffect, useState } from 'react';
import { Copy, Download, ImagePlus, Trash2, Upload, Wand2 } from 'lucide-react';
import type { Lang } from '../i18n/translations';
import { TRANSLATIONS } from '../i18n/translations';
import type { ProviderStatusItem } from '../types';
import {
  deleteLocalImage,
  loadLocalImages,
  saveLocalImage,
  type LocalStoredImage,
} from '../utils/imageStore';

interface ImageStudioViewProps {
  lang: Lang;
  providers: ProviderStatusItem[];
  onSaveMeta?: (meta: {
    prompt: string;
    category: string;
    aspectRatio: string;
    provider: string;
    model: string;
    operation: 'generate' | 'edit';
    localAssetId: string;
  }) => Promise<void>;
}

const CATEGORIES = [
  'Roblox game environment',
  'Roblox character concept',
  'Game asset and prop',
  'Texture and material',
  'Game thumbnail',
  'Logo and icon',
  'Wallpaper',
  'Concept art',
  'Background',
  'UI design concept',
  'Promotional artwork',
  'Character portrait',
];

const BUNDLED_SAMPLES: LocalStoredImage[] = [
  {
    id: 'sample-island',
    dataUrl: '/src/assets/images/aark_sample_island_1798647693551.jpg',
    prompt: 'Floating sandstone watchtower island with arched wooden bridge and lanterns (bundled sample)',
    category: 'Roblox game environment',
    aspectRatio: '16:9',
    model: 'bundled-asset',
    provider: 'sample',
    operation: 'generate',
    createdAt: '2026-12-30T08:00:00.000Z',
  },
  {
    id: 'sample-market',
    dataUrl: '/src/assets/images/aark_sample_market_1798647693086.jpg',
    prompt: 'Cozy wooden village market stall with striped awning and glowing potion crates (bundled sample)',
    category: 'Game asset and prop',
    aspectRatio: '4:3',
    model: 'bundled-asset',
    provider: 'sample',
    operation: 'generate',
    createdAt: '2026-12-30T07:59:00.000Z',
  },
];

export const ImageStudioView: React.FC<ImageStudioViewProps> = ({ lang, providers, onSaveMeta }) => {
  const t = TRANSLATIONS[lang];
  const [tab, setTab] = useState<'generate' | 'edit'>('generate');
  const [prompt, setPrompt] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [aspectRatio, setAspectRatio] = useState('16:9');
  const [imageSize, setImageSize] = useState('1K');
  const [selectedModel, setSelectedModel] = useState('gemini-3.1-flash-lite-image');
  const [uploadDataUrl, setUploadDataUrl] = useState<string>('');
  const [uploadMime, setUploadMime] = useState<string>('');
  const [uploadBase64, setUploadBase64] = useState<string>('');
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');
  const [resultUrl, setResultUrl] = useState('');
  const [library, setLibrary] = useState<LocalStoredImage[]>([]);

  const imageModels = providers.flatMap((p) =>
    p.models.filter((m) => m.modality === 'image').map((m) => ({ ...m, configured: p.configured }))
  );

  useEffect(() => {
    loadLocalImages().then((items) => setLibrary(items));
  }, []);

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setError('Unsupported file format. Use PNG, JPEG, or WebP.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('File exceeds 5 MB limit.');
      return;
    }
    setError('');
    const reader = new FileReader();
    reader.onload = () => {
      const url = String(reader.result || '');
      const base64 = url.split(',')[1] || '';
      setUploadDataUrl(url);
      setUploadMime(file.type);
      setUploadBase64(base64);
    };
    reader.readAsDataURL(file);
  };

  const handleRun = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim() || working) return;
    setWorking(true);
    setError('');
    setResultUrl('');

    try {
      const endpoint = tab === 'generate' ? '/api/images/generate' : '/api/images/edit';
      const body =
        tab === 'generate'
          ? { prompt: prompt.trim(), model: selectedModel, aspectRatio, imageSize, category }
          : {
              prompt: prompt.trim(),
              model: selectedModel,
              imageBase64: uploadBase64,
              mimeType: uploadMime,
            };

      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Image request failed.');

      const entry: LocalStoredImage = {
        id: `img-${Date.now()}`,
        dataUrl: data.dataUrl,
        prompt: prompt.trim(),
        category,
        aspectRatio: data.aspectRatio || aspectRatio,
        model: data.model,
        provider: data.provider,
        operation: tab,
        createdAt: new Date().toISOString(),
      };
      setResultUrl(data.dataUrl);
      await saveLocalImage(entry);
      setLibrary((prev) => [entry, ...prev]);
      if (onSaveMeta) {
        await onSaveMeta({
          prompt: entry.prompt,
          category: entry.category,
          aspectRatio: entry.aspectRatio,
          provider: entry.provider,
          model: entry.model,
          operation: entry.operation,
          localAssetId: entry.id,
        }).catch(() => {});
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process image.');
    } finally {
      setWorking(false);
    }
  };

  const downloadImage = (url: string, name: string) => {
    const a = document.createElement('a');
    a.href = url;
    a.download = `${name}.png`;
    a.click();
  };

  const handleDelete = async (id: string) => {
    await deleteLocalImage(id);
    setLibrary((prev) => prev.filter((item) => item.id !== id));
  };

  const visibleGallery = [...library, ...BUNDLED_SAMPLES];

  return (
    <div className="mx-auto max-w-6xl px-6 py-10 space-y-10">
      <div className="space-y-2">
        <h1 className="font-display-aark text-3xl text-[#14272b] dark:text-white">{t.imageTitle}</h1>
        <p className="max-w-2xl text-sm text-[#4f6970] dark:text-[#9cb6bc]">{t.imageSubtitle}</p>
        <p className="text-xs text-[#617c83] dark:text-[#86a3aa]">{t.clearProviderNotice}</p>
      </div>

      <div className="grid gap-8 lg:grid-cols-12">
        <form
          onSubmit={handleRun}
          className="lg:col-span-5 rounded-2xl border border-[#d5e0e3] dark:border-[#243d44] bg-white dark:bg-[#13262b] p-5 space-y-4"
        >
          <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#edf3f5] dark:bg-[#0d1c20] p-1">
            <button
              type="button"
              onClick={() => setTab('generate')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-md py-2 text-xs font-semibold cursor-pointer transition-colors ${
                tab === 'generate'
                  ? 'bg-white dark:bg-[#1c363d] text-[#14272b] dark:text-white shadow-sm'
                  : 'text-[#557178] dark:text-[#8faab1]'
              }`}
            >
              <ImagePlus className="h-3.5 w-3.5" />
              {t.tabGenerate}
            </button>
            <button
              type="button"
              onClick={() => setTab('edit')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-md py-2 text-xs font-semibold cursor-pointer transition-colors ${
                tab === 'edit'
                  ? 'bg-white dark:bg-[#1c363d] text-[#14272b] dark:text-white shadow-sm'
                  : 'text-[#557178] dark:text-[#8faab1]'
              }`}
            >
              <Wand2 className="h-3.5 w-3.5" />
              {t.tabEdit}
            </button>
          </div>

          {tab === 'edit' && (
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-[#14272b] dark:text-white">
                {t.uploadRef}
              </label>
              <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[#b6c9cf] dark:border-[#34555e] bg-[#f7fafb] dark:bg-[#0f2024] p-4 text-xs text-[#4f6970] dark:text-[#9cb6bc] hover:bg-[#eef4f6] dark:hover:bg-[#152a30]">
                <Upload className="h-5 w-5" />
                <span>{uploadMime ? `Loaded (${uploadMime})` : 'Select image file'}</span>
                <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleUpload} className="hidden" />
              </label>
              {uploadDataUrl && (
                <img
                  src={uploadDataUrl}
                  alt="Uploaded reference"
                  className="max-h-40 w-full rounded-lg object-contain bg-[#0f2024]"
                />
              )}
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="img-prompt" className="block text-xs font-semibold text-[#14272b] dark:text-white">
              {t.promptLabel}
            </label>
            <textarea
              id="img-prompt"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              rows={4}
              placeholder={tab === 'generate' ? t.promptImagePlaceholder : t.editInstructionPlaceholder}
              className="w-full rounded-lg border border-[#cedbe0] dark:border-[#2a4750] bg-[#f7fafb] dark:bg-[#0f2024] p-3 text-sm"
            />
          </div>

          {tab === 'generate' && (
            <>
              <div className="space-y-1.5">
                <label htmlFor="img-category" className="block text-xs font-semibold">
                  {t.categoryLabel}
                </label>
                <select
                  id="img-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full rounded-lg border border-[#cedbe0] dark:border-[#2a4750] bg-[#f7fafb] dark:bg-[#0f2024] px-3 py-2 text-xs"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label htmlFor="img-aspect" className="block text-xs font-semibold">
                    {t.aspectLabel}
                  </label>
                  <select
                    id="img-aspect"
                    value={aspectRatio}
                    onChange={(e) => setAspectRatio(e.target.value)}
                    className="w-full rounded-lg border border-[#cedbe0] dark:border-[#2a4750] bg-[#f7fafb] dark:bg-[#0f2024] px-3 py-2 text-xs"
                  >
                    {['16:9', '1:1', '4:3', '3:4', '9:16'].map((r) => (
                      <option key={r} value={r}>{r}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="img-size" className="block text-xs font-semibold">
                    {t.resolutionLabel}
                  </label>
                  <select
                    id="img-size"
                    value={imageSize}
                    onChange={(e) => setImageSize(e.target.value)}
                    className="w-full rounded-lg border border-[#cedbe0] dark:border-[#2a4750] bg-[#f7fafb] dark:bg-[#0f2024] px-3 py-2 text-xs"
                  >
                    {['1K', '2K', '4K'].map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
              </div>
            </>
          )}

          <div className="space-y-1.5">
            <label htmlFor="img-model" className="block text-xs font-semibold">
              {t.modelLabel}
            </label>
            <select
              id="img-model"
              value={selectedModel}
              onChange={(e) => setSelectedModel(e.target.value)}
              className="w-full rounded-lg border border-[#cedbe0] dark:border-[#2a4750] bg-[#f7fafb] dark:bg-[#0f2024] px-3 py-2 text-xs"
            >
              {imageModels.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label} {m.configured ? '' : '(Unconfigured)'}
                </option>
              ))}
            </select>
          </div>

          {error && (
            <div role="alert" className="rounded-lg border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 p-3 text-xs text-rose-800 dark:text-rose-200">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={working || !prompt.trim() || (tab === 'edit' && !uploadBase64)}
            className="w-full rounded-lg bg-[#f5c120] py-2.5 text-sm font-bold text-[#14272b] hover:bg-[#e5b31a] disabled:opacity-45 transition-colors cursor-pointer"
          >
            {working ? t.generating : tab === 'generate' ? t.generateImageBtn : t.editImageBtn}
          </button>
        </form>

        <div className="lg:col-span-7 flex flex-col">
          <div className="flex-1 rounded-2xl border border-[#d5e0e3] dark:border-[#243d44] bg-white dark:bg-[#13262b] p-5 flex flex-col">
            {resultUrl ? (
              <div className="space-y-3">
                <img src={resultUrl} alt={prompt} className="w-full max-h-[420px] rounded-xl object-contain bg-[#0f2024]" />
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => downloadImage(resultUrl, `aark-image-${Date.now()}`)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#14272b] dark:bg-[#f5c120] px-3.5 py-2 text-xs font-semibold text-white dark:text-[#14272b] cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    {t.downloadImg}
                  </button>
                  <button
                    type="button"
                    onClick={() => navigator.clipboard.writeText(prompt)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#cedbe0] dark:border-[#2a4750] px-3.5 py-2 text-xs font-medium cursor-pointer"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    {t.copyMsg}
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-1 min-h-[280px] flex-col items-center justify-center rounded-xl bg-[#edf3f5] dark:bg-[#0f2024] p-6 text-center gap-4">
                <p className="max-w-md text-sm text-[#4c676e] dark:text-[#9cb6bc]">
                  {working ? t.generating : t.noImagesYet}
                </p>
                {!working && (
                  <div className="flex flex-wrap justify-center gap-2 max-w-lg">
                    {(lang === 'fa'
                      ? [
                          'جزیره معلق روبلاکس با برج سنگی و پل چوبی در غروب',
                          'تامبنیل بازی مسابقه ماشین کارتونی پرانرژی بدون متن',
                          'آیتم صندوقچه گنج طلایی کم‌چندضلعی روی پس‌زمینه ساده',
                        ]
                      : [
                          'Floating sandstone watchtower island at golden hour, Roblox low-poly style',
                          'Stylized wooden treasure chest game prop with brass lock, clean studio background',
                          'Vibrant obby race game thumbnail with sky platforms and rainbow checkpoints, no text',
                        ]
                    ).map((example) => (
                      <button
                        key={example}
                        type="button"
                        onClick={() => setPrompt(example)}
                        className="rounded-lg border border-[#cfdce0] dark:border-[#2a4750] bg-white dark:bg-[#152b31] px-3 py-2 text-xs text-[#234148] dark:text-[#c7dbe0] hover:border-[#7ca0aa] transition-colors cursor-pointer text-start"
                      >
                        {example}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Image Library */}
      <section className="space-y-4">
        <h2 className="font-display-aark text-xl text-[#14272b] dark:text-white">{t.libraryTitle}</h2>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {visibleGallery.map((item) => {
            const isSample = item.provider === 'sample';
            return (
              <article
                key={item.id}
                className="overflow-hidden rounded-xl border border-[#d5e0e3] dark:border-[#243d44] bg-white dark:bg-[#13262b] flex flex-col"
              >
                <div className="aspect-video bg-[#0f2024] overflow-hidden">
                  <img
                    src={item.dataUrl}
                    alt={item.prompt}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="p-3.5 flex-1 flex flex-col justify-between gap-3">
                  <div className="space-y-1">
                    <p className="text-xs text-[#547077] dark:text-[#92aeb4]">
                      {item.category} · {item.aspectRatio} · {item.operation}
                    </p>
                    <p className="text-xs text-[#14272b] dark:text-[#e6eef0] line-clamp-2">{item.prompt}</p>
                  </div>
                  <div className="flex items-center gap-3 text-xs">
                    <button
                      type="button"
                      onClick={() => downloadImage(item.dataUrl, item.id)}
                      className="inline-flex items-center gap-1 font-medium text-[#244952] dark:text-[#9bd4e2] hover:underline cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5" />
                      {t.downloadImg}
                    </button>
                    {!isSample && (
                      <button
                        type="button"
                        onClick={() => handleDelete(item.id)}
                        className="inline-flex items-center gap-1 font-medium text-rose-700 dark:text-rose-400 hover:underline cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        {t.deleteImg}
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
};
