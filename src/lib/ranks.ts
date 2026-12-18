export type BadgeVisualKey =
  | 'clown'
  | 'noob'
  | 'novice'
  | 'average'
  | 'advanced'
  | 'sigma'
  | 'chad'
  | 'absolute_chad'
  | 'giga_chad';

export interface RankMilestone {
  id: BadgeVisualKey;
  minDays: number;
  minHours: number;
  title: string;
  tierLabel: string;
  description: string;
}

export const RANK_MILESTONES: RankMilestone[] = [
  {
    id: 'clown',
    minDays: 0,
    minHours: 0,
    title: 'Clown',
    tierLabel: '0+ Days',
    description: 'Day zero. Drop the excuses, lock in your goal, and start your streak.',
  },
  {
    id: 'noob',
    minDays: 1,
    minHours: 24,
    title: 'Noob',
    tierLabel: '1+ Days',
    description: 'First 24 hours clean. Breaking the automatic loop starts here.',
  },
  {
    id: 'novice',
    minDays: 3,
    minHours: 72,
    title: 'Novice',
    tierLabel: '3+ Days',
    description: '3 days clean. Past the initial boredom spike.',
  },
  {
    id: 'average',
    minDays: 7,
    minHours: 168,
    title: 'Average',
    tierLabel: '7+ Days',
    description: '1 full week clean. Focus and daily energy are climbing.',
  },
  {
    id: 'advanced',
    minDays: 15,
    minHours: 360,
    title: 'Advanced',
    tierLabel: '15+ Days',
    description: '15+ days clean. Stronger self-control and mental clarity.',
  },
  {
    id: 'sigma',
    minDays: 30,
    minHours: 720,
    title: 'Sigma',
    tierLabel: '30+ Days',
    description: '30+ days clean. A full month of disciplined habits locked in.',
  },
  {
    id: 'chad',
    minDays: 45,
    minHours: 1080,
    title: 'Chad',
    tierLabel: '45+ Days',
    description: '45+ days clean. Impulse control and confidence are second nature.',
  },
  {
    id: 'absolute_chad',
    minDays: 60,
    minHours: 1440,
    title: 'Absolute Chad',
    tierLabel: '60+ Days',
    description: '60+ days clean. Deep habit rewiring and unshakable calm.',
  },
  {
    id: 'giga_chad',
    minDays: 120,
    minHours: 2880,
    title: 'Giga Chad',
    tierLabel: '120+ Days',
    description: '120+ days clean. Complete mastery over urges and daily focus.',
  },
];
