'use client';
import { useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api';

// Premium call audio player. Fetches the recording blob through the proxy, decodes it
// into per-bar peaks via WebAudio, then renders a click-to-seek SVG waveform on top of
// a hidden <audio> for playback. No third-party dependencies.

const BAR_COUNT = 160;
const SPEEDS = [1, 1.25, 1.5, 2] as const;

function fmtTime(seconds: number): string {
  if (!isFinite(seconds) || seconds < 0) return '0:00';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

// Downsample raw PCM into BAR_COUNT peak values in [0,1].
function computePeaks(buffer: AudioBuffer): number[] {
  const ch = buffer.getChannelData(0);
  const step = Math.max(1, Math.floor(ch.length / BAR_COUNT));
  const peaks = new Array<number>(BAR_COUNT).fill(0);
  for (let i = 0; i < BAR_COUNT; i++) {
    const start = i * step;
    const end = Math.min(start + step, ch.length);
    let peak = 0;
    for (let j = start; j < end; j++) {
      const v = Math.abs(ch[j] ?? 0);
      if (v > peak) peak = v;
    }
    peaks[i] = peak;
  }
  // Normalize to full height
  const max = Math.max(...peaks, 0.001);
  return peaks.map((p) => p / max);
}

export function WaveformPlayer({
  callId,
  className = '',
}: {
  callId: string;
  className?: string;
}) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [src, setSrc] = useState<string | null>(null);
  const [peaks, setPeaks] = useState<number[] | null>(null);
  const [duration, setDuration] = useState(0);
  const [current, setCurrent] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(1);
  const [error, setError] = useState<string | null>(null);
  const [errorReason, setErrorReason] = useState<string | null>(null);
  const [status, setStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');

  // Fetch + decode
  useEffect(() => {
    let cancelled = false;
    let revoke: string | null = null;
    setStatus('loading');
    setError(null);
    setPeaks(null);
    setSrc(null);

    (async () => {
      try {
        const blob = await api.getCallRecording(callId);
        if (cancelled) return;

        // Playback URL for the <audio> element
        const objectUrl = URL.createObjectURL(blob);
        revoke = objectUrl;
        setSrc(objectUrl);

        // Decode for waveform peaks
        const arrayBuf = await blob.arrayBuffer();
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const AC = (window.AudioContext ?? (window as any).webkitAudioContext) as typeof AudioContext;
        const ctx = new AC();
        try {
          const decoded = await ctx.decodeAudioData(arrayBuf.slice(0));
          if (!cancelled) {
            setPeaks(computePeaks(decoded));
            setDuration(decoded.duration);
            setStatus('ready');
          }
        } finally {
          ctx.close().catch(() => void 0);
        }
      } catch (e) {
        if (!cancelled) {
          const err = e as Error;
          setError(err.message ?? String(e));
          setErrorReason(err.name && err.name !== 'Error' ? err.name : null);
          setStatus('error');
        }
      }
    })();

    return () => {
      cancelled = true;
      if (revoke) URL.revokeObjectURL(revoke);
    };
  }, [callId]);

  // Sync <audio> playback state → local state
  useEffect(() => {
    const a = audioRef.current;
    if (!a) return;
    const onTime = () => setCurrent(a.currentTime);
    const onDur = () => a.duration && setDuration(a.duration);
    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    const onEnded = () => setPlaying(false);
    a.addEventListener('timeupdate', onTime);
    a.addEventListener('loadedmetadata', onDur);
    a.addEventListener('play', onPlay);
    a.addEventListener('pause', onPause);
    a.addEventListener('ended', onEnded);
    return () => {
      a.removeEventListener('timeupdate', onTime);
      a.removeEventListener('loadedmetadata', onDur);
      a.removeEventListener('play', onPlay);
      a.removeEventListener('pause', onPause);
      a.removeEventListener('ended', onEnded);
    };
  }, [src]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.playbackRate = speed;
  }, [speed]);

  const togglePlay = () => {
    const a = audioRef.current;
    if (!a || !src) return;
    if (a.paused) void a.play();
    else a.pause();
  };

  const seekTo = (ratio: number) => {
    const a = audioRef.current;
    if (!a || !duration) return;
    a.currentTime = Math.max(0, Math.min(duration, duration * ratio));
    setCurrent(a.currentTime);
  };

  const onWaveClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = (e.clientX - rect.left) / rect.width;
    seekTo(ratio);
  };

  const progress = duration > 0 ? current / duration : 0;

  // Render a friendlier "recording expired" card instead of the player chrome when Vapi
  // has pruned the audio (14-day retention). Transcript still shows below so the call
  // detail remains useful.
  if (status === 'error' && errorReason === 'retention_expired') {
    return (
      <div className={`card p-5 border-line/70 bg-ink-50/60 ${className}`}>
        <div className="flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-full bg-ink-200/50 grid place-items-center text-ink-500 flex-shrink-0">
            <svg width={18} height={18} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <circle cx="10" cy="10" r="7.5" />
              <path d="M10 6v4l2.5 2" />
            </svg>
          </div>
          <div className="min-w-0 flex-1">
            <div className="eyebrow text-ink-500 mb-1">Audio unavailable</div>
            <h4 className="text-ink font-semibold text-[14px] leading-snug">
              Recording is past the retention window
            </h4>
            <p className="text-ink-500 text-[12.5px] mt-1 leading-relaxed">
              Your Vapi plan keeps audio for 14 days. This call's transcript is still saved
              below — the audio file has been pruned from Vapi's storage.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`card-dark p-4 ${className}`}>
      <audio ref={audioRef} src={src ?? undefined} preload="metadata" hidden />

      <div className="flex items-center gap-3.5">
        {/* Play / pause */}
        <button
          onClick={togglePlay}
          disabled={status !== 'ready'}
          className="flex-shrink-0 w-11 h-11 rounded-full bg-ember hover:bg-ember-hover text-white grid place-items-center transition-all active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed shadow-[0_0_0_4px_rgba(242,107,31,.14)]"
          aria-label={playing ? 'Pause' : 'Play'}
        >
          {playing ? (
            <svg width={14} height={14} viewBox="0 0 14 14" fill="currentColor" aria-hidden>
              <rect x="2" y="1.5" width="3.5" height="11" rx="1" />
              <rect x="8.5" y="1.5" width="3.5" height="11" rx="1" />
            </svg>
          ) : (
            <svg width={14} height={14} viewBox="0 0 14 14" fill="currentColor" aria-hidden>
              <path d="M3.5 2.2 12 7 3.5 11.8V2.2Z" />
            </svg>
          )}
        </button>

        {/* Waveform */}
        <div className="flex-1 min-w-0">
          {status === 'loading' && <WaveformSkeleton />}
          {status === 'error' && (
            <div className="text-ink-400 text-[13px] py-3">Recording unavailable · {error}</div>
          )}
          {status === 'ready' && peaks && (
            <Waveform peaks={peaks} progress={progress} onClick={onWaveClick} />
          )}
          {status === 'idle' && <WaveformSkeleton />}
        </div>

        {/* Time */}
        <div className="tabular text-[12.5px] text-ink-300 flex-shrink-0 min-w-[80px] text-right">
          <span className="text-white">{fmtTime(current)}</span>
          <span className="text-ink-500 mx-1">/</span>
          <span>{fmtTime(duration)}</span>
        </div>

        {/* Speed */}
        <div className="flex-shrink-0 flex items-center bg-ink-900 border border-ink-800 rounded-full p-0.5">
          {SPEEDS.map((s) => (
            <button
              key={s}
              onClick={() => setSpeed(s)}
              className={`tabular text-[11.5px] font-semibold px-2 py-1 rounded-full transition-colors ${
                speed === s
                  ? 'bg-white text-ink-950'
                  : 'text-ink-400 hover:text-white'
              }`}
            >
              {s}×
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

// Silky-thin bar waveform, click to seek.
function Waveform({
  peaks,
  progress,
  onClick,
}: {
  peaks: number[];
  progress: number;
  onClick: (e: React.MouseEvent<SVGSVGElement>) => void;
}) {
  const H = 40;
  const W = peaks.length * 3; // 2px bar + 1px gap
  const playedCount = Math.round(peaks.length * progress);

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="none"
      onClick={onClick}
      className="w-full h-10 cursor-pointer"
      role="slider"
      aria-label="Playback position"
      aria-valuenow={Math.round(progress * 100)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      {peaks.map((p, i) => {
        const barH = Math.max(2, p * H);
        const y = (H - barH) / 2;
        const x = i * 3;
        const played = i < playedCount;
        return (
          <rect
            key={i}
            x={x}
            y={y}
            width={2}
            height={barH}
            rx={1}
            fill={played ? '#F26B1F' : 'rgba(255,255,255,.24)'}
          />
        );
      })}
    </svg>
  );
}

function WaveformSkeleton() {
  return (
    <div
      className="h-10 rounded animate-shimmer"
      style={{
        backgroundImage:
          'linear-gradient(90deg, rgba(255,255,255,.05) 0%, rgba(255,255,255,.15) 40%, rgba(255,255,255,.05) 80%)',
        backgroundSize: '200% 100%',
      }}
    />
  );
}
