// Hand-crafted stroke icons — 1.5px stroke, 20x20 viewbox, currentColor for tint.
// Small library keeps bundle tight vs. lucide-react and matches the premium aesthetic.

type IconProps = { className?: string; size?: number };

const base = (size: number) => ({
  width: size,
  height: size,
  viewBox: '0 0 20 20',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.5,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
});

export const Icon = {
  Overview: ({ className, size = 18 }: IconProps) => (
    <svg {...base(size)} className={className} aria-hidden>
      <rect x="2.5" y="2.5" width="6.5" height="8" rx="1.5" />
      <rect x="11" y="2.5" width="6.5" height="4.5" rx="1.5" />
      <rect x="2.5" y="12.5" width="6.5" height="5" rx="1.5" />
      <rect x="11" y="9" width="6.5" height="8.5" rx="1.5" />
    </svg>
  ),
  Phone: ({ className, size = 18 }: IconProps) => (
    <svg {...base(size)} className={className} aria-hidden>
      <path d="M4 3.5h3l1.5 4L6.75 8.75a10 10 0 0 0 4.5 4.5l1.25-1.75 4 1.5v3a1.5 1.5 0 0 1-1.5 1.5A12 12 0 0 1 2.5 5a1.5 1.5 0 0 1 1.5-1.5Z" />
    </svg>
  ),
  Booking: ({ className, size = 18 }: IconProps) => (
    <svg {...base(size)} className={className} aria-hidden>
      <rect x="2.5" y="4" width="15" height="13" rx="2" />
      <path d="M6 2.5v3M14 2.5v3M2.5 8h15" />
      <path d="M6.5 12l1.5 1.5L11 10.5" />
    </svg>
  ),
  Agent: ({ className, size = 18 }: IconProps) => (
    <svg {...base(size)} className={className} aria-hidden>
      <circle cx="10" cy="7" r="3" />
      <path d="M3.5 17c0-3.5 2.9-6 6.5-6s6.5 2.5 6.5 6" />
      <circle cx="15" cy="4.5" r="1" fill="currentColor" stroke="none" />
    </svg>
  ),
  Hash: ({ className, size = 18 }: IconProps) => (
    <svg {...base(size)} className={className} aria-hidden>
      <path d="M7.5 3l-1.5 14M14 3l-1.5 14M3 7h14M2.5 13h14" />
    </svg>
  ),
  Billing: ({ className, size = 18 }: IconProps) => (
    <svg {...base(size)} className={className} aria-hidden>
      <rect x="2.5" y="5" width="15" height="10" rx="1.5" />
      <path d="M2.5 8.5h15" />
      <path d="M5.5 12h3" />
    </svg>
  ),
  Calendar: ({ className, size = 18 }: IconProps) => (
    <svg {...base(size)} className={className} aria-hidden>
      <rect x="3" y="4" width="14" height="13" rx="2" />
      <path d="M6.5 2.5v3M13.5 2.5v3M3 8h14" />
    </svg>
  ),
  Customers: ({ className, size = 18 }: IconProps) => (
    <svg {...base(size)} className={className} aria-hidden>
      <circle cx="7" cy="7" r="3" />
      <circle cx="14" cy="8.5" r="2.2" />
      <path d="M2 17c0-2.5 2.2-4.5 5-4.5s5 2 5 4.5" />
      <path d="M12 17c0-2 1.5-3.5 3.5-3.5S18 15 18 17" />
    </svg>
  ),
  Test: ({ className, size = 18 }: IconProps) => (
    <svg {...base(size)} className={className} aria-hidden>
      <path d="M10 2v3M10 15v3M4 10h3M13 10h3M5.5 5.5l2 2M12.5 12.5l2 2M5.5 14.5l2-2M12.5 7.5l2-2" />
      <circle cx="10" cy="10" r="1.5" fill="currentColor" stroke="none" />
    </svg>
  ),
  Settings: ({ className, size = 18 }: IconProps) => (
    <svg {...base(size)} className={className} aria-hidden>
      <circle cx="10" cy="10" r="2.5" />
      <path d="M10 2v2M10 16v2M2 10h2M16 10h2M4.5 4.5l1.4 1.4M14.1 14.1l1.4 1.4M4.5 15.5l1.4-1.4M14.1 5.9l1.4-1.4" />
    </svg>
  ),
  Help: ({ className, size = 18 }: IconProps) => (
    <svg {...base(size)} className={className} aria-hidden>
      <circle cx="10" cy="10" r="7.5" />
      <path d="M7.8 8a2.2 2.2 0 1 1 3.5 1.8c-.7.5-1.3.8-1.3 1.7" />
      <circle cx="10" cy="14" r=".9" fill="currentColor" stroke="none" />
    </svg>
  ),
  Alert: ({ className, size = 18 }: IconProps) => (
    <svg {...base(size)} className={className} aria-hidden>
      <path d="M10 2 2.5 16h15L10 2Z" />
      <path d="M10 8v3.5M10 13.5v.5" />
    </svg>
  ),
  ChevronDown: ({ className, size = 16 }: IconProps) => (
    <svg {...base(size)} className={className} aria-hidden>
      <path d="M5 7.5 10 12.5 15 7.5" />
    </svg>
  ),
};
