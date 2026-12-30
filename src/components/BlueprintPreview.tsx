import React, { useMemo, useState } from 'react';
import { Check, Copy, Download, RotateCw, Send, Undo2, X } from 'lucide-react';
import type { BlueprintBuild } from '../data/blueprints';
import { generateLuauFromBlueprint, getPartCorners, projectIsometric } from '../utils/aarkCore';
import type { Lang } from '../i18n/translations';
import { TRANSLATIONS } from '../i18n/translations';

export type BuildStatus = 'waiting' | 'approved' | 'cancelled' | 'undone';

interface BlueprintPreviewProps {
  build: BlueprintBuild;
  status: BuildStatus;
  lang: Lang;
  onApprove: () => void;
  onCancel: () => void;
  onUndo: () => void;
  onQueueBridge?: (luauCode: string) => void;
  compact?: boolean;
}

const BOX_EDGES: Array<[number, number]> = [
  [0, 1], [1, 2], [2, 3], [3, 0],
  [4, 5], [5, 6], [6, 7], [7, 4],
  [0, 4], [1, 5], [2, 6], [3, 7],
];

export const BlueprintPreview: React.FC<BlueprintPreviewProps> = ({
  build,
  status,
  lang,
  onApprove,
  onCancel,
  onUndo,
  onQueueBridge,
  compact = false,
}) => {
  const t = TRANSLATIONS[lang];
  const [angle, setAngle] = useState(32);
  const [copied, setCopied] = useState(false);

  const luauCode = useMemo(() => generateLuauFromBlueprint(build), [build]);

  const projectedParts = useMemo(() => {
    const scale = compact ? 5.6 : 6.6;
    const cx = 210;
    const cy = compact ? 148 : 165;
    return build.parts.map((part) => {
      const corners = getPartCorners(part).map((c) => projectIsometric(c, angle, scale, cx, cy));
      const depth =
        part.position[0] * Math.cos((angle * Math.PI) / 180) +
        part.position[2] * Math.sin((angle * Math.PI) / 180) +
        part.position[1] * 0.2;
      return { part, corners, depth };
    });
  }, [build.parts, angle, compact]);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(luauCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDownloadLua = () => {
    const blob = new Blob([luauCode], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${build.id}.lua`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const statusText =
    status === 'approved'
      ? t.statusApproved
      : status === 'cancelled'
      ? t.statusCancelled
      : status === 'undone'
      ? t.statusUndone
      : t.statusWaiting;

  const strokeColor =
    status === 'approved'
      ? '#f5c120'
      : status === 'cancelled'
      ? '#94a3b8'
      : '#6ec4d8';

  return (
    <div className="space-y-3">
      <div className="relative overflow-hidden rounded-xl border border-[#223f46] aark-blueprint-grid">
        <svg
          viewBox="0 0 420 260"
          className={`w-full ${compact ? 'h-56' : 'h-68'}`}
          role="img"
          aria-label={`Blueprint preview: ${lang === 'fa' ? build.nameFa : build.name}`}
          data-testid="blueprint-svg"
        >
          {projectedParts
            .slice()
            .sort((a, b) => a.depth - b.depth)
            .map(({ part, corners }) => (
              <g key={part.id}>
                {status === 'approved' && (
                  <polygon
                    points={[corners[4], corners[5], corners[6], corners[7]]
                      .map((p) => p.join(','))
                      .join(' ')}
                    fill={part.color}
                    fillOpacity={0.34}
                  />
                )}
                {BOX_EDGES.map(([i, j], idx) => (
                  <line
                    key={idx}
                    x1={corners[i][0]}
                    y1={corners[i][1]}
                    x2={corners[j][0]}
                    y2={corners[j][1]}
                    stroke={strokeColor}
                    strokeOpacity={status === 'cancelled' ? 0.35 : 0.78}
                    strokeWidth={status === 'approved' ? 1.3 : 1}
                  />
                ))}
              </g>
            ))}
        </svg>
        <button
          type="button"
          onClick={() => setAngle((a) => (a + 45) % 360)}
          aria-label={t.turnModel}
          title={t.turnModel}
          className="absolute top-3 end-3 flex h-9 w-9 items-center justify-center rounded-lg border border-[#2c525c] bg-[#14272b]/90 text-[#d8ecf1] hover:bg-[#1e3a40] transition-colors cursor-pointer"
        >
          <RotateCw className="h-4 w-4" />
        </button>
      </div>

      <div className="flex items-center justify-between gap-2 text-sm">
        <span
          role="status"
          className={`font-medium ${
            status === 'approved'
              ? 'text-emerald-700 dark:text-emerald-400'
              : status === 'cancelled'
              ? 'text-rose-700 dark:text-rose-400'
              : 'text-[#14272b] dark:text-[#d8e8ec]'
          }`}
        >
          {statusText}
        </span>
        <span className="text-xs text-[#4f6970] dark:text-[#96b0b6] tabular-nums">
          {build.parts.length} {t.partsCount}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onApprove}
          disabled={status === 'approved'}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#f5c120] px-4 py-2 text-sm font-semibold text-[#14272b] hover:bg-[#e5b31a] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Check className="h-4 w-4" />
          {t.approveBuild}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#cbd7db] dark:border-[#2c4a52] bg-white dark:bg-[#172e34] px-3.5 py-2 text-sm font-medium text-[#14272b] dark:text-[#dce8eb] hover:bg-[#f0f5f7] dark:hover:bg-[#1f3c44] transition-colors cursor-pointer whitespace-nowrap"
        >
          <X className="h-4 w-4" />
          {t.cancelBuild}
        </button>
        {status !== 'waiting' && (
          <button
            type="button"
            onClick={onUndo}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#cbd7db] dark:border-[#2c4a52] bg-white dark:bg-[#172e34] px-3.5 py-2 text-sm font-medium text-[#14272b] dark:text-[#dce8eb] hover:bg-[#f0f5f7] dark:hover:bg-[#1f3c44] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Undo2 className="h-4 w-4" />
            {t.undoBuild}
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 pt-1">
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#244952] dark:text-[#9bd4e2] hover:underline cursor-pointer whitespace-nowrap"
        >
          <Copy className="h-3.5 w-3.5" />
          {copied ? t.copied : t.copyLuau}
        </button>
        <span aria-hidden="true" className="text-[#9cb2b8]">·</span>
        <button
          type="button"
          onClick={handleDownloadLua}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#244952] dark:text-[#9bd4e2] hover:underline cursor-pointer whitespace-nowrap"
        >
          <Download className="h-3.5 w-3.5" />
          {t.exportLuau}
        </button>
        {onQueueBridge && status === 'approved' && (
          <>
            <span aria-hidden="true" className="text-[#9cb2b8]">·</span>
            <button
              type="button"
              onClick={() => onQueueBridge(luauCode)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-[#f5c120] hover:underline cursor-pointer whitespace-nowrap"
            >
              <Send className="h-3.5 w-3.5" />
              {t.queueBridge}
            </button>
          </>
        )}
      </div>

      <details className="group border-t border-[#d5e0e3] dark:border-[#243d44] pt-2.5">
        <summary className="cursor-pointer select-none text-xs font-semibold text-[#2d4c54] dark:text-[#b4ccd2]">
          {t.partsInBuild} ({build.parts.length})
        </summary>
        <div className="mt-2 max-h-44 overflow-auto">
          <table className="w-full text-start text-xs">
            <thead>
              <tr className="border-b border-[#d5e0e3] dark:border-[#243d44] text-[#567178] dark:text-[#8eaab1]">
                <th className="py-1.5 pe-2 text-start font-medium">Part</th>
                <th className="py-1.5 pe-2 text-start font-medium">Group</th>
                <th className="py-1.5 pe-2 text-start font-medium">Material</th>
                <th className="py-1.5 text-end font-medium">Size</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e4ecef] dark:divide-[#1c3339] tabular-nums">
              {build.parts.map((part) => (
                <tr key={part.id}>
                  <td className="py-1 pe-2 font-medium text-[#14272b] dark:text-[#e1ecef]">{part.name}</td>
                  <td className="py-1 pe-2 text-[#4c676e] dark:text-[#9ab3b9]">{part.group}</td>
                  <td className="py-1 pe-2 text-[#4c676e] dark:text-[#9ab3b9]">{part.material}</td>
                  <td className="py-1 text-end font-mono text-[11px] text-[#4c676e] dark:text-[#9ab3b9]">
                    {part.size.join('×')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
};
