import test from 'node:test';
import assert from 'node:assert/strict';
import { generateRecommendation } from '../recommendationEngine';
import type { FarmProfile, SoilAssessmentInput } from '../types';

const baseFarm: FarmProfile = {
  id: 'farm-test-1',
  userId: 'user-1',
  name: 'Test Terrace',
  countryRegion: 'Karnataka, India',
  administrativeArea: 'Dharwad',
  locationText: 'Upland ridge',
  latitude: null,
  longitude: null,
  areaValue: 4,
  areaUnit: 'acres',
  soilTexture: 'loamy',
  waterAvailability: 'rainfed_moderate',
  typicalSeason: 'kharif_monsoon',
  previousCrop: 'Maize',
  notes: '',
  createdAt: '2026-10-01T00:00:00.000Z',
  updatedAt: '2026-10-01T00:00:00.000Z',
};

test('returns insufficient_data when fewer than two signals are provided', () => {
  const sparseFarm: FarmProfile = {
    ...baseFarm,
    soilTexture: 'unknown',
    waterAvailability: 'unknown',
    typicalSeason: 'unknown',
    previousCrop: '',
  };
  const sparseAssessment: SoilAssessmentInput = {
    farmId: sparseFarm.id,
    testDate: '2026-11-01',
    nitrogenValue: null,
    nitrogenUnit: 'kg/ha',
    nitrogenSource: 'unknown',
    phosphorusValue: null,
    phosphorusUnit: 'kg/ha',
    phosphorusSource: 'unknown',
    potassiumValue: null,
    potassiumUnit: 'kg/ha',
    potassiumSource: 'unknown',
    soilPh: null,
    phSource: 'unknown',
    soilTexture: 'unknown',
    waterAvailability: 'unknown',
    season: 'unknown',
    previousCrop: '',
    notes: '',
  };

  const result = generateRecommendation(sparseFarm, sparseAssessment);
  assert.equal(result.status, 'insufficient_data');
  assert.equal(result.confidenceLevel, 'insufficient');
  assert.equal(result.rankedCrops.length, 0);
});

test('returns insufficient_data when region is not supported by catalog', () => {
  const polarFarm: FarmProfile = {
    ...baseFarm,
    countryRegion: 'Antarctica Research Station',
  };
  const assessment: SoilAssessmentInput = {
    farmId: polarFarm.id,
    testDate: '2026-11-01',
    nitrogenValue: 220,
    nitrogenUnit: 'kg/ha',
    nitrogenSource: 'lab_report',
    phosphorusValue: 25,
    phosphorusUnit: 'kg/ha',
    phosphorusSource: 'lab_report',
    potassiumValue: 200,
    potassiumUnit: 'kg/ha',
    potassiumSource: 'lab_report',
    soilPh: 6.5,
    phSource: 'lab_report',
    soilTexture: 'loamy',
    waterAvailability: 'irrigated',
    season: 'summer',
    previousCrop: '',
    notes: '',
  };

  const result = generateRecommendation(polarFarm, assessment);
  assert.equal(result.status, 'insufficient_data');
  assert.match(result.summary, /does not yet include/i);
});

test('ranks drought-tolerant crops above water-intensive rice on dry sandy soil', () => {
  const drySandyFarm: FarmProfile = {
    ...baseFarm,
    soilTexture: 'sandy',
    waterAvailability: 'rainfed_low',
    typicalSeason: 'kharif_monsoon',
    previousCrop: '',
  };
  const assessment: SoilAssessmentInput = {
    farmId: drySandyFarm.id,
    testDate: '2026-11-01',
    nitrogenValue: 120,
    nitrogenUnit: 'kg/ha',
    nitrogenSource: 'test_kit',
    phosphorusValue: 18,
    phosphorusUnit: 'kg/ha',
    phosphorusSource: 'test_kit',
    potassiumValue: 140,
    potassiumUnit: 'kg/ha',
    potassiumSource: 'test_kit',
    soilPh: 5.8,
    phSource: 'test_kit',
    soilTexture: 'sandy',
    waterAvailability: 'rainfed_low',
    season: 'kharif_monsoon',
    previousCrop: '',
    notes: '',
  };

  const result = generateRecommendation(drySandyFarm, assessment);
  assert.equal(result.status, 'ranked');
  assert.ok(result.rankedCrops.length >= 3);
  const topNames = result.rankedCrops.slice(0, 3).map((c) => c.cropSlug);
  assert.ok(
    topNames.includes('cowpea') || topNames.includes('finger_millet') || topNames.includes('sorghum'),
    `Expected dryland crops in top 3, got ${topNames.join(', ')}`,
  );
  const rice = result.rankedCrops.find((c) => c.cropSlug === 'upland_rice');
  if (rice) {
    assert.ok(rice.suitabilityScore < result.rankedCrops[0].suitabilityScore);
  }
});

