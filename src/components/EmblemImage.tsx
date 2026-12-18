import { useState } from 'react';
import { Shield } from 'lucide-react';

interface EmblemImageProps {
  src: string;
  alt: string;
  className?: string;
  locked?: boolean;
}

export function EmblemImage({
  src,
  alt,
  className = 'w-16 h-16',
  locked = false,
}: EmblemImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`${className} rounded-2xl bg-gradient-to-br from-slate-800 to-slate-950 border border-slate-700/60 flex items-center justify-center text-emerald-400 shrink-0 ${
          locked ? 'opacity-40 grayscale' : ''
        }`}
        aria-label={alt}
      >
        <Shield className="w-1/2 h-1/2" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${className} rounded-2xl object-cover border border-slate-200/70 dark:border-slate-800 shrink-0 ${
        locked ? 'opacity-40 grayscale' : ''
      }`}
    />
  );
}
