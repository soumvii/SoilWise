import test from 'node:test';
import assert from 'node:assert/strict';
import {
  convertNutrientToKgHa,
  farmProfileSchema,
  sanitizePlainText,
  soilAssessmentSchema,
} from '../validation';

test('convertNutrientToKgHa converts ppm and lb/acre transparently', () => {
  assert.equal(convertNutrientToKgHa(200, 'kg/ha'), 200);
  assert.equal(convertNutrientToKgHa(100, 'ppm'), 224);
  assert.equal(convertNutrientToKgHa(100, 'lb/acre'), 112.09);
});

test('sanitizePlainText removes control characters and trims', () => {
  assert.equal(sanitizePlainText('  North Ridge\u0007 Plot  '), 'North Ridge Plot');
});

test('farmProfileSchema requires both coordinates or neither', () => {
  const onlyLat = farmProfileSchema.safeParse({
    name: 'West Field',
    countryRegion: 'India',
    latitude: 15.4,
    longitude: null,
  });
  assert.equal(onlyLat.success, false);

  const neither = farmProfileSchema.safeParse({
    name: 'West Field',
    countryRegion: 'India',
    latitude: null,
    longitude: null,
  });
  assert.equal(neither.success, true);
});

test('soilAssessmentSchema rejects out-of-range pH and negative nitrogen', () => {
  const bad = soilAssessmentSchema.safeParse({
    farmId: 'farm-1',
    testDate: '2026-11-01',
    nitrogenValue: -10,
    nitrogenUnit: 'kg/ha',
    nitrogenSource: 'lab_report',
    phosphorusValue: 20,
    phosphorusUnit: 'kg/ha',
    phosphorusSource: 'lab_report',
    potassiumValue: 180,
    potassiumUnit: 'kg/ha',
    potassiumSource: 'lab_report',
    soilPh: 12.5,
    phSource: 'lab_report',
    soilTexture: 'loamy',
    waterAvailability: 'rainfed_moderate',
    season: 'kharif_monsoon',
    previousCrop: '',
    notes: '',
  });
  assert.equal(bad.success, false);
});

test('soilAssessmentSchema accepts null ("I don\'t know") nutrient and pH fields', () => {
  const validPartial = soilAssessmentSchema.safeParse({
    farmId: 'farm-1',
    testDate: '2026-11-01',
    nitrogenValue: null,
    nitrogenUnit: 'kg/ha',
    nitrogenSource: 'unknown',
    phosphorusValue: null,
    phosphorusUnit: 'ppm',
    phosphorusSource: 'unknown',
    potassiumValue: null,
    potassiumUnit: 'lb/acre',
    potassiumSource: 'unknown',
    soilPh: 6.5,
    phSource: 'test_kit',
    soilTexture: 'loamy',
    waterAvailability: 'rainfed_moderate',
    season: 'kharif_monsoon',
    previousCrop: 'Maize',
    notes: '',
  });
  assert.equal(validPartial.success, true);
});