test('never treats missing N/P/K values as zero and refuses to invent fertilizer dosage rates', () => {
  const assessment: SoilAssessmentInput = {
    farmId: baseFarm.id,
    testDate: '2026-11-01',
    nitrogenValue: null,
    nitrogenUnit: 'kg/ha',
    nitrogenSource: 'unknown',
    phosphorusValue: null,
    phosphorusUnit: 'kg/ha',
    phosphorusSource: 'unknown',
    potassiumValue: null,
    potassiumUnit: 'kg/ha',
    potassiumSource: 'unknown',
    soilPh: 6.5,
    phSource: 'lab_report',
    soilTexture: 'loamy',
    waterAvailability: 'rainfed_moderate',
    season: 'kharif_monsoon',
    previousCrop: 'Maize',
    notes: '',
  };

  const result = generateRecommendation(baseFarm, assessment);
  assert.equal(result.status, 'ranked');
  assert.equal(result.dataQualitySummary.unknownCount, 3);
  assert.equal(result.dataQualitySummary.measuredCount, 1);
  assert.ok(result.missingDataNotes.some((n) => n.includes('not treated as zero')));
  assert.equal(result.fertilizerGuidance.cannotPrescribeRates, true);
  assert.ok(result.fertilizerGuidance.whatIsStillUnknown.length >= 3);
});

test('flags rotation caution when candidate crop matches previous crop', () => {
  const assessment: SoilAssessmentInput = {
    farmId: baseFarm.id,
    testDate: '2026-11-01',
    nitrogenValue: 380,
    nitrogenUnit: 'kg/ha',
    nitrogenSource: 'lab_report',
    phosphorusValue: 38,
    phosphorusUnit: 'kg/ha',
    phosphorusSource: 'lab_report',
    potassiumValue: 290,
    potassiumUnit: 'kg/ha',
    potassiumSource: 'lab_report',
    soilPh: 6.4,
    phSource: 'lab_report',
    soilTexture: 'loamy',
    waterAvailability: 'irrigated',
    season: 'kharif_monsoon',
    previousCrop: 'Maize',
    notes: '',
  };

  const result = generateRecommendation(baseFarm, assessment);
  const maize = result.rankedCrops.find((c) => c.cropSlug === 'maize');
  assert.ok(maize, 'Expected maize in ranked crops');
  assert.ok(
    maize.constrainingFactors.some((f) => f.toLowerCase().includes('continuous cropping')),
    'Expected continuous cropping warning for maize after maize',
  );
});

