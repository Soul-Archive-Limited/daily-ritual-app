/**
 * Display-name filter for the friends list (App Store guideline 1.2: user-generated names are filtered,
 * and friends can block and report). Deliberately short: it stops the obvious, reports catch the rest.
 *
 * Words in ANYWHERE are refused even inside other text ("xfuckx", "f.u.c.k").
 * Words in WHOLE are refused only as a separate word, because they hide inside ordinary names
 * ("ass" in Cassandra, "cunt" in Scunthorpe, "shit" in Yoshito).
 */
const ANYWHERE = ['fuck', 'bitch', 'whore', 'nigger', 'nigga', 'faggot', 'retard', 'wank', 'motherf'];
const WHOLE = ['ass', 'asshole', 'shit', 'shitty', 'bullshit', 'cunt', 'cock', 'dick', 'fag', 'slut', 'rape', 'rapist', 'kike', 'spic', 'chink', 'paki', 'nazi', 'hitler', 'porn'];

/** Digits and symbols people swap in for letters. */
const LEET: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '$': 's', '!': 'i' };

const LINK = /https?:|:\/\/|www\.|\.(com|net|org|io|app|co|me|ly|gg|xyz|link|ru|tv|info|biz|dev|site|online|shop|store|uk|in|to)\b|\bdot\s*com\b/i;
/** Control characters and bidi overrides (which can make a name display as something else). */
const HIDDEN = /[\p{Cc}\u202A-\u202E\u2066-\u2069]/u;

/** Lowercase, accents and invisible characters removed, look-alike digits mapped to letters. */
export function normalise(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/[\p{M}\p{Cf}]/gu, '')
    .toLowerCase()
    .replace(/[013457$!]/g, (ch) => LEET[ch] ?? ch);
}

const squeeze = (s: string) => s.replace(/(.)\1+/g, '$1');

/** True when a display name may be shown to other people. */
export function nameAllowed(name: string): boolean {
  if (HIDDEN.test(name) || name.includes('@') || LINK.test(name.normalize('NFKC'))) return false;
  const words = normalise(name).split(/[^a-z]+/).filter(Boolean);
  const compact = words.join('');
  // "fuuuck" and "fuck" both squeeze to "fuck".
  const squeezed = squeeze(compact);
  if (ANYWHERE.some((w) => compact.includes(w) || squeezed.includes(squeeze(w)))) return false;
  return !words.some((w) => WHOLE.includes(w) || WHOLE.includes(squeeze(w)));
}
