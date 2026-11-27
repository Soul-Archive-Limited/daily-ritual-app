import { createContext, useContext, useState, type ReactNode } from 'react';

import { getLocales } from 'expo-localization';

import { regionOf, type Region } from '@/data/regions';
import { PRESETS } from '@/data/starters';
import type { Budget, Goal, SkinType, Step, StepRule } from '@/db/types';

/** What the person has chosen so far during setup. */
export type Draft = {
  name: string;
  /** Catalogue steps ticked (`slot:name`) */
  keys: string[];
  /** Steps they typed in themselves */
  own: { slot: Step['slot']; name: string; on?: StepRule; note?: string }[];
  washDays: number[];
  skin: SkinType | null;
  /** What they want (optional, several): steers the routine check and the build-for-me routine */
  goals: Goal[];
  /** Set when they used "Build one for me" */
  budget: Budget | null;
  /** Where they shop (from the phone's region, changeable), for example products */
  region: Region;
  /** Product names typed in setup, by catalogue key or `own:slot:name` */
  products: Record<string, string>;
  /** Jump back to this question (from the reveal's "Change steps") */
  goTo?: 'routine';
};

/** A patch, or a function of the latest draft (for quick taps that build on each other). */
type Patch = Partial<Draft> | ((d: Draft) => Partial<Draft>);

const Ctx = createContext<{ draft: Draft; set: (patch: Patch) => void } | null>(null);

export function DraftProvider({ children }: { children: ReactNode }) {
  const [draft, setDraft] = useState<Draft>({
    name: '',
    // Starts from Simple so the screen isn't empty; every tick can be changed.
    keys: PRESETS.find((p) => p.id === 'simple')!.keys,
    own: [],
    washDays: [1, 3, 5],
    skin: null,
    goals: [],
    budget: null,
    region: regionOf(getLocales()[0]?.regionCode),
    products: {},
  });
  return <Ctx.Provider value={{ draft, set: (p) => setDraft((d) => ({ ...d, ...(typeof p === 'function' ? p(d) : p) })) }}>{children}</Ctx.Provider>;
}

export const useDraft = () => useContext(Ctx)!;