test('location-only Thar Desert assessment (zero lab N/P/K/pH) returns 5-10 viable desert crops', () => {
  const desertFarm: FarmProfile = {
    ...baseFarm,
    id: 'farm-desert',
    name: 'Thar Sandy Plot',
    countryRegion: 'Rajasthan, India',
    administrativeArea: 'Jaisalmer',
    latitude: 26.9124,
    longitude: 70.9083,
    elevationMeters: 225,
    soilTexture: 'sandy',
    waterAvailability: 'rainfed_low',
    typicalSeason: 'unknown',
    previousCrop: '',
    geoContext: {
      latitude: 26.9124,
      longitude: 70.9083,
      formattedAddress: 'Jaisalmer, Rajasthan, India',
      country: 'India',
      administrativeArea: 'Rajasthan',
      elevationMeters: 225,
      annualRainfallMm: 175,
      meanAnnualTempC: 27.1,
      warmestMonthTempC: 35.2,
      coldestMonthTempC: 15.8,
      driestMonthRainfallMm: 0,
      wettestMonthRainfallMm: 62,
      biome: 'arid_desert',
      biomeLabel: 'Arid / Desert Zone',
      biomeSummary: 'Very low annual rainfall (~175 mm/yr).',
      climateZoneNotes: 'Salinity check advised.',
      inferredWaterRegime: 'rainfed_low',
      climateDataSource: 'Open-Meteo + Google Maps Elevation',
      resolvedAt: '2026-11-01T00:00:00.000Z',
    },
  };

  const zeroLabAssessment: SoilAssessmentInput = {
    farmId: desertFarm.id,
    assessmentMode: 'location_quick',
    testDate: '2026-11-01',
    nitrogenValue: null,
    nitrogenUnit: 'kg/ha',
    nitrogenSource: 'unknown',
    phosphorusValue: null,
    phosphorusUnit: 'kg/ha',
    phosphorusSource: 'unknown',
    potassiumValue: null,
    potassiumUnit: 'kg/ha',
    potassiumSource: 'unknown',
    soilPh: null,
    phSource: 'unknown',
    soilTexture: 'sandy',
    waterAvailability: 'rainfed_low',
    season: 'unknown',
    previousCrop: '',
    notes: '',
    geoContext: desertFarm.geoContext,
  };

  const result = generateRecommendation(desertFarm, zeroLabAssessment);
  assert.equal(result.status, 'ranked');
  assert.equal(result.assessmentMode, 'location_quick');
  assert.ok(result.rankedCrops.length >= 5 && result.rankedCrops.length <= 10);
  const topFiveSlugs = result.rankedCrops.slice(0, 5).map((c) => c.cropSlug);
  assert.ok(
    topFiveSlugs.some((slug) =>
      ['pearl_millet', 'guar_cluster_bean', 'sesame', 'date_palm', 'cumin', 'cowpea'].includes(
        slug,
      ),
    ),
    `Expected desert-adapted crops in top 5, got ${topFiveSlugs.join(', ')}`,
  );
  assert.ok(!topFiveSlugs.includes('upland_rice'), 'Rice should not rank in rainfed desert top 5');
  assert.ok(result.rankedCrops[0].profitProfile?.marketOrientation);
});

test('location-only Amazon Rainforest (zero soil inputs) returns 5-10 humid-tropical crops', () => {
  const rainforestFarm: FarmProfile = {
    ...baseFarm,
    id: 'farm-amazon',
    name: 'Amazon Clearing',
    countryRegion: 'Amazonas, Brazil',
    administrativeArea: 'Amazonas',
    latitude: -3.4653,
    longitude: -62.2159,
    elevationMeters: 42,
    soilTexture: 'unknown',
    waterAvailability: 'unknown',
    typicalSeason: 'unknown',
    previousCrop: '',
    geoContext: {
      latitude: -3.4653,
      longitude: -62.2159,
      formattedAddress: 'Coari, Amazonas, Brazil',
      country: 'Brazil',
      administrativeArea: 'Amazonas',
      elevationMeters: 42,
      annualRainfallMm: 2350,
      meanAnnualTempC: 26.8,
      warmestMonthTempC: 27.9,
      coldestMonthTempC: 25.9,
      driestMonthRainfallMm: 88,
      wettestMonthRainfallMm: 315,
      biome: 'tropical_rainforest',
      biomeLabel: 'Tropical Rainforest / Humid Tropics',
      biomeSummary: 'Warm, moisture-abundant tropical zone (~2350 mm/yr).',
      climateZoneNotes: 'Raised beds recommended.',
      inferredWaterRegime: 'rainfed_high',
      climateDataSource: 'Open-Meteo + Google Maps Elevation',
      resolvedAt: '2026-11-01T00:00:00.000Z',
    },
  };

  const minimalAssessment: SoilAssessmentInput = {
    farmId: rainforestFarm.id,
    assessmentMode: 'location_quick',
    testDate: '2026-11-01',
    nitrogenValue: null,
    nitrogenUnit: 'kg/ha',
    nitrogenSource: 'unknown',
    phosphorusValue: null,
    phosphorusUnit: 'kg/ha',
    phosphorusSource: 'unknown',
    potassiumValue: null,
    potassiumUnit: 'kg/ha',
    potassiumSource: 'unknown',
    soilPh: null,
    phSource: 'unknown',
    soilTexture: 'unknown',
    waterAvailability: 'unknown',
    season: 'unknown',
    previousCrop: '',
    notes: '',
    geoContext: rainforestFarm.geoContext,
  };

  const result = generateRecommendation(rainforestFarm, minimalAssessment);
  assert.equal(result.status, 'ranked');
  assert.ok(result.rankedCrops.length >= 5 && result.rankedCrops.length <= 10);
  const topFiveSlugs = result.rankedCrops.slice(0, 5).map((c) => c.cropSlug);
  assert.ok(
    topFiveSlugs.some((slug) =>
      ['cassava', 'plantain_banana', 'ginger', 'turmeric', 'taro', 'upland_rice'].includes(slug),
    ),
    `Expected humid-tropical crops in top 5, got ${topFiveSlugs.join(', ')}`,
  );
  assert.ok(!topFiveSlugs.includes('date_palm'), 'Date palm should not rank in rainforest top 5');
});

