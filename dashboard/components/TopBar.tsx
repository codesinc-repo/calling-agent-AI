'use client';
import { useState } from 'react';
import { TestAgentDialog } from './TestAgentDialog';
import { StatusDot } from '@/components/ui/StatusDot';

// TopBar is the sticky heading for every screen. On the Overview it renders the hero
// greeting; on inner pages the caller passes a plain title + subtitle.

function greeting(now = new Date()) {
  const h = now.getHours();
  if (h < 5)  return 'Working late';
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  if (h < 21) return 'Good evening';
  return 'Working late';
}

export function TopBar({
  greetingName,
  title,
  subtitle,
  aiOnline = false,
  aiNumber,
  onListenClick,
  primaryAction,
  showTestAgent = true,
}: {
  greetingName?: string;         // if set, renders "Good morning, X" hero
  title?: string;                // otherwise renders a plain title
  subtitle?: string;
  aiOnline?: boolean;
  aiNumber?: string | null;
  onListenClick?: () => void;
  primaryAction?: React.ReactNode;
  showTestAgent?: boolean;
}) {
  const [testOpen, setTestOpen] = useState(false);

  return (
    <>
      <div className="sticky top-0 z-20 bg-canvas/85 backdrop-blur-md border-b border-line/70">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 px-6 md:px-9 py-6">
          <div className="min-w-0">
            {greetingName ? (
              <>
                <div className="flex items-center gap-2.5 mb-2">
                  <StatusDot tone={aiOnline ? 'live' : 'idle'} pulse={aiOnline} size={8} />
                  <span className="eyebrow text-ink-500">
                    {aiOnline ? 'AI receptionist online' : 'AI receptionist offline'}
                  </span>
                </div>
                <h1 className="text-display font-bold tracking-tight text-ink">
                  {greeting()}, <span className="text-ember">{greetingName}</span>.
                </h1>
                {subtitle && (
                  <p className="text-ink-500 text-[14.5px] mt-1.5 max-w-xl">{subtitle}</p>
                )}
              </>
            ) : (
              <>
                <h1 className="text-display font-bold tracking-tight text-ink">{title}</h1>
                {subtitle && <p className="text-ink-500 text-[14px] mt-1">{subtitle}</p>}
              </>
            )}
          </div>

          <div className="flex gap-2.5 flex-shrink-0">
            {onListenClick && (
              <button onClick={onListenClick} className="btn-secondary">
                <svg
                  width={16}
                  height={16}
                  viewBox="0 0 20 20"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={1.6}
                  strokeLinecap="round"
                >
                  <path d="M6 5l9 5-9 5V5Z" />
                </svg>
                Listen to recent call
              </button>
            )}
            {primaryAction}
            {showTestAgent && (
              <button onClick={() => setTestOpen(true)} className="btn-primary">
                Test my agent
              </button>
            )}
          </div>
        </div>
      </div>
      <TestAgentDialog open={testOpen} onClose={() => setTestOpen(false)} aiNumber={aiNumber} />
    </>
  );
}
