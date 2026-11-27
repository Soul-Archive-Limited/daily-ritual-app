import type { SlotId } from '@/theme/tokens';

/** When a step is scheduled. Same values as the web app's `on`. */
export type StepRule = 'every' | 'shampoo' | 'noshampoo' | 'exfoliate' | 'noexfoliate' | 'optional';

/** An extra routine's id; its steps use it as their slot. */
export type RoutineId = `r_${string}`;
/** Where a step belongs: one of the three daily routines, or an extra routine. */
export type StepSlot = SlotId | RoutineId;
export const isExtra = (slot: StepSlot | string | undefined): slot is RoutineId => typeof slot === 'string' && slot.startsWith('r_');

/** Kinds of extra routine, each with its own starter steps and photos. */
export type RoutineKind = 'makeup' | 'nails' | 'spa' | 'shave' | 'hair' | 'body' | 'massage' | 'custom';

/** A routine beyond Morning, Night and Health: makeup, nails, a spa night… on the days it's set for. */
export type ExtraRoutine = {
  id: RoutineId;
  kind: RoutineKind;
  name: string;
  /** Weekdays it happens (0 = Sun); empty = every day */
  days: number[];
  /** Every how many weeks (a spa night every 2 weeks, a hair mask every 4); 1 or missing = every week */
  every?: 1 | 2 | 4;
  /** Any day in a week it happens: the weeks between count from this one ('YYYY-MM-DD') */
  since?: string;
  /** Done in the morning or at night (orders it on Today) */
  time: 'am' | 'pm';
  paused?: boolean;
  /** Reminder time on its days, 'HH:MM' local; none = no reminder */
  remind?: string;
};

export type Step = {
  id: string;
  slot: StepSlot;
  name: string;
  product: string;
  note: string;
  on: StepRule;
  essential?: boolean;
  paused?: boolean;
  type?: 'water';
  /** Water goal in ml */
  goal?: number;
};

export type Place = {
  name: string;
  country?: string;
  lat?: number;
  lon?: number;
  tz?: string;
  /** ms epoch when set */
  at?: number;
  manual?: boolean;
};

/** App settings. Steps live in their own table. */
export type Config = {
  name: string;
  startedAt: string; // YYYY-MM-DD
  shampooDays: number[]; // 0 = Sun
  exfoliateDays: number[];
  exfoliateMode: boolean;
  checkinEvery: number;
  /** Extra routines beyond Morning, Night and Health (makeup, nails, spa night…) */
  routines?: ExtraRoutine[];
  reminders: { am: string; pm: string };
  lastTz?: string;
  place?: Place;
  heightCm?: number;
  cards?: Partial<Record<'ask' | 'next' | 'sun' | 'restock' | 'activity', boolean>>;
  /** Local notifications. Undefined until a choice is made on the Today card. */
  notify?: {
    on: boolean;
    /** Kinds of reminder turned off (all on by default) */
    off?: Partial<Record<NudgeKind, boolean>>;
    /** Keep step and product names off the Lock Screen */
    discreet?: boolean;
  };
  /** Nudge to reapply SPF during strong sun after sunscreen was ticked. */
  spfNudge?: boolean;
  /** Calm mode: no XP, ranks, quests or level-ups anywhere. Lune and streaks stay. */
  calm?: boolean;
  /** Show the Body view (weight and BMI) in Progress. Off for new setups, on if never set. */
  body?: boolean;
  /** Play the chime on a perfect day (default on) */
  sounds?: boolean;
  /** From setup: how the skin usually feels, and what they want from the routine */
  skinType?: SkinType;
  goals?: Goal[];
  /** Progress per goal (set in setup or Routine › Goals) */
  goalLog?: Partial<Record<Goal, GoalState>>;
  /** From setup: rough budget for new products, and minutes a day */
  budget?: Budget;
  /** The shop "Buy" opens (a shop id from our list), or 'auto' / unset for the best one for their country */
  shop?: string;
  /** Where they shop, for example products (see src/data/regions.ts) */
  region?: import('@/data/regions').Region;
  /** Day the weekly quick skin check on Today was put off */
  quickSkip?: string;
  /** The 28-day program you're on (Plus), and past ones */
  program?: { id: 'spf' | 'calm' | 'barrier'; start: string; ended?: string };
  /** What Lune wears and the orb's colours, picked from what levels have unlocked */
  look?: { outfit?: LuneOutfit; orb?: OrbTheme; avatar?: string };
};

/** Reminder kinds that can be turned off one by one. */
export type NudgeKind = 'routine' | 'missed' | 'streak' | 'checkin' | 'restock';

export type LuneOutfit = 'none' | 'bow' | 'leaf' | 'headband' | 'sunnies' | 'flowers' | 'scarf' | 'halo' | 'crown';
export type OrbTheme = 'aura' | 'dawn' | 'ocean' | 'night' | 'gold' | 'pearl';

/** $ under ~€15 a product, $$ ~€15–35, $$$ above. */
export type Budget = 1 | 2 | 3;

export type SkinType = 'dry' | 'combination' | 'oily' | 'sensitive';
/** What someone wants from their routine. Several can be picked; each can later be marked reached. */
export type Goal =
  | 'glow'
  | 'clear'
  | 'spots'
  | 'hydration'
  | 'texture'
  | 'circles'
  | 'dandruff'
  | 'hairfall'
  | 'hair'
  | 'habit';

/** How a goal is going: when it was set, the last check, and when it was reached. */
export type GoalState = { since: string; checked?: string; trend?: 'better' | 'same' | 'worse'; reached?: string };

/** Snapshot of a step definition stored with each day (web: defs). */
export type StepDef = { n: string; s: StepSlot; p?: string; t?: 'water'; g?: number };

export type DayFlags = { shampoo?: boolean; exfoliate?: boolean; travel?: boolean };

export type Activity = { type: string; at: number };

/** One logged day. Shape matches the web app's day document. */
export type Day = {
  date: string; // YYYY-MM-DD
  tz?: string;
  flags?: DayFlags;
  /** Expected step ids, snapshotted on every write (skipped ones excluded) */
  exp?: string[];
  defs?: Record<string, StepDef>;
  /** step id → ms epoch it was ticked */
  done: Record<string, number>;
  /** step id → ms epoch it was skipped */
  skip?: Record<string, number>;
  /** ml */
  water?: number;
  activity?: Activity[];
  places?: string[];
  /** SPF reapply times, ms epoch */
  spf?: number[];
  pct?: number;
  /** ms epoch of last save */
  at?: number;
};

/** Weekly review written on-device by Apple Intelligence. Keyed by the Monday of the week. */
export type Review = {
  week: string;
  at: number;
  headline: string;
  wins: string[];
  slips: string[];
  skin?: string;
  body?: string;
  focus?: string;
};