test('location-only Highland Montane favors cool highland crops and polar tundra returns insufficient_data', () => {
  const highlandFarm: FarmProfile = {
    ...baseFarm,
    id: 'farm-highland',
    name: 'Shewa Highland',
    countryRegion: 'Ethiopia',
    administrativeArea: 'Oromia',
    latitude: 9.03,
    longitude: 38.74,
    elevationMeters: 2355,
    soilTexture: 'loamy',
    waterAvailability: 'rainfed_moderate',
    typicalSeason: 'unknown',
    previousCrop: '',
    geoContext: {
      latitude: 9.03,
      longitude: 38.74,
      formattedAddress: 'Addis Ababa Highlands, Ethiopia',
      country: 'Ethiopia',
      administrativeArea: 'Oromia',
      elevationMeters: 2355,
      annualRainfallMm: 1050,
      meanAnnualTempC: 16.0,
      warmestMonthTempC: 18.4,
      coldestMonthTempC: 14.1,
      driestMonthRainfallMm: 14,
      wettestMonthRainfallMm: 260,
      biome: 'highland_montane',
      biomeLabel: 'Highland / Montane Zone',
      biomeSummary: 'Cooler elevated terrain.',
      climateZoneNotes: 'Cool nights.',
      inferredWaterRegime: 'rainfed_moderate',
      climateDataSource: 'Open-Meteo + Google Maps Elevation',
      resolvedAt: '2026-11-01T00:00:00.000Z',
    },
  };

  const highlandAssessment: SoilAssessmentInput = {
    farmId: highlandFarm.id,
    assessmentMode: 'location_quick',
    testDate: '2026-11-01',
    nitrogenValue: null,
    nitrogenUnit: 'kg/ha',
    nitrogenSource: 'unknown',
    phosphorusValue: null,
    phosphorusUnit: 'kg/ha',
    potassiumValue: null,
    potassiumUnit: 'kg/ha',
    potassiumSource: 'unknown',
    phosphorusSource: 'unknown',
    soilPh: null,
    phSource: 'unknown',
    soilTexture: 'loamy',
    waterAvailability: 'rainfed_moderate',
    season: 'unknown',
    previousCrop: '',
    notes: '',
    geoContext: highlandFarm.geoContext,
  };

  const highlandResult = generateRecommendation(highlandFarm, highlandAssessment);
  assert.equal(highlandResult.status, 'ranked');
  const topHighland = highlandResult.rankedCrops.slice(0, 5).map((c) => c.cropSlug);
  assert.ok(
    topHighland.some((slug) => ['potato', 'wheat', 'barley', 'chickpea', 'onion'].includes(slug)),
    `Expected cool highland crops in top 5, got ${topHighland.join(', ')}`,
  );

  const tundraResult = generateRecommendation(highlandFarm, {
    ...highlandAssessment,
    geoContext: {
      ...highlandFarm.geoContext!,
      biome: 'polar_tundra',
      biomeLabel: 'Polar / Alpine Tundra',
      warmestMonthTempC: 5.2,
    },
  });
  assert.equal(tundraResult.status, 'insufficient_data');
});
