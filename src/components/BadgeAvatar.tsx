import { useState } from 'react';
import type { BadgeVisualKey } from '../lib/ranks';

interface BadgeAvatarProps {
  badgeId: BadgeVisualKey | string;
  alt: string;
  sizeClass?: string;
  locked?: boolean;
  borderClass?: string;
  bgClass?: string;
}

const VALID_BADGE_IDS = new Set<string>([
  'clown',
  'noob',
  'novice',
  'average',
  'advanced',
  'sigma',
  'chad',
  'absolute_chad',
  'giga_chad',
]);

export function BadgeAvatar({
  badgeId,
  alt,
  sizeClass = 'w-14 h-14',
  locked = false,
  borderClass = 'border-2 border-white',
  bgClass = 'bg-white',
}: BadgeAvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const safeId = VALID_BADGE_IDS.has(badgeId) ? badgeId : 'clown';
  const src = `/assets/badges/${safeId}.png`;

  return (
    <div
      className={`${sizeClass} rounded-full overflow-hidden ${bgClass} ${borderClass} shrink-0 flex items-center justify-center ${
        locked ? 'opacity-40 grayscale' : ''
      }`}
    >
      {imgFailed ? (
        <span
          role="img"
          aria-label={alt}
          className="text-xs font-bold text-neutral-700 px-1 text-center truncate"
        >
          {safeId.replace('_', ' ')}
        </span>
      ) : (
        <img
          src={src}
          alt={alt}
          referrerPolicy="no-referrer"
          draggable={false}
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover scale-[1.03]"
        />
      )}
    </div>
  );
}
