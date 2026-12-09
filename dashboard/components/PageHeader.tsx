'use client';
import Link from 'next/link';
import { useState } from 'react';
import { TestAgentDialog } from './TestAgentDialog';

export function PageHeader({
  title,
  subtitle,
  aiNumber,
  showActions = false,
  onListenClick,
}: {
  title: string;
  subtitle?: string;
  aiNumber?: string | null;
  showActions?: boolean;
  onListenClick?: () => void;
}) {
  const [testOpen, setTestOpen] = useState(false);

  return (
    <>
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 px-4 md:px-[30px] py-5 border-b border-line bg-white sticky top-0 z-10">
        <div>
          <h1 className="display text-[22px] font-bold">{title}</h1>
          {subtitle && <p className="text-muted text-[13.5px] mt-0.5">{subtitle}</p>}
        </div>
        {showActions && (
          <div className="flex gap-2.5">
            <button
              onClick={onListenClick}
              className="bg-white border border-line text-ink font-semibold rounded-[10px] px-4 py-[11px] text-[14.5px] cursor-pointer hover:bg-slate-100"
            >
              Listen to recent call
            </button>
            <button
              onClick={() => setTestOpen(true)}
              className="bg-amber text-[#3a1c00] font-semibold rounded-[10px] px-4 py-[11px] text-[14.5px] cursor-pointer hover:brightness-105"
            >
              Test my agent
            </button>
          </div>
        )}
      </div>
      <TestAgentDialog open={testOpen} onClose={() => setTestOpen(false)} aiNumber={aiNumber} />
    </>
  );
}

export function Breadcrumb({ items }: { items: { label: string; href?: string }[] }) {
  return (
    <div className="display uppercase tracking-[.09em] text-[12px] font-semibold text-muted mb-3">
      {items.map((it, i) => (
        <span key={i}>
          {it.href ? (
            <Link href={it.href} className="hover:text-ink">
              {it.label}
            </Link>
          ) : (
            it.label
          )}
          {i < items.length - 1 && <span className="mx-2">·</span>}
        </span>
      ))}
    </div>
  );
}
