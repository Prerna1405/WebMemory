import { useState } from 'react';
import { Globe } from 'lucide-react';
import { cn } from '@/lib/utils';

export function ResourceFavicon({
  src,
  domain,
  size = 'md',
  className,
}: {
  src?: string | null;
  domain: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const dim = size === 'sm' ? 'h-5 w-5' : size === 'lg' ? 'h-10 w-10' : 'h-8 w-8';
  const imgDim = size === 'sm' ? 'h-3.5 w-3.5' : size === 'lg' ? 'h-6 w-6' : 'h-4 w-4';

  const url = src || `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=64`;

  return (
    <div
      className={cn(
        'shrink-0 rounded-xl bg-white/[0.06] border border-white/[0.08] flex items-center justify-center overflow-hidden',
        dim,
        className
      )}
    >
      {!failed ? (
        <img
          src={url}
          alt=""
          className={cn(imgDim, 'object-contain')}
          loading="lazy"
          onError={() => setFailed(true)}
        />
      ) : (
        <Globe className={cn(imgDim, 'text-slate-400')} />
      )}
    </div>
  );
}
