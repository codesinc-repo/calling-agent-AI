import type { ReactNode } from 'react';

type Tone = 'neutral' | 'success' | 'danger' | 'alert' | 'info' | 'ai';

const TONES: Record<Tone, string> = {
  neutral: 'badge-neutral',
  success: 'badge-success',
  danger:  'badge-danger',
  alert:   'badge-alert',
  info:    'badge-info',
  ai:      'badge-ai',
};

export function Badge({
  children,
  tone = 'neutral',
  className = '',
}: {
  children: ReactNode;
  tone?: Tone;
  className?: string;
}) {
  return <span className={`${TONES[tone]} ${className}`}>{children}</span>;
}

// Signature RingHand component — always renders "AI + verb" (BOOKED, TRANSFERRED, etc.)
export function AIActionBadge({ action, className = '' }: { action: string; className?: string }) {
  return <Badge tone="ai" className={className}>AI {action}</Badge>;
}
