// Extra routines people can add beside Morning, Night and Health, each with starter steps that can
// be unticked before adding and edited later. For girls and boys alike: makeup, nails, a spa night,
// shaving and beard care, hair care, body care, or a blank one.
import type { RoutineKind } from '@/db/types';
import type { SFSymbol } from 'expo-symbols';

export type KindInfo = {
  kind: RoutineKind;
  name: string;
  /** One line about it in the picker */
  blurb: string;
  icon: SFSymbol;
  /** Suggested days (0 = Sun); empty = every day */
  days: number[];
  time: 'am' | 'pm';
  /** A step name whose photo stands for the whole routine */
  cover: string;
  steps: { name: string; note: string }[];
};

export const ROUTINE_KINDS: KindInfo[] = [
  {
    kind: 'makeup',
    name: 'Makeup',
    blurb: 'Primer to setting spray, on the days you wear it',
    icon: 'paintbrush.pointed',
    days: [1, 2, 3, 4, 5],
    time: 'am',
    cover: 'Mascara',
    steps: [
      { name: 'Primer', note: 'A thin layer after SPF' },
      { name: 'Foundation or skin tint', note: 'Blend out from the centre of the face' },
      { name: 'Concealer', note: 'Only where you need it' },
      { name: 'Brows', note: 'Brush up, fill sparse spots' },
      { name: 'Mascara', note: 'Wiggle at the root, two coats' },
      { name: 'Lip colour', note: '' },
      { name: 'Setting spray', note: 'Two or three mists' },
    ],
  },
  {
    kind: 'nails',
    name: 'Nails',
    blurb: 'A weekly manicure or pedicure at home',
    icon: 'hand.raised.fingers.spread',
    days: [0],
    time: 'pm',
    cover: 'Nail colour',
    steps: [
      { name: 'Remove old polish', note: '' },
      { name: 'Shape and file nails', note: 'File in one direction' },
      { name: 'Cuticle oil', note: 'Massage in, push cuticles back gently' },
      { name: 'Base coat', note: '2 minutes to dry' },
      { name: 'Nail colour', note: 'Two thin coats, 2 minutes between' },
      { name: 'Top coat', note: '' },
      { name: 'Hand cream', note: '' },
    ],
  },
  {
    kind: 'spa',
    name: 'Spa night',
    blurb: 'Masks, a scrub and a slow evening once a week',
    icon: 'sparkles',
    days: [6],
    time: 'pm',
    cover: 'Face mask',
    steps: [
      { name: 'Face mask', note: '10 minutes, then rinse' },
      { name: 'Hair mask', note: '15 minutes under a warm towel' },
      { name: 'Body scrub', note: 'In the shower, gentle circles' },
      { name: 'Foot soak', note: '10 minutes in warm water' },
      { name: 'Body oil', note: 'On damp skin' },
      { name: 'Lip mask', note: 'Leave on overnight' },
    ],
  },
  {
    kind: 'shave',
    name: 'Shave & beard',
    blurb: 'A close shave or a tidy beard, without the irritation',
    icon: 'mustache',
    days: [1, 3, 5],
    time: 'am',
    cover: 'Shave with the grain',
    steps: [
      { name: 'Pre-shave warm rinse', note: 'Softens the hair, 1 minute' },
      { name: 'Shaving cream', note: '' },
      { name: 'Shave with the grain', note: 'Sharp blade, light strokes' },
      { name: 'Cold rinse after shaving', note: '' },
      { name: 'Aftershave balm', note: 'Alcohol-free is kinder' },
      { name: 'Beard oil', note: 'A few drops, comb through' },
    ],
  },
  {
    kind: 'hair',
    name: 'Hair care',
    blurb: 'A weekly treatment for scalp and lengths',
    icon: 'comb',
    days: [3],
    time: 'pm',
    cover: 'Hair mask',
    steps: [
      { name: 'Scalp massage', note: '5 minutes with fingertips' },
      { name: 'Hair mask', note: '10 minutes, then rinse' },
      { name: 'Leave-in conditioner', note: 'Mid-lengths to ends' },
      { name: 'Silk pillowcase or loose braid', note: '' },
    ],
  },
  {
    kind: 'body',
    name: 'Body care',
    blurb: 'Smooth skin from neck to toes, twice a week',
    icon: 'figure.stand',
    days: [2, 5],
    time: 'pm',
    cover: 'Body lotion',
    steps: [
      { name: 'Dry brush', note: '2 minutes before the shower, towards the heart' },
      { name: 'Body lotion', note: 'Right after the shower' },
      { name: 'Foot cream', note: 'Socks on for a softer heel' },
    ],
  },
  {
    kind: 'massage',
    name: 'Face massage',
    blurb: 'Ten calm minutes of face yoga and massage, with a timer for each move',
    icon: 'face.smiling',
    days: [1, 3, 5],
    time: 'pm',
    cover: 'Face oil or balm',
    steps: [
      { name: 'Clean hands and face', note: '' },
      { name: 'Face oil or balm', note: 'A few drops so your fingers glide' },
      { name: 'Jawline sweeps', note: '1 minute, from the chin up to the ears' },
      { name: 'Cheek lifts', note: '1 minute, small circles up and out' },
      { name: 'Under-eye taps', note: '30 seconds, ring finger, very light' },
      { name: 'Forehead smoothing', note: '1 minute, from the centre out to the temples' },
      { name: 'Neck drainage', note: '1 minute, from behind the ears down to the collarbone' },
      { name: 'Gua sha, if you have one', note: '2 minutes, flat to the skin, always upward' },
    ],
  },
  {
    kind: 'custom',
    name: 'My routine',
    blurb: 'Start blank and add your own steps',
    icon: 'plus.circle',
    days: [],
    time: 'pm',
    cover: '',
    steps: [],
  },
];

export const kindInfo = (k: RoutineKind) => ROUTINE_KINDS.find((x) => x.kind === k) ?? ROUTINE_KINDS[ROUTINE_KINDS.length - 1];
