const aliases: Record<string, string> = {
  germany: 'DE', deutschland: 'DE', германия: 'DE', frankfurt: 'DE', berlin: 'DE',
  netherlands: 'NL', нидерланды: 'NL', amsterdam: 'NL', holland: 'NL',
  france: 'FR', франция: 'FR', paris: 'FR', japan: 'JP', япония: 'JP', tokyo: 'JP',
  finland: 'FI', финляндия: 'FI', helsinki: 'FI', sweden: 'SE', швеция: 'SE',
  singapore: 'SG', сингапур: 'SG', poland: 'PL', польша: 'PL', warsaw: 'PL',
  usa: 'US', сша: 'US', uk: 'GB', britain: 'GB', великобритания: 'GB', london: 'GB',
  turkey: 'TR', turkiye: 'TR', турция: 'TR', istanbul: 'TR', russia: 'RU', россия: 'RU',
  canada: 'CA', канада: 'CA', switzerland: 'CH', швейцария: 'CH', italy: 'IT', италия: 'IT',
};
// Names are provider labels, not a claim about physical server location.
export function countryFromName(name: string): { country?: string; flag?: string } {
  const emoji = name.match(/[\u{1F1E6}-\u{1F1FF}]{2}/u)?.[0];
  if (emoji) return { flag: emoji, country: Array.from(emoji, c => String.fromCharCode(c.codePointAt(0)! - 0x1f1e6 + 65)).join('') };
  const tokens = name.toLowerCase().split(/[^\p{L}]+/u).filter(Boolean);
  const country = tokens.map(token => aliases[token]).find(Boolean);
  return country ? { country, flag: Array.from(country, c => String.fromCodePoint(c.charCodeAt(0) - 65 + 0x1f1e6)).join('') } : {};
}
