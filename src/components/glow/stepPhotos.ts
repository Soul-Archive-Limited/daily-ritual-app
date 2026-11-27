// Photos for each kind of step, several per kind so the same step looks fresh each day.
// Free Unsplash licence; sources in assets/images/steps/CREDITS.md. Generated list, keep in step with the folder.
import type { StepKind } from '@/logic/stepKind';

export const STEP_PHOTOS: Record<StepKind, number[]> = {
  water: [
    require('../../../assets/images/steps/water-1.jpg'),
    require('../../../assets/images/steps/water-2.jpg'),
    require('../../../assets/images/steps/water-3.jpg'),
    require('../../../assets/images/steps/water-4.jpg'),
  ],
  teeth: [
    require('../../../assets/images/steps/teeth-1.jpg'),
    require('../../../assets/images/steps/teeth-2.jpg'),
    require('../../../assets/images/steps/teeth-3.jpg'),
    require('../../../assets/images/steps/teeth-4.jpg'),
  ],
  shave: [
    require('../../../assets/images/steps/shave-1.jpg'),
    require('../../../assets/images/steps/shave-2.jpg'),
    require('../../../assets/images/steps/shave-3.jpg'),
  ],
  nails: [
    require('../../../assets/images/steps/nails-1.jpg'),
    require('../../../assets/images/steps/nails-2.jpg'),
    require('../../../assets/images/steps/nails-3.jpg'),
    require('../../../assets/images/steps/nails-4.jpg'),
    require('../../../assets/images/steps/nails-5.jpg'),
  ],
  makeup: [
    require('../../../assets/images/steps/makeup-1.jpg'),
    require('../../../assets/images/steps/makeup-2.jpg'),
    require('../../../assets/images/steps/makeup-3.jpg'),
  ],
  cleanse: [
    require('../../../assets/images/steps/cleanse-1.jpg'),
    require('../../../assets/images/steps/cleanse-2.jpg'),
  ],
  sun: [
    require('../../../assets/images/steps/sun-1.jpg'),
    require('../../../assets/images/steps/sun-2.jpg'),
    require('../../../assets/images/steps/sun-3.jpg'),
  ],
  lips: [
    require('../../../assets/images/steps/lips-1.jpg'),
  ],
  deo: [
    require('../../../assets/images/steps/deo-1.jpg'),
    require('../../../assets/images/steps/deo-2.jpg'),
    require('../../../assets/images/steps/deo-3.jpg'),
  ],
  scent: [
    require('../../../assets/images/steps/scent-1.jpg'),
    require('../../../assets/images/steps/scent-2.jpg'),
  ],
  shampoo: [
    require('../../../assets/images/steps/shampoo-1.jpg'),
    require('../../../assets/images/steps/shampoo-2.jpg'),
  ],
  hair: [
    require('../../../assets/images/steps/hair-1.jpg'),
    require('../../../assets/images/steps/hair-2.jpg'),
    require('../../../assets/images/steps/hair-3.jpg'),
  ],
  toner: [
    require('../../../assets/images/steps/toner-1.jpg'),
    require('../../../assets/images/steps/toner-2.jpg'),
  ],
  cream: [
    require('../../../assets/images/steps/cream-1.jpg'),
    require('../../../assets/images/steps/cream-2.jpg'),
    require('../../../assets/images/steps/cream-3.jpg'),
    require('../../../assets/images/steps/cream-4.jpg'),
  ],
  serum: [
    require('../../../assets/images/steps/serum-1.jpg'),
    require('../../../assets/images/steps/serum-2.jpg'),
  ],
  vitamin: [
    require('../../../assets/images/steps/vitamin-1.jpg'),
    require('../../../assets/images/steps/vitamin-2.jpg'),
    require('../../../assets/images/steps/vitamin-3.jpg'),
  ],
  shower: [
    require('../../../assets/images/steps/shower-1.jpg'),
    require('../../../assets/images/steps/shower-2.jpg'),
    require('../../../assets/images/steps/shower-3.jpg'),
  ],
  body: [
    require('../../../assets/images/steps/body-1.jpg'),
    require('../../../assets/images/steps/body-2.jpg'),
    require('../../../assets/images/steps/body-3.jpg'),
  ],
};
