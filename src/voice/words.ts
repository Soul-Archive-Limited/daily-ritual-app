// Words that steer speech recognition, and fixes for what it still mishears. Pure, so it's testable.

/** Brand names and ingredients, spelled the way they're written, to steer what the recogniser hears. */
export const SPEECH_WORDS = [
  'CeraVe', 'Cetaphil', 'La Roche-Posay', 'Bioderma', 'Atoderm', 'Avène', 'Eucerin', 'Neutrogena', 'Nivea', 'Olay',
  'Vichy', 'Dercos', 'The Ordinary', "Paula's Choice", 'Beauty of Joseon', 'COSRX', 'Anua', 'Round Lab', 'Isntree',
  'Torriden', 'Skin1004', 'Some By Mi', 'Laneige', 'Innisfree', 'Klairs', 'Purito', 'Missha', 'Kiehl’s', 'Clinique',
  'Drunk Elephant', 'SkinCeuticals', 'Supergoop', 'Ultra Violette', 'ISDIN', 'Heliocare', 'Uriage', 'Caudalie',
  'Minimalist', 'Fixderma', 'Skarfix', 'Brinton', 'Lacsoft', "Dr. Reddy's", 'Mamaearth', 'Plum', 'Dot & Key',
  'The Derma Co', 'Foxtale', 'Deconstruct', 'Himalaya', 'Lakmé', 'Vaseline', 'Aquaphor', 'Head & Shoulders',
  'Nizoral', "L'Oréal", 'Elvive', 'Serioxyl', 'Kérastase', 'Olaplex', 'Schwarzkopf', 'Fibre Gum', 'Mise en Scène',
  'Pantene', 'Dove', 'Klorane', 'Moroccanoil', 'Colgate', 'Sensodyne', 'Marvis', 'Oral-B', 'Rexona', 'Old Spice',
  'Gillette', 'Bio-Oil', 'Carmex',
  'sunscreen', 'SPF', 'niacinamide', 'retinol', 'retinal', 'hyaluronic acid', 'salicylic acid', 'glycolic acid',
  'lactic acid', 'AHA', 'BHA', 'vitamin C', 'ceramides', 'azelaic acid', 'tranexamic acid', 'peptides', 'serum',
  'moisturiser', 'cleanser', 'toner', 'exfoliant', 'micellar water', 'eye cream', 'conditioner', 'shampoo',
];

/** Fix a few things recognisers still get wrong in this context. */
export function tidySpeech(text: string) {
  return text
    .replace(/\b(?:sera|cera|sarah|sierra|sara)\s?v(?:e|ay|a)?\b/gi, 'CeraVe')
    .replace(/\bla roche pos(?:ay|e|a)\b/gi, 'La Roche-Posay')
    .replace(/\bpaula'?s? choice\b/gi, "Paula's Choice")
    .replace(/\bco ?s ?rx\b/gi, 'COSRX')
    .replace(/\bs ?p ?f\b/gi, 'SPF');
}
