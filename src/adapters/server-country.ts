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
const codes = new Set('AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW'.split(' '));
export function countryFlag(country: string | undefined) {
  return country && codes.has(country) ? Array.from(country, c => String.fromCodePoint(c.charCodeAt(0) - 65 + 0x1f1e6)).join('') : undefined;
}
// Names are provider labels, not a claim about physical server location.
export function countryFromName(name: string): { country?: string; flag?: string } {
  const emoji = name.match(/[\u{1F1E6}-\u{1F1FF}]{2}/u)?.[0];
  if (emoji) {
    const country = Array.from(emoji, c => String.fromCharCode(c.codePointAt(0)! - 0x1f1e6 + 65)).join('');
    if (codes.has(country)) return { flag: emoji, country };
  }
  const code = name.match(/(?:^|[\s[(_|—-])([A-Z]{2})(?=$|[\s\])_|—\d-])/)?.[1];
  if (code && codes.has(code)) return { country: code, flag: countryFlag(code) };
  const tokens = name.toLowerCase().split(/[^\p{L}]+/u).filter(Boolean);
  const country = tokens.map(token => Object.hasOwn(aliases, token) ? aliases[token] : undefined).find(Boolean);
  return country ? { country, flag: countryFlag(country) } : {};
}
