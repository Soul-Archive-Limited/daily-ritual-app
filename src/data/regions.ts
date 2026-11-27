// Example products by where people shop, at three budgets, so a routine Lune builds uses things that
// are actually on the shelves there. The basics (cleanser, moisturiser, sunscreen) come as a set that
// works together: gentle, non-stripping cleanser, a moisturiser for the skin type, and a sunscreen
// that sits well on it. Actives come only from the goal steps, one family per night.
// Well-known examples, not endorsements: prices and stock change, so people should check locally.
import { tr } from '@/i18n';
import type { Budget, SkinType } from '@/db/types';

export type Region = 'global' | 'in' | 'us' | 'eu' | 'kr' | 'jp' | 'asia' | 'au' | 'latam';

export const REGION_LABEL: Record<Region, string> = {
  global: tr('Anywhere'),
  in: tr('India'),
  us: tr('US and Canada'),
  eu: tr('Europe, UK and Middle East'),
  kr: tr('Korea'),
  jp: tr('Japan'),
  asia: tr('South-East Asia'),
  au: tr('Australia and New Zealand'),
  latam: tr('Latin America'),
};

export const REGION_ORDER: Region[] = ['in', 'us', 'eu', 'kr', 'jp', 'asia', 'au', 'latam', 'global'];

const EU = 'AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE GB CH NO IS UA MD RS BA ME MK AL TR GE AM AE SA QA KW BH OM IL JO LB EG MA TN'.split(' ');
const ASIA = 'SG MY TH ID PH VN TW HK MO KH LA MM BN'.split(' ');
const LATAM = 'MX BR AR CL CO PE UY PY BO EC VE CR PA GT HN SV NI DO PR CU'.split(' ');

/** The shopping region for a two-letter country code (from the phone's region setting). */
export function regionOf(code?: string | null): Region {
  const c = (code ?? '').toUpperCase();
  if (c === 'IN') return 'in';
  if (c === 'US' || c === 'CA') return 'us';
  if (c === 'KR') return 'kr';
  if (c === 'JP') return 'jp';
  if (c === 'AU' || c === 'NZ') return 'au';
  if (EU.includes(c)) return 'eu';
  if (ASIA.includes(c)) return 'asia';
  if (LATAM.includes(c)) return 'latam';
  return 'global';
}

type Core = { cleanser: string; moisturiser: string; spf: string };
/** [budget 1, 2, 3] for dry or sensitive skin, and for oily or combination skin. */
type CoreSet = { rich: [Core, Core, Core]; light: [Core, Core, Core] };

const c = (cleanser: string, moisturiser: string, spf: string): Core => ({ cleanser, moisturiser, spf });

