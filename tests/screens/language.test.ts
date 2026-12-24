import test from 'node:test';
import assert from 'node:assert/strict';
import { languageOf } from '../../src/screens/language.ts';

for (const [browser, language] of [['tr', 'tr'], ['tr-TR', 'tr'], ['tr-DE', 'tr'], ['trv', 'en'], ['en-GB', 'en'], ['de', 'en'], ['', 'en']]) {
  test(`a browser in "${browser}" gets ${language}`, () => assert.equal(languageOf(browser), language));
}
