import test from 'node:test';
import assert from 'node:assert/strict';
import { findLanguageByCode, SUPPORTED_LANGUAGES } from '../languages';
import { isTranslatableText, lookupStaticTranslation } from '../staticTranslations';

test('findLanguageByCode returns native script entry for Hindi and falls back to English', () => {
  const hi = findLanguageByCode('hi');
  assert.equal(hi.code, 'hi');
  assert.equal(hi.nativeName, 'हिन्दी');

  const fallback = findLanguageByCode('nonexistent');
  assert.equal(fallback.code, 'en');
  assert.ok(SUPPORTED_LANGUAGES.length >= 12);
});

test('lookupStaticTranslation resolves instant phrasebook entries across languages', () => {
  assert.equal(
    lookupStaticTranslation('hi', 'Start a soil assessment'),
    'मिट्टी जांच शुरू करें',
  );
  assert.equal(
    lookupStaticTranslation('kn', 'Dashboard'),
    'ಡ್ಯಾಶ್‌ಬೋರ್ಡ್',
  );
  assert.equal(lookupStaticTranslation('hi', 'Unseen dynamic crop explanation'), undefined);
});

test('isTranslatableText filters out brand name, empty strings, and pure numbers/coordinates', () => {
  assert.equal(isTranslatableText('Soilwise'), false);
  assert.equal(isTranslatableText('26.9124, 70.9083'), false);
  assert.equal(isTranslatableText('94/100'), false);
  assert.equal(isTranslatableText('   '), false);
  assert.equal(isTranslatableText('Pin your land'), true);
});
