// Where a product probably fits, from its name alone, without Apple Intelligence. The person confirms.
import { describeRoutine } from '@/logic/describe';
import type { SlotId } from '@/theme/tokens';

import { CATALOG } from './starters';

export type Placement = { step: string; slot: SlotId; when: 'every' | 'shampoo' | 'exfoliate' | 'optional'; tip: string };

export function guessPlacement(productName: string): Placement | null {
  const r = describeRoutine(productName.toLowerCase().includes('night') ? `At night ${productName}` : productName);
  const key = r.keys[0];
  if (key) {
    const c = CATALOG.find((x) => x.key === key);
    if (c && c.type !== 'water')
      return {
        step: c.name,
        slot: c.slot as SlotId,
        when: c.on === 'shampoo' || c.on === 'exfoliate' || c.on === 'optional' ? c.on : 'every',
        tip: c.note,
      };
  }
  const own = r.own[0];
  return own ? { step: own.name, slot: own.slot, when: 'every', tip: 'Start a few nights a week; skip if it stings.' } : null;
}