const CORE: Record<Region, CoreSet> = {
  global: {
    rich: [
      c('CeraVe Hydrating Cleanser', 'CeraVe Moisturising Cream', 'La Roche-Posay Anthelios UVMune 400 Fluid SPF 50+'),
      c('La Roche-Posay Toleriane Hydrating Gentle Cleanser', 'La Roche-Posay Toleriane Double Repair Moisturiser', 'La Roche-Posay Anthelios UVMune 400 Fluid SPF 50+'),
      c("Kiehl's Ultra Facial Cleanser", "Kiehl's Ultra Facial Cream", 'Shiseido Ultimate Sun Protector Lotion SPF 50+'),
    ],
    light: [
      c('CeraVe Foaming Cleanser', 'Neutrogena Hydro Boost Water Gel', 'Bioré UV Aqua Rich Watery Essence SPF 50+'),
      c('La Roche-Posay Effaclar Purifying Foaming Gel', 'La Roche-Posay Effaclar Mat', 'La Roche-Posay Anthelios Oil Correct SPF 50+'),
      c("Paula's Choice CLEAR Pore Normalizing Cleanser", 'Clinique Dramatically Different Moisturizing Gel', 'Supergoop! Unseen Sunscreen SPF 40'),
    ],
  },
  in: {
    rich: [
      c('Cetaphil Gentle Skin Cleanser', "Re'equil Ceramide & Hyaluronic Acid Moisturiser", 'Minimalist SPF 50 Sunscreen'),
      c('CeraVe Hydrating Cleanser', 'CeraVe Moisturising Cream', 'La Shield Lite SPF 50 Gel'),
      c('La Roche-Posay Toleriane Hydrating Gentle Cleanser', 'Bioderma Atoderm Crème Ultra', 'La Roche-Posay Anthelios UVMune 400 Fluid SPF 50+'),
    ],
    light: [
      c('Simple Refreshing Facial Wash', 'Minimalist Vitamin B5 10% Moisturiser', "Re'equil Ultra Matte Dry Touch Sunscreen Gel SPF 50"),
      c('CeraVe Foaming Cleanser', 'Neutrogena Hydro Boost Water Gel', 'Fixderma Shadow SPF 50+ Gel'),
      c('La Roche-Posay Effaclar Purifying Foaming Gel', 'La Roche-Posay Effaclar Mat', 'Bioderma Photoderm Aquafluide SPF 50+'),
    ],
  },
  us: {
    rich: [
      c('CeraVe Hydrating Facial Cleanser', 'CeraVe Moisturizing Cream', 'La Roche-Posay Anthelios Melt-in Milk SPF 60'),
      c('La Roche-Posay Toleriane Hydrating Gentle Cleanser', 'La Roche-Posay Toleriane Double Repair Face Moisturizer', 'EltaMD UV Daily Broad-Spectrum SPF 40'),
      c('Tatcha The Rice Wash', "Kiehl's Ultra Facial Cream", 'Supergoop! Unseen Sunscreen SPF 40'),
    ],
    light: [
      c('CeraVe Foaming Facial Cleanser', 'Neutrogena Hydro Boost Water Gel', 'Neutrogena Clear Face Sunscreen SPF 50'),
      c('La Roche-Posay Effaclar Purifying Foaming Gel', 'Clinique Dramatically Different Moisturizing Gel', 'EltaMD UV Clear Broad-Spectrum SPF 46'),
      c('Drunk Elephant Beste No. 9 Jelly Cleanser', 'Tatcha The Water Cream', 'Supergoop! Unseen Sunscreen SPF 40'),
    ],
  },
  eu: {
    rich: [
      c('CeraVe Hydrating Cleanser', 'CeraVe Moisturising Cream', 'Garnier Ambre Solaire Sensitive Advanced SPF 50+'),
      c('La Roche-Posay Toleriane Caring Wash', 'Bioderma Atoderm Crème Ultra', 'La Roche-Posay Anthelios UVMune 400 Fluid SPF 50+'),
      c('Avène Tolérance Control Cleansing Lotion', 'Embryolisse Lait-Crème Concentré', 'ISDIN Fotoprotector Fusion Water Magic SPF 50'),
    ],
    light: [
      c('CeraVe Foaming Cleanser', 'Neutrogena Hydro Boost Water Gel', 'Garnier Ambre Solaire Super UV Invisible Serum SPF 50+'),
      c('La Roche-Posay Effaclar Purifying Foaming Gel', 'La Roche-Posay Effaclar Mat', 'La Roche-Posay Anthelios Oil Correct SPF 50+'),
      c('Bioderma Sébium Gel Moussant', 'Clinique Moisture Surge 100H', 'ISDIN Fotoprotector Fusion Water Magic SPF 50'),
    ],
  },
  kr: {
    rich: [
      c('COSRX Low pH Good Morning Gel Cleanser', 'Illiyoon Ceramide Ato Concentrate Cream', 'Beauty of Joseon Relief Sun: Rice + Probiotics SPF 50+'),
      c('Round Lab 1025 Dokdo Cleanser', 'Aestura Atobarrier 365 Cream', 'Round Lab Birch Juice Moisturizing Sun Cream SPF 45'),
      c('Sulwhasoo Gentle Cleansing Foam', 'Sulwhasoo Concentrated Ginseng Renewing Cream', 'Sulwhasoo UV Wise Brightening Multi Protector SPF 50+'),
    ],
    light: [
      c('COSRX Low pH Good Morning Gel Cleanser', 'COSRX Oil-Free Ultra-Moisturizing Lotion', 'Isntree Hyaluronic Acid Watery Sun Gel SPF 50+'),
      c('Round Lab 1025 Dokdo Cleanser', 'Round Lab Birch Juice Moisturizing Cream', 'Beauty of Joseon Relief Sun Aqua-fresh SPF 50+'),
      c('Sulwhasoo Gentle Cleansing Foam', 'belif The True Cream Aqua Bomb', 'Sulwhasoo UV Wise Brightening Multi Protector SPF 50+'),
    ],
  },
  jp: {
    rich: [
      c('Hada Labo Gokujyun Foaming Cleanser', 'Hada Labo Gokujyun Cream', 'Skin Aqua UV Super Moisture Essence SPF 50+'),
      c('Curél Foaming Wash', 'Curél Intensive Moisture Cream', 'Anessa Perfect UV Sunscreen Skincare Milk SPF 50+'),
      c('Shiseido Benefiance Extra Creamy Cleansing Foam', 'Shiseido Essential Energy Hydrating Cream', 'Anessa Perfect UV Sunscreen Skincare Milk SPF 50+'),
    ],
    light: [
      c('Senka Perfect Whip', 'Hada Labo Gokujyun Perfect Gel', 'Bioré UV Aqua Rich Watery Essence SPF 50+'),
      c('Curél Foaming Wash', 'Neutrogena Hydro Boost Water Gel', 'Skin Aqua UV Super Moisture Gel SPF 50+'),
      c('Shiseido Waso Quick Gentle Cleanser', 'Clinique Moisture Surge 100H', 'Anessa Perfect UV Sunscreen Skincare Gel SPF 50+'),
    ],
  },
  asia: {
    rich: [
      c('Cetaphil Gentle Skin Cleanser', 'Hada Labo Gokujyun Cream', 'Bioré UV Aqua Rich Watery Essence SPF 50+'),
      c('CeraVe Hydrating Cleanser', 'Illiyoon Ceramide Ato Concentrate Cream', 'Skin Aqua UV Super Moisture Essence SPF 50+'),
      c('La Roche-Posay Toleriane Hydrating Gentle Cleanser', 'La Roche-Posay Toleriane Double Repair Moisturiser', 'Anessa Perfect UV Sunscreen Skincare Milk SPF 50+'),
    ],
    light: [
      c('Senka Perfect Whip', 'Hada Labo Gokujyun Perfect Gel', 'Bioré UV Aqua Rich Watery Essence SPF 50+'),
      c('CeraVe Foaming Cleanser', 'Neutrogena Hydro Boost Water Gel', 'Skin Aqua UV Super Moisture Gel SPF 50+'),
      c('La Roche-Posay Effaclar Purifying Foaming Gel', 'La Roche-Posay Effaclar Mat', 'La Roche-Posay Anthelios Oil Correct SPF 50+'),
    ],
  },
  au: {
    rich: [
      c('QV Gentle Wash', 'QV Face Moisturising Day Cream', 'Cancer Council Face Day Wear Moisturiser SPF 50+'),
      c('CeraVe Hydrating Cleanser', 'La Roche-Posay Toleriane Double Repair Moisturiser', 'La Roche-Posay Anthelios UVMune 400 Fluid SPF 50+'),
      c("Kiehl's Ultra Facial Cleanser", "Kiehl's Ultra Facial Cream", 'Ultra Violette Supreme Screen SPF 50+'),
    ],
    light: [
      c('CeraVe Foaming Cleanser', 'Neutrogena Hydro Boost Water Gel', 'Cancer Council Face Day Wear Invisible SPF 50+'),
      c('La Roche-Posay Effaclar Purifying Foaming Gel', 'La Roche-Posay Effaclar Mat', 'La Roche-Posay Anthelios Oil Correct SPF 50+'),
      c("Paula's Choice CLEAR Pore Normalizing Cleanser", 'Clinique Moisture Surge 100H', 'Ultra Violette Queen Screen SPF 50+'),
    ],
  },
  latam: {
    rich: [
      c('Cetaphil Gentle Skin Cleanser', 'Cetaphil Moisturising Cream', 'Nivea Sun Protect & Moisture SPF 50'),
      c('La Roche-Posay Toleriane Hydrating Gentle Cleanser', 'La Roche-Posay Toleriane Double Repair Moisturiser', 'ISDIN Fotoprotector Fusion Water Magic SPF 50'),
      c('Avène Tolérance Control Cleansing Lotion', 'Eucerin Hyaluron-Filler Day Cream', 'La Roche-Posay Anthelios UVMune 400 Fluid SPF 50+'),
    ],
    light: [
      c('Neutrogena Deep Clean Foaming Cleanser', 'Neutrogena Hydro Boost Water Gel', 'Episol Sec Oil Free SPF 60'),
      c('La Roche-Posay Effaclar Purifying Foaming Gel', 'La Roche-Posay Effaclar Mat', 'ISDIN Fotoprotector Fusion Water Magic SPF 50'),
      c('Bioderma Sébium Gel Moussant', 'Clinique Dramatically Different Moisturizing Gel', 'La Roche-Posay Anthelios Oil Correct SPF 50+'),
    ],
  },
};

