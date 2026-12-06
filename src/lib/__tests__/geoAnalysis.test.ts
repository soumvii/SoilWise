import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyBiomeAndClimate, parseGoogleMapsInput } from '../geoAnalysis';

test('parses raw decimal coordinates cleanly', () => {
  const res = parseGoogleMapsInput('26.9124, 70.9083');
  assert.equal(res.kind, 'coordinates');
  assert.equal(res.latitude, 26.9124);
  assert.equal(res.longitude, 70.9083);
});

test('extracts exact !3d!4d pin coordinates over @viewport coordinates from Google Maps URLs', () => {
  const url =
    'https://www.google.com/maps/place/Jaisalmer,+Rajasthan/@26.9157,70.9083,13z/data=!4m6!3m5!1s0x3947bc2!8m2!3d26.912412!4d70.912145';
  const res = parseGoogleMapsInput(url);
  assert.equal(res.kind, 'coordinates');
  assert.equal(res.latitude, 26.912412);
  assert.equal(res.longitude, 70.912145);
});

test('extracts ?q=lat,lng and @lat,lng from Google Maps links', () => {
  const qUrl = parseGoogleMapsInput('https://maps.google.com/?q=-3.4653,-62.2159');
  assert.equal(qUrl.kind, 'coordinates');
  assert.equal(qUrl.latitude, -3.4653);
  assert.equal(qUrl.longitude, -62.2159);

  const atUrl = parseGoogleMapsInput('https://www.google.com/maps/@15.4589,75.0078,15z');
  assert.equal(atUrl.kind, 'coordinates');
  assert.equal(atUrl.latitude, 15.4589);
  assert.equal(atUrl.longitude, 75.0078);
});

test('identifies shortened Google Maps URLs for server expansion while rejecting non-Google URLs', () => {
  const shortRes = parseGoogleMapsInput('https://maps.app.goo.gl/abc123XYZ');
  assert.equal(shortRes.kind, 'short_url');

  const blocked = parseGoogleMapsInput('https://evil.example.com/@15.4,75.0');
  assert.equal(blocked.kind, 'invalid');
});

test('classifies Thar Desert, Amazon Rainforest, and Highland Montane biomes accurately', () => {
  const desert = classifyBiomeAndClimate({
    latitude: 26.91,
    longitude: 70.91,
    elevationMeters: 225,
    annualRainfallMm: 165,
    meanAnnualTempC: 26.8,
    warmestMonthTempC: 34.5,
    coldestMonthTempC: 15.8,
    driestMonthRainfallMm: 0,
    wettestMonthRainfallMm: 62,
  });
  assert.equal(desert.biome, 'arid_desert');
  assert.equal(desert.inferredWaterRegime, 'rainfed_low');

  const rainforest = classifyBiomeAndClimate({
    latitude: -3.46,
    longitude: -62.21,
    elevationMeters: 42,
    annualRainfallMm: 2350,
    meanAnnualTempC: 26.9,
    warmestMonthTempC: 27.9,
    coldestMonthTempC: 26.1,
    driestMonthRainfallMm: 92,
    wettestMonthRainfallMm: 310,
  });
  assert.equal(rainforest.biome, 'tropical_rainforest');
  assert.equal(rainforest.inferredWaterRegime, 'rainfed_high');

  const highland = classifyBiomeAndClimate({
    latitude: 9.03,
    longitude: 38.74,
    elevationMeters: 2355,
    annualRainfallMm: 1120,
    meanAnnualTempC: 16.2,
    warmestMonthTempC: 18.4,
    coldestMonthTempC: 14.1,
    driestMonthRainfallMm: 12,
    wettestMonthRainfallMm: 260,
  });
  assert.equal(highland.biome, 'highland_montane');
});
