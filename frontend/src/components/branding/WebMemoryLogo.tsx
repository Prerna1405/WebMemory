import { cn } from '@/lib/utils';

interface LogoProps {
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  className?: string;
}

export function WebMemoryLogo({ size = 'md', showWordmark = true, className }: LogoProps) {
  const iconSize = size === 'sm' ? 'h-7 w-7' : size === 'lg' ? 'h-11 w-11' : 'h-8 w-8';
  const textSize = size === 'sm' ? 'text-base' : size === 'lg' ? 'text-2xl' : 'text-lg';

  return (
    <div className={cn('inline-flex items-center gap-2.5 select-none', className)}>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 64 64"
        fill="none"
        className={cn(iconSize, 'shrink-0 drop-shadow-[0_0_12px_rgba(139,92,246,0.4)]')}
      >
        <defs>
          <linearGradient id="wm-bg-c" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#1e1b4b" />
            <stop offset="55%" stopColor="#0f172a" />
            <stop offset="100%" stopColor="#0c2640" />
          </linearGradient>
          <linearGradient id="wm-g-c" x1="12" y1="12" x2="52" y2="52" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#a78bfa" />
            <stop offset="50%" stopColor="#6366f1" />
            <stop offset="100%" stopColor="#38bdf8" />
          </linearGradient>
        </defs>
        <rect width="64" height="64" rx="16" fill="url(#wm-bg-c)" />
        <rect
          x="1.5"
          y="1.5"
          width="61"
          height="61"
          rx="14.5"
          stroke="url(#wm-g-c)"
          strokeOpacity="0.5"
          strokeWidth="1.5"
        />
        <path
          d="M16 20 L25 44 L32 28 L39 44 L48 20"
          stroke="url(#wm-g-c)"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <line x1="16" y1="20" x2="32" y2="28" stroke="#38bdf8" strokeOpacity="0.45" strokeWidth="1.5" />
        <line x1="48" y1="20" x2="32" y2="28" stroke="#a78bfa" strokeOpacity="0.45" strokeWidth="1.5" />
        <circle cx="16" cy="20" r="4" fill="#a78bfa" />
        <circle cx="48" cy="20" r="4" fill="#38bdf8" />
        <circle cx="32" cy="28" r="3.5" fill="#e0e7ff" />
        <circle cx="25" cy="44" r="3.5" fill="#818cf8" />
        <circle cx="39" cy="44" r="3.5" fill="#38bdf8" />
      </svg>
      {showWordmark && (
        <span className={cn('font-display font-bold tracking-tight text-white', textSize)}>
          Web<span className="gradient-text">Memory</span>
        </span>
      )}
    </div>
  );
}
