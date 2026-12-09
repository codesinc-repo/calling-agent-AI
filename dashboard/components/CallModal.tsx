'use client';
import { useEffect, useState } from 'react';
import { api, type CallDetail } from '@/lib/api';
import { WaveformPlayer } from './WaveformPlayer';
import { CallIntelligence, BookingCard } from './CallIntelligence';
import { AIActions } from './AIActions';
import { Badge } from '@/components/ui/Badge';

// Large focused call detail experience — slides in from the right, takes most of the
// viewport, splits into: [audio + transcript] on the left, [intelligence + booking +
// AI actions] on the right. Component name kept as `CallModal` for callsite compat.

export function CallModal({ callId, onClose }: { callId: string | null; onClose: () => void }) {
  const [detail, setDetail] = useState<CallDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false); // controls slide-in animation

  useEffect(() => {
    if (!callId) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    setDetail(null);
    setMounted(false);
    // trigger the slide-in on next frame
    requestAnimationFrame(() => !cancelled && setMounted(true));
    api
      .getCall(callId)
      .then((res) => !cancelled && setDetail(res.call))
      .catch((e) => !cancelled && setError(String(e.message ?? e)))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [callId]);

  useEffect(() => {
    if (!callId) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    // Prevent body scroll while drawer is open
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [callId, onClose]);

  if (!callId) return null;

  const outcomeBadge = () => {
    if (!detail) return null;
    switch (detail.outcome) {
      case 'booked':      return <Badge tone="success">Booked</Badge>;
      case 'emergency':   return <Badge tone="danger">Emergency</Badge>;
      case 'transferred': return <Badge tone="info">Transferred</Badge>;
      case 'message':     return <Badge tone="alert">Message</Badge>;
      default:            return <Badge tone="neutral">{detail.outcome}</Badge>;
    }
  };

  return (
    <div
      className={`fixed inset-0 z-40 transition-opacity duration-200 ${
        mounted ? 'opacity-100' : 'opacity-0'
      }`}
      style={{ background: 'rgba(15,18,24,.55)', backdropFilter: 'blur(4px)' }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <aside
        className={`absolute right-0 top-0 bottom-0 w-full max-w-[1080px] bg-canvas shadow-pop
                    transition-transform duration-300 ease-out flex flex-col
                    ${mounted ? 'translate-x-0' : 'translate-x-full'}`}
        role="dialog"
        aria-label="Call detail"
      >
        {/* Header */}
        <header className="flex-shrink-0 bg-surface border-b border-line px-7 py-5 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5 mb-1.5">
              {outcomeBadge()}
              {detail && (
                <span className="tabular text-[12px] text-ink-500">
                  {new Date(detail.startedAt).toLocaleString(undefined, {
                    weekday: 'short',
                    month: 'short',
                    day: 'numeric',
                    hour: 'numeric',
                    minute: '2-digit',
                  })}
                </span>
              )}
            </div>
            <h2 className="text-display font-bold tracking-tight text-ink truncate">
              {detail?.who ?? (loading ? 'Loading…' : 'Call')}
            </h2>
            {detail && (
              <p className="text-ink-500 text-[13.5px] mt-0.5">
                <span className="tabular">{detail.phone}</span>
                <span className="mx-2 text-ink-300">·</span>
                <span className="tabular">{detail.duration}</span>
              </p>
            )}
          </div>
          <button
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-ink-100 hover:bg-ink-200 text-ink-600 hover:text-ink grid place-items-center flex-shrink-0 transition-colors"
            aria-label="Close call detail"
          >
            <svg width={16} height={16} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round">
              <path d="M5 5l10 10M15 5l-10 10" />
            </svg>
          </button>
        </header>

        {/* Loading / error states */}
        {loading && !detail && (
          <div className="p-8 space-y-4">
            <div className="h-16 rounded-card bg-ink-100 animate-pulse" />
            <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] gap-4">
              <div className="h-96 rounded-card bg-ink-100 animate-pulse" />
              <div className="h-96 rounded-card bg-ink-100 animate-pulse" />
            </div>
          </div>
        )}

        {error && (
          <div className="p-8">
            <div className="card p-5 border-status-danger/40 bg-status-dangerSoft/30">
              <div className="text-status-dangerInk font-semibold">Couldn't load this call</div>
              <div className="text-ink-500 text-[13.5px] mt-1">{error}</div>
            </div>
          </div>
        )}

        {detail && (
          <div className="flex-1 min-h-0 overflow-auto">
            {/* Audio player — spans full width */}
            {detail.recordingUrl && (
              <div className="px-7 pt-6">
                <WaveformPlayer callId={detail.id} />
              </div>
            )}

            {/* Split: transcript (left) + intelligence panel (right) */}
            <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] gap-6 p-7">
              <TranscriptPanel detail={detail} />
              <aside className="space-y-4">
                <CallIntelligence call={detail} />
                {detail.booking && <BookingCard call={detail} />}
                <AIActions call={detail} />
              </aside>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}

function TranscriptPanel({ detail }: { detail: CallDetail }) {
  const lines = detail.transcript ?? [];
  return (
    <div className="card p-5 lg:p-6">
      <div className="flex items-center justify-between mb-4">
        <div>
          <div className="eyebrow text-ink-500 mb-0.5">Conversation</div>
          <h3 className="text-headline text-ink">Transcript</h3>
        </div>
        {detail.summary && (
          <span className="tabular text-[11px] text-ink-400">{lines.length} turns</span>
        )}
      </div>

      {detail.summary && (
        <div className="mb-5 p-3.5 bg-ink-50 rounded-lg border border-line/70">
          <div className="eyebrow text-ink-500 mb-1">AI summary</div>
          <p className="text-[13.5px] text-ink leading-relaxed">{detail.summary}</p>
        </div>
      )}

      {lines.length ? (
        <ol className="space-y-3.5">
          {lines.map((l, i) => (
            <li
              key={i}
              className={`flex gap-3 ${l.role === 'ai' ? '' : 'flex-row-reverse'}`}
            >
              <div className="flex-shrink-0">
                <div
                  className={`w-7 h-7 rounded-full grid place-items-center text-[10.5px] font-bold ${
                    l.role === 'ai'
                      ? 'bg-ember text-white'
                      : 'bg-ink-100 text-ink-600'
                  }`}
                >
                  {l.role === 'ai' ? 'AI' : 'YOU'}
                </div>
              </div>
              <div className={`flex-1 max-w-[85%] ${l.role === 'ai' ? '' : 'text-right'}`}>
                <div
                  className={`text-[10px] uppercase tracking-[.11em] font-bold ${
                    l.role === 'ai' ? 'text-ember' : 'text-ink-500'
                  }`}
                >
                  {l.role === 'ai' ? 'Receptionist' : 'Caller'}
                </div>
                <div
                  className={`inline-block mt-1 px-3.5 py-2.5 rounded-[14px] text-[14px] leading-snug ${
                    l.role === 'ai'
                      ? 'bg-ember-soft text-ink border border-ember/15 rounded-tl-sm'
                      : 'bg-ink-100 text-ink border border-line rounded-tr-sm'
                  }`}
                >
                  {l.text}
                </div>
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <div className="text-ink-400 text-[13.5px] py-4 text-center">
          No transcript captured for this call.
        </div>
      )}
    </div>
  );
}
