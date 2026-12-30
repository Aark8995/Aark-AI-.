import React, { useState } from 'react';
import { Check, Copy, Download, Send } from 'lucide-react';
import { parseMessageSegments } from '../utils/aarkCore';
import type { Lang } from '../i18n/translations';
import { TRANSLATIONS } from '../i18n/translations';

interface MessageRendererProps {
  content: string;
  lang: Lang;
  onQueueCode?: (code: string, title: string) => void;
}

export const MessageRenderer: React.FC<MessageRendererProps> = ({ content, lang, onQueueCode }) => {
  const t = TRANSLATIONS[lang];
  const segments = parseMessageSegments(content);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);

  const handleCopy = async (text: string, idx: number) => {
    await navigator.clipboard.writeText(text);
    setCopiedIdx(idx);
    setTimeout(() => setCopiedIdx(null), 1600);
  };

  const handleExport = (code: string, language?: string) => {
    const ext = language === 'luau' || language === 'lua' ? 'lua' : 'txt';
    const blob = new Blob([code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `aark-script-${Date.now()}.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-3 text-sm leading-relaxed">
      {segments.map((seg, idx) => {
        if (seg.type === 'code') {
          const isLua = seg.language === 'luau' || seg.language === 'lua';
          return (
            <div
              key={idx}
              dir="ltr"
              className="overflow-hidden rounded-lg border border-[#243d44] bg-[#0f2024] text-[#e6eef0]"
            >
              <div className="flex items-center justify-between border-b border-[#1f373e] bg-[#14272b] px-3 py-1.5 text-xs text-[#9ab7be]">
                <span className="font-mono">{seg.language || 'code'}</span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => handleCopy(seg.content, idx)}
                    className="inline-flex items-center gap-1 hover:text-white cursor-pointer"
                  >
                    {copiedIdx === idx ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copiedIdx === idx ? t.copied : t.copyMsg}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExport(seg.content, seg.language)}
                    className="inline-flex items-center gap-1 hover:text-white cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    .{isLua ? 'lua' : 'txt'}
                  </button>
                  {isLua && onQueueCode && (
                    <button
                      type="button"
                      onClick={() => onQueueCode(seg.content, 'StudioScript')}
                      className="inline-flex items-center gap-1 text-[#f5c120] hover:text-[#ffd54d] cursor-pointer"
                    >
                      <Send className="h-3.5 w-3.5" />
                      {t.queueBridge}
                    </button>
                  )}
                </div>
              </div>
              <pre className="overflow-x-auto p-3 font-mono text-xs leading-5">
                <code>{seg.content}</code>
              </pre>
            </div>
          );
        }

        return (
          <div key={idx} className="whitespace-pre-wrap break-words">
            {seg.content}
          </div>
        );
      })}
    </div>
  );
};
