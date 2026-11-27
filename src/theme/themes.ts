// The looks the app can wear. Pearl and Midnight (and Auto, which follows the phone between them)
// are free; the others come with Plus. A theme is one mode (light or dark) with its own surfaces,
// text, accent and aura gradient. Meaning colours (morning, night, health, done, attention) stay
// the same in every theme so a colour always means the same thing.
import type { Palette } from './tokens';

export type ThemeId = 'auto' | 'pearl' | 'midnight' | 'sakura' | 'matcha' | 'ocean' | 'gold';

export type Theme = {
  id: ThemeId;
  name: string;
  plus: boolean;
  /** 'system' follows the phone's light/dark setting */
  mode: 'system' | 'light' | 'dark';
  /** Changes to the light or dark base palette (whichever `mode` uses) */
  over?: Partial<Palette>;
  aura?: [string, string, string];
  /** For the picker tile: page, card and accent */
  swatch: { bg: string | [string, string]; card: string; dot: string | [string, string, string] };
};

const AURA_BASE: [string, string, string] = ['#FFB27A', '#EC6A9C', '#9B7BF2'];

export const THEMES: Theme[] = [
  {
    id: 'auto',
    name: 'Auto',
    plus: false,
    mode: 'system',
    swatch: { bg: ['#F7F6F9', '#0F0E12'], card: '#FFFFFF', dot: AURA_BASE },
  },
  {
    id: 'pearl',
    name: 'Pearl',
    plus: false,
    mode: 'light',
    swatch: { bg: '#F7F6F9', card: '#FFFFFF', dot: AURA_BASE },
  },
  {
    id: 'midnight',
    name: 'Midnight',
    plus: false,
    mode: 'dark',
    swatch: { bg: '#0F0E12', card: '#1B1A20', dot: AURA_BASE },
  },
  {
    id: 'sakura',
    name: 'Sakura Night',
    plus: true,
    mode: 'dark',
    aura: ['#FFC2D6', '#FF8DBE', '#C77DDB'],
    swatch: { bg: ['#20122A', '#5B2A4A'], card: 'rgba(255,230,241,0.12)', dot: '#FF9EC7' },
    over: {
      bg: '#1B1020',
      bg2: '#231429',
      card: '#2A1831',
      card2: '#34203B',
      solid: '#34203B',
      fill: 'rgba(255,230,241,0.08)',
      line: 'rgba(255,230,241,0.08)',
      line2: 'rgba(255,230,241,0.16)',
      grid: 'rgba(255,230,241,0.07)',
      text: '#FFE9F3',
      muted: 'rgba(255,233,243,0.7)',
      dim: '#CDAFC0',
      ink: '#FFE9F3',
      onInk: '#2A1222',
      onInkDim: 'rgba(42,18,34,0.5)',
      rose: '#FF9EC7',
      roseSoft: 'rgba(255,158,199,0.18)',
      roseInk: '#FFC6DE',
      orchid: '#C99BF4',
    },
  },
  {
    id: 'matcha',
    name: 'Matcha',
    plus: true,
    mode: 'light',
    aura: ['#D3E6A4', '#8DB866', '#4F8A43'],
    swatch: { bg: '#EEF3E6', card: '#FFFFFF', dot: '#7FA35C' },
    over: {
      bg: '#EEF3E6',
      bg2: '#E3EBD8',
      card: '#FFFFFF',
      card2: '#F2F6EC',
      solid: '#FFFFFF',
      fill: 'rgba(31,42,23,0.05)',
      line: 'rgba(31,42,23,0.07)',
      line2: 'rgba(31,42,23,0.13)',
      grid: 'rgba(31,42,23,0.06)',
      text: '#1B2214',
      muted: '#535E48',
      dim: '#5F6A54',
      ink: '#1F2A17',
      onInk: '#FFFFFF',
      onInkDim: 'rgba(255,255,255,0.55)',
      rose: '#4F7A2E',
      roseSoft: '#E2EDD3',
      roseInk: '#3B5E20',
      orchid: '#6E9A4A',
    },
  },
  {
    id: 'ocean',
    name: 'Ocean',
    plus: true,
    mode: 'light',
    aura: ['#A6DCF6', '#5BA8E8', '#3C6CD0'],
    swatch: { bg: ['#DDEFFB', '#BFE0F5'], card: 'rgba(255,255,255,0.8)', dot: '#3E8ED0' },
    over: {
      bg: '#E6F2FB',
      bg2: '#D8EAF7',
      card: '#FFFFFF',
      card2: '#EEF6FC',
      solid: '#FFFFFF',
      fill: 'rgba(15,34,51,0.05)',
      line: 'rgba(15,34,51,0.07)',
      line2: 'rgba(15,34,51,0.13)',
      grid: 'rgba(15,34,51,0.06)',
      text: '#0F1B26',
      muted: '#4A5C6B',
      dim: '#556878',
      ink: '#0F2233',
      onInk: '#FFFFFF',
      onInkDim: 'rgba(255,255,255,0.55)',
      rose: '#2470B0',
      roseSoft: '#DCEBF8',
      roseInk: '#1A5588',
      orchid: '#4A7FD6',
    },
  },
  {
    id: 'gold',
    name: 'Gold',
    plus: true,
    mode: 'dark',
    aura: ['#F6E4C2', '#DDBB7C', '#B98F4C'],
    swatch: { bg: ['#1C1610', '#3A2C1C'], card: 'rgba(232,207,160,0.12)', dot: ['#F6E4C2', '#DDBB7C', '#C9A86A'] },
    over: {
      bg: '#15110C',
      bg2: '#1C1610',
      card: '#241C14',
      card2: '#2E241A',
      solid: '#2E241A',
      fill: 'rgba(246,235,214,0.07)',
      line: 'rgba(246,235,214,0.08)',
      line2: 'rgba(246,235,214,0.15)',
      grid: 'rgba(246,235,214,0.06)',
      text: '#F7ECD8',
      muted: 'rgba(247,236,216,0.68)',
      dim: '#BDAB8E',
      ink: '#F0DDB5',
      onInk: '#1C1610',
      onInkDim: 'rgba(28,22,16,0.5)',
      rose: '#E5C98F',
      roseSoft: 'rgba(229,201,143,0.16)',
      roseInk: '#F1DDB0',
      orchid: '#D9B97A',
    },
  },
];

export const themeById = (id: string | null | undefined) => THEMES.find((t) => t.id === id) ?? THEMES[0];
export { AURA_BASE };
