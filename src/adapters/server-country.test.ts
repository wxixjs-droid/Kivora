import { deepEqual, equal } from 'node:assert/strict';
import { test } from 'node:test';
import { countryFlag, countryFromName } from './server-country.ts';

test('country labels use flags, explicit codes and whole country names without matching fragments', () => {
  deepEqual(countryFromName('🇯🇵 Tokyo 01'), { country: 'JP', flag: '🇯🇵' });
  deepEqual(countryFromName('[DE] Frankfurt'), { country: 'DE', flag: '🇩🇪' });
  deepEqual(countryFromName('NL-02'), { country: 'NL', flag: '🇳🇱' });
  deepEqual(countryFromName('Германия 02'), { country: 'DE', flag: '🇩🇪' });
  deepEqual(countryFromName('constructor'), {});
  deepEqual(countryFromName('unknown-parisian'), {});
  equal(countryFlag('ZZ'), undefined);
});
