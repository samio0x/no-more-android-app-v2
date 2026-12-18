import type { WorkoutFocus } from '../lib/coachEngine';

interface ExercisePoseIllustrationProps {
  title: string;
  focus: WorkoutFocus;
  isRest: boolean;
}

type PoseVariant =
  | 'rest'
  | 'pushup'
  | 'squat'
  | 'plank'
  | 'cobra'
  | 'wall-angel'
  | 'jaw-chin'
  | 'mewing';

export function resolvePoseVariant(
  title: string,
  focus: WorkoutFocus,
  isRest: boolean
): PoseVariant {
  if (isRest) return 'rest';
  const lower = title.toLowerCase();
  if (lower.includes('pushup') || lower.includes('push-up')) return 'pushup';
  if (lower.includes('squat') || lower.includes('lunge')) return 'squat';
  if (lower.includes('plank') || lower.includes('bridge')) return 'plank';
  if (lower.includes('cobra') || lower.includes('cat') || lower.includes('fold')) {
    return 'cobra';
  }
  if (lower.includes('wall') || lower.includes('hang') || lower.includes('reach')) {
    return 'wall-angel';
  }
  if (lower.includes('mew') || lower.includes('tongue')) return 'mewing';
  if (lower.includes('chin') || lower.includes('jaw') || lower.includes('neck')) {
    return 'jaw-chin';
  }
  if (focus === 'Height & Posture') return 'wall-angel';
  if (focus === 'Jawline & Face Yoga') return 'jaw-chin';
  return 'pushup';
}

export function ExercisePoseIllustration({
  title,
  focus,
  isRest,
}: ExercisePoseIllustrationProps) {
  const variant = resolvePoseVariant(title, focus, isRest);

  return (
    <div
      data-testid={`pose-diagram-${variant}`}
      className="w-full h-28 rounded-xl bg-slate-200/70 dark:bg-[#0D1012] border border-slate-300/60 dark:border-neutral-800 flex items-center justify-center overflow-hidden"
    >
      <svg
        viewBox="0 0 220 100"
        className="w-52 h-24 text-teal-600 dark:text-[#4ADE80]"
        aria-hidden="true"
      >
        {variant === 'rest' && (
          <g fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
            <circle cx="110" cy="50" r="24" className="text-amber-500" strokeDasharray="6 6" />
            <path d="M98 54 Q110 34 122 54" className="text-amber-400" />
            <path d="M110 34 L110 20 M104 26 L110 20 L116 26" className="text-amber-400" />
          </g>
        )}

        {variant === 'pushup' && (
          <g fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
            <line x1="25" y1="82" x2="195" y2="82" strokeOpacity="0.25" />
            <circle cx="152" cy="34" r="8" fill="currentColor" fillOpacity="0.2" />
            <line x1="145" y1="40" x2="62" y2="68" />
            <line x1="62" y1="68" x2="46" y2="80" />
            <polyline points="134,44 134,64 142,80" />
            <path d="M104 34 L104 22 M99 27 L104 22 L109 27" strokeWidth="2.5" strokeOpacity="0.85" />
          </g>
        )}

        {variant === 'squat' && (
          <g fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
            <line x1="55" y1="86" x2="165" y2="86" strokeOpacity="0.25" />
            <circle cx="110" cy="24" r="8" fill="currentColor" fillOpacity="0.2" />
            <line x1="110" y1="33" x2="94" y2="56" />
            <polyline points="94,56 126,60 120,84" />
            <polyline points="105,40 132,44" />
            <path d="M74 42 L74 62 M69 57 L74 62 L79 57" strokeWidth="2.5" strokeOpacity="0.85" />
          </g>
        )}

        {variant === 'plank' && (
          <g fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
            <line x1="25" y1="78" x2="195" y2="78" strokeOpacity="0.25" />
            <circle cx="158" cy="44" r="8" fill="currentColor" fillOpacity="0.2" />
            <line x1="150" y1="48" x2="54" y2="62" />
            <line x1="54" y1="62" x2="48" y2="76" />
            <polyline points="142,50 142,74 156,74" />
          </g>
        )}

        {variant === 'cobra' && (
          <g fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
            <line x1="25" y1="82" x2="195" y2="82" strokeOpacity="0.25" />
            <circle cx="156" cy="26" r="8" fill="currentColor" fillOpacity="0.2" />
            <path d="M150 35 Q138 66 105 76 L46 78" />
            <line x1="142" y1="48" x2="146" y2="80" />
            <path d="M174 42 Q180 28 172 18" strokeWidth="2.5" strokeOpacity="0.85" />
          </g>
        )}

        {variant === 'wall-angel' && (
          <g fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
            <line x1="110" y1="12" x2="110" y2="88" strokeOpacity="0.2" strokeDasharray="4 4" />
            <circle cx="110" cy="24" r="8" fill="currentColor" fillOpacity="0.2" />
            <line x1="110" y1="33" x2="110" y2="62" />
            <polyline points="110,42 84,42 80,22" />
            <polyline points="110,42 136,42 140,22" />
            <polyline points="110,62 98,86" />
            <polyline points="110,62 122,86" />
          </g>
        )}

        {variant === 'jaw-chin' && (
          <g fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M90 78 L90 56 Q82 40 94 26 Q112 14 130 28 Q134 40 124 52 L116 60 L116 78" />
            <path d="M126 32 L134 36 L124 46" />
            <path d="M148 56 L148 24 M142 30 L148 24 L154 30" strokeWidth="2.5" strokeOpacity="0.85" />
          </g>
        )}

        {variant === 'mewing' && (
          <g fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M84 82 L84 56 Q78 36 92 22 Q114 12 132 28 Q136 42 124 54 L112 62 L112 82" />
            <path d="M100 44 Q112 36 122 44" stroke="#F59E0B" strokeWidth="3" />
            <path d="M111 54 L111 40 M107 44 L111 40 L115 44" stroke="#F59E0B" strokeWidth="2.2" />
          </g>
        )}
      </svg>
    </div>
  );
}
