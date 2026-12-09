type Tone = 'live' | 'idle' | 'danger' | 'alert';

const TONES: Record<Tone, { core: string; ring: string }> = {
  live:   { core: 'bg-status-success', ring: 'bg-status-success/60' },
  idle:   { core: 'bg-ink-400',        ring: 'bg-ink-400/40' },
  danger: { core: 'bg-status-danger',  ring: 'bg-status-danger/60' },
  alert:  { core: 'bg-status-alert',   ring: 'bg-status-alert/60' },
};

export function StatusDot({
  tone = 'live',
  pulse = true,
  size = 10,
  className = '',
}: {
  tone?: Tone;
  pulse?: boolean;
  size?: 8 | 10 | 12;
  className?: string;
}) {
  const t = TONES[tone];
  const px = `${size}px`;
  return (
    <span
      className={`relative inline-block rounded-full ${t.core} ${className}`}
      style={{ width: px, height: px }}
      aria-hidden
    >
      {pulse && (
        <span
          className={`absolute inset-0 rounded-full ${t.ring} animate-pulse-ring`}
          style={{ animationDuration: tone === 'danger' ? '1.6s' : '2.4s' }}
        />
      )}
    </span>
  );
}