/** The basics as a set for this region, budget and skin type. */
export function coreFor(region: Region, budget: Budget, skin?: SkinType | null): Core {
  const set = CORE[region];
  const light = skin === 'oily' || skin === 'combination';
  return (light ? set.light : set.rich)[budget - 1];
}

/** Treatment examples sold in a region, by CARE id, for budget 1, 2, 3 (missing ones use the global list). */
export const REGIONAL: Partial<Record<Region, Record<string, string[]>>> = {
  in: {
    vitC: ['Minimalist 10% Vitamin C Face Serum', 'Deconstruct 10% Vitamin C Serum', 'SkinCeuticals C E Ferulic'],
    spots: ['Minimalist 10% Niacinamide Face Serum', 'The Derma Co 2% Kojic Acid Face Serum', 'La Roche-Posay Mela B3 Serum'],
    hydrate: ['Minimalist 2% Hyaluronic Acid Serum', 'The Derma Co 2% Hyaluronic Acid Serum', 'La Roche-Posay Hyalu B5 Serum'],
    bha: ['Minimalist 2% Salicylic Acid Serum', "Paula's Choice Skin Perfecting 2% BHA Liquid Exfoliant"],
    aha: ['Minimalist 10% Lactic Acid Serum', "Paula's Choice Skin Perfecting 8% AHA Gel Exfoliant"],
    retinol: ['Minimalist 0.3% Retinol Face Serum', 'The Derma Co 0.3% Retinol Serum', 'La Roche-Posay Retinol B3 Serum'],
    eye: ['The Derma Co 5% Caffeine Under Eye Serum', 'The Ordinary Caffeine Solution 5% + EGCG', 'CeraVe Eye Repair Cream'],
    dandruff: ['Head & Shoulders Anti-Dandruff Shampoo', 'Nizoral Anti-Dandruff Shampoo', 'Vichy Dercos Anti-Dandruff Shampoo'],
    shampoo: ['Dove Daily Shine Shampoo', "L'Oréal Paris Extraordinary Clay Shampoo", 'Klorane Shampoo with Oat Milk'],
    conditioner: ['Dove Daily Shine Conditioner', "L'Oréal Paris Total Repair 5 Conditioner", 'Klorane Conditioning Balm with Oat Milk'],
  },
  kr: {
    vitC: ['Klairs Freshly Juiced Vitamin Drop', 'Goodal Green Tangerine Vita C Dark Spot Serum', 'Sulwhasoo Concentrated Ginseng Renewing Serum'],
    spots: ['Anua Niacinamide 10% + TXA 4% Serum', 'Beauty of Joseon Glow Deep Serum: Rice + Arbutin', 'Sulwhasoo Concentrated Ginseng Renewing Serum'],
    hydrate: ['Torriden DIVE-IN Low Molecular Hyaluronic Acid Serum', 'Isntree Hyper Hyaluronic Acid Watery Essence', 'Sulwhasoo First Care Activating Serum'],
    bha: ['COSRX BHA Blackhead Power Liquid', "Paula's Choice Skin Perfecting 2% BHA Liquid Exfoliant"],
    aha: ['COSRX AHA 7 Whitehead Power Liquid', 'Isntree Clear Skin 8% AHA Essence'],
    retinol: ['COSRX The Retinol 0.1 Cream', 'Innisfree Retinol Cica Repair Ampoule'],
    eye: ['Beauty of Joseon Revive Eye Serum: Ginseng + Retinal', 'Isntree Onion Newpair Eye Cream', 'Sulwhasoo Concentrated Ginseng Renewing Eye Cream'],
  },
  jp: {
    vitC: ['Melano CC Vitamin C Brightening Essence', 'Melano CC Premium Brightening Essence', 'Shiseido Vital Perfection White Revitalizing Serum'],
    hydrate: ['Hada Labo Gokujyun Premium Lotion', 'Curél Intensive Moisture Care Moisture Lotion', 'Shiseido Ultimune Power Infusing Serum'],
    spots: ['Melano CC Vitamin C Brightening Essence', 'Transino Whitening Essence EX', 'Shiseido Vital Perfection White Revitalizing Serum'],
  },
  asia: {
    vitC: ['Melano CC Vitamin C Brightening Essence', 'Klairs Freshly Juiced Vitamin Drop', 'SkinCeuticals C E Ferulic'],
    hydrate: ['Hada Labo Gokujyun Premium Lotion', 'Torriden DIVE-IN Low Molecular Hyaluronic Acid Serum', 'La Roche-Posay Hyalu B5 Serum'],
  },
};

/** Every product named in the routine builder, with the region it's suggested for (for the product list). */
export function curatedProducts(extra: Record<string, { examples: string[] }> = {}) {
  const out = new Map<string, Region>();
  for (const region of Object.keys(CORE) as Region[])
    for (const set of [CORE[region].rich, CORE[region].light])
      for (const core of set) for (const name of Object.values(core)) if (!out.has(name)) out.set(name, region);
  for (const region of Object.keys(REGIONAL) as Region[])
    for (const list of Object.values(REGIONAL[region] ?? {})) for (const name of list) if (!out.has(name)) out.set(name, region);
  for (const step of Object.values(extra)) for (const name of step.examples) if (!out.has(name)) out.set(name, 'global');
  return [...out].map(([name, region]) => ({ name, region }));
}
