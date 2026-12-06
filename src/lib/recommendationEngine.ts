import { ILLUSTRATIVE_CROP_CATALOG, resolveCatalogRegionTags } from './cropCatalog';
import { inferRegionTagsFromCoordinates, serializeGeoContextToSummary } from './geoAnalysis';
import type {
  ConfidenceLevel,
  CropCatalogEntry,
  FarmProfile,
  FertilizerGuidance,
  FertilizerGuidanceItem,
  GeoClimateContext,
  MeasurementSource,
  RankedCropItem,
  RecommendationResult,
  SoilAssessmentInput,
  SuitabilityTier,
} from './types';
import { convertNutrientToKgHa } from './validation';

/**
 * Soilwise Transparent Crop & Fertilizer Recommendation Engine
 * -----------------------------------------------------------
 * Scoring & Design Assumptions:
 * 1. Missing values (null or 'unknown') are NEVER converted to 0 or penalized
 *    as poor soil. Instead, weights are re-normalized across the parameters that
 *    WERE provided, and missing parameters lower the overall confidence tier and
 *    are explicitly listed in `missingDataNotes`.
 * 2. Two entry modes:
 *    - Location-First / Quick Mode: When verified geographic/climate context
 *      (`geoContext` from Google Maps Geocoding/Elevation + meteorological archive)
 *      is available, the farmer can receive 5–10 viable, profit-oriented crop
 *      options even with ZERO lab N/P/K/pH measurements.
 *    - Full Lab Mode (or Manual): Without `geoContext`, at least 2 agronomic
 *      signals and a recognized region are required to avoid misleading rankings.
 * 3. Polar / Alpine Tundra (`polar_tundra`) locations return `insufficient_data`
 *    with a transparent explanation rather than suggesting unviable field crops.
 * 4. Nutrient thresholds (kg/ha equivalent) are broad, illustrative categories:
 *    - Nitrogen (available N): Low < 180 kg/ha, Medium 180–350 kg/ha, High > 350 kg/ha
 *    - Phosphorus (available P): Low < 15 kg/ha, Medium 15–35 kg/ha, High > 35 kg/ha
 *    - Potassium (available K): Low < 120 kg/ha, Medium 120–260 kg/ha, High > 260 kg/ha
 *    Exact fertilizer application rates are NEVER invented.
 */

export interface EngineOptions {
  catalog?: CropCatalogEntry[];
  assessmentId?: string;
  isDemoData?: boolean;
}

type NutrientBand = 'low' | 'moderate' | 'high';

function classifyNitrogen(kgHa: number): NutrientBand {
  if (kgHa < 180) return 'low';
  if (kgHa <= 350) return 'moderate';
  return 'high';
}

function classifyPhosphorus(kgHa: number): NutrientBand {
  if (kgHa < 15) return 'low';
  if (kgHa <= 35) return 'moderate';
  return 'high';
}

function classifyPotassium(kgHa: number): NutrientBand {
  if (kgHa < 120) return 'low';
  if (kgHa <= 260) return 'moderate';
  return 'high';
}

function bandRank(b: NutrientBand): number {
  return b === 'low' ? 1 : b === 'moderate' ? 2 : 3;
}

function formatWaterLabel(water: SoilAssessmentInput['waterAvailability']): string {
  switch (water) {
    case 'rainfed_low':
      return 'Rainfed (low / erratic rainfall)';
    case 'rainfed_moderate':
      return 'Rainfed (moderate seasonal rainfall)';
    case 'rainfed_high':
      return 'Rainfed (heavy / abundant rainfall)';
    case 'irrigated':
      return 'Irrigated / reliable supplemental water';
    default:
      return 'Unknown';
  }
}

function formatSeasonLabel(season: SoilAssessmentInput['season']): string {
  switch (season) {
    case 'kharif_monsoon':
      return 'Kharif / Monsoon';
    case 'rabi_cool':
      return 'Rabi / Cool Dry';
    case 'zaid_summer':
      return 'Zaid / Short Summer';
    case 'spring':
      return 'Spring';
    case 'summer':
      return 'Summer';
    case 'autumn':
      return 'Autumn';
    case 'year_round':
      return 'Year-round';
    default:
      return 'Unknown';
  }
}

export function formatSourceLabel(source: MeasurementSource): string {
  switch (source) {
    case 'lab_report':
      return 'Lab report';
    case 'test_kit':
      return 'Field test kit';
    case 'farmer_estimate':
      return 'Farmer estimate';
    default:
      return 'Unknown';
  }
}

function getTierFromScore(score: number): {
  tier: SuitabilityTier;
  explanation: string;
} {
  if (score >= 76) {
    return {
      tier: 'strong_match',
      explanation:
        'Strong match: aligns well with your regional climate, moisture, and field conditions.',
    };
  }
  if (score >= 56) {
    return {
      tier: 'moderate_fit',
      explanation:
        'Moderate fit: viable option, though one or more climate, moisture, or soil conditions merit attention.',
    };
  }
  if (score >= 38) {
    return {
      tier: 'conditional_fit',
      explanation:
        'Conditional fit: possible with careful water or soil management, but faces clear constraints.',
    };
  }
  return {
    tier: 'poor_fit',
    explanation:
      'Poor fit: major mismatches with local climate, rainfall, soil pH, moisture, or texture.',
  };
}

function buildFertilizerGuidance(
  assessment: SoilAssessmentInput,
  topCrop: RankedCropItem | null,
  nKgHa: number | null,
  pKgHa: number | null,
  kKgHa: number | null,
  geoContext: GeoClimateContext | null,
  isDemoData: boolean,
): FertilizerGuidance {
  const whatResultSuggests: FertilizerGuidanceItem[] = [];
  const whatIsStillUnknown: string[] = [];

  if (assessment.soilPh !== null) {
    if (assessment.soilPh < 5.5) {
      whatResultSuggests.push({
        nutrientOrTopic: 'Soil Acidity (Low pH)',
        statusLabel: `Measured/reported pH ${assessment.soilPh.toFixed(1)}`,
        plainExplanation:
          'Strongly acidic soil can lock up phosphorus and reduce root activity and legume nodulation.',
        practicalNextStep:
          'Ask a local soil lab for a buffer-pH lime requirement test before applying agricultural lime, or prioritize acid-tolerant crops.',
      });
    } else if (assessment.soilPh > 7.8) {
      whatResultSuggests.push({
        nutrientOrTopic: 'Soil Alkalinity (High pH)',
        statusLabel: `Measured/reported pH ${assessment.soilPh.toFixed(1)}`,
        plainExplanation:
          'Alkaline soils above pH 7.8 often reduce the availability of phosphorus, zinc, and iron even when nutrients are present.',
        practicalNextStep:
          'Verify free calcium carbonate and electrical conductivity (salinity) at a lab; incorporate compost/organic matter and avoid over-liming.',
      });
    } else {
      whatResultSuggests.push({
        nutrientOrTopic: 'Soil pH Balance',
        statusLabel: `pH ${assessment.soilPh.toFixed(1)} (near-neutral window)`,
        plainExplanation:
          'Your reported pH sits within a comfortable range where most major crops can access nutrients efficiently.',
        practicalNextStep:
          'Maintain soil organic matter with crop residues or compost rather than making pH corrections unless a specific crop requires lower pH.',
      });
    }
  } else {
    whatIsStillUnknown.push(
      'Soil pH was not provided. Without pH, it is unsafe to recommend lime, gypsum, or sulfur.',
    );
  }

  if (nKgHa !== null) {
    const band = classifyNitrogen(nKgHa);
    const isTopLegume =
      topCrop?.category.toLowerCase().includes('legume') ||
      topCrop?.category.toLowerCase().includes('pulse');
    if (band === 'low') {
      whatResultSuggests.push({
        nutrientOrTopic: 'Nitrogen (N)',
        statusLabel: `Low (${assessment.nitrogenValue} ${assessment.nitrogenUnit}, ${formatSourceLabel(assessment.nitrogenSource)})`,
        plainExplanation:
          'Low nitrogen limits leafy growth and grain fill for cereals like maize, wheat, and rice.',
        practicalNextStep: isTopLegume
          ? 'If planting a legume (e.g., chickpea, soybean, cowpea), use crop-specific rhizobium inoculant so roots can fix nitrogen naturally instead of heavy N fertilizer.'
          : 'Consider split nitrogen applications (basal + active vegetative stage) combined with compost or legume rotation. Confirm exact kg/ha rate with your regional extension guide.',
      });
    } else if (band === 'high') {
      whatResultSuggests.push({
        nutrientOrTopic: 'Nitrogen (N)',
        statusLabel: `High (${assessment.nitrogenValue} ${assessment.nitrogenUnit}, ${formatSourceLabel(assessment.nitrogenSource)})`,
        plainExplanation:
          'Soil nitrogen is already abundant. Adding excess nitrogen wastes money, risks leaching into water, and can cause lodging or poor pod set in legumes.',
        practicalNextStep:
          'Avoid heavy basal nitrogen; verify with a local advisor whether a reduced maintenance dose is sufficient.',
      });
    } else {
      whatResultSuggests.push({
        nutrientOrTopic: 'Nitrogen (N)',
        statusLabel: `Moderate (${assessment.nitrogenValue} ${assessment.nitrogenUnit}, ${formatSourceLabel(assessment.nitrogenSource)})`,
        plainExplanation:
          'Moderate available nitrogen supports balanced early establishment.',
        practicalNextStep:
          'Match any top-dressing to rainfall or irrigation reliability and your target variety.',
      });
    }
  } else {
    whatIsStillUnknown.push(
      'Available Nitrogen (N) is unknown, so nitrogen top-dressing needs cannot be estimated.',
    );
  }

  if (pKgHa !== null) {
    const band = classifyPhosphorus(pKgHa);
    if (band === 'low') {
      whatResultSuggests.push({
        nutrientOrTopic: 'Phosphorus (P)',
        statusLabel: `Low (${assessment.phosphorusValue} ${assessment.phosphorusUnit}, ${formatSourceLabel(assessment.phosphorusSource)})`,
        plainExplanation:
          'Phosphorus drives early root establishment, flowering, and legume nodulation. It moves very little in soil.',
        practicalNextStep:
          'Discuss placing phosphorus near the seedbed or mixing rock phosphate/compost with a local agronomist, especially for pulses and tubers.',
      });
    } else {
      whatResultSuggests.push({
        nutrientOrTopic: 'Phosphorus (P)',
        statusLabel: `${band === 'high' ? 'High' : 'Moderate'} (${assessment.phosphorusValue} ${assessment.phosphorusUnit})`,
        plainExplanation:
          band === 'high'
            ? 'Phosphorus appears well supplied; extra phosphate fertilizer is unlikely to give a return and can run off.'
            : 'Phosphorus is in a moderate range suitable for maintenance cropping.',
        practicalNextStep:
          'Confirm which lab extraction method was used (Olsen vs. Bray P) before purchasing phosphate fertilizer.',
      });
    }
  } else {
    whatIsStillUnknown.push(
      'Available Phosphorus (P) is unknown; check a regional soil lab before applying phosphate.',
    );
  }

  if (kKgHa !== null) {
    const band = classifyPotassium(kKgHa);
    if (band === 'low') {
      whatResultSuggests.push({
        nutrientOrTopic: 'Potassium (K)',
        statusLabel: `Low (${assessment.potassiumValue} ${assessment.potassiumUnit}, ${formatSourceLabel(assessment.potassiumSource)})`,
        plainExplanation:
          'Potassium helps crops regulate water, resist drought stress, and fill grains or tubers.',
        practicalNextStep:
          'Return crop residues to the field and ask a local advisor about potassium supplementation, particularly if growing maize, soybean, or potato.',
      });
    } else {
      whatResultSuggests.push({
        nutrientOrTopic: 'Potassium (K)',
        statusLabel: `${band === 'high' ? 'High' : 'Moderate'} (${assessment.potassiumValue} ${assessment.potassiumUnit})`,
        plainExplanation:
          'Potassium supply looks adequate to high for general crop resilience.',
        practicalNextStep:
          'Continue retaining straw/stover or compost to recycle potassium naturally.',
      });
    }
  } else {
    whatIsStillUnknown.push(
      'Available Potassium (K) is unknown; tuber, fruit, and spice crops are particularly sensitive to K shortages.',
    );
  }

  if (geoContext?.biome === 'tropical_rainforest' && whatResultSuggests.length === 0) {
    whatResultSuggests.push({
      nutrientOrTopic: 'Humid Tropics Leaching Watch',
      statusLabel: geoContext.biomeLabel,
      plainExplanation:
        'Heavy year-round tropical rainfall often leaches nitrogen and calcium, leaving topsoils naturally acidic.',
      practicalNextStep:
        'Test soil pH before planting and favor split organic/mineral nutrient applications rather than a single heavy basal dose.',
    });
  } else if (
    (geoContext?.biome === 'arid_desert' || geoContext?.biome === 'semi_arid_steppe') &&
    whatResultSuggests.length === 0
  ) {
    whatResultSuggests.push({
      nutrientOrTopic: 'Arid / Dryland Salinity & Alkalinity Watch',
      statusLabel: geoContext.biomeLabel,
      plainExplanation:
        'Low-rainfall soils frequently sit above pH 7.5 and can accumulate soluble salts under borewell irrigation.',
      practicalNextStep:
        'Ask a local lab for a basic pH and Electrical Conductivity (EC) check of both soil and irrigation water before investing in orchards or spices.',
    });
  }

  whatIsStillUnknown.push(
    'Laboratory extraction method (e.g., Olsen vs. Bray P), soil organic carbon, micronutrients (zinc, boron, sulfur), and target yield are not captured here.',
  );

  const whatToCheckLocally = [
    'Confirm soil pH and salinity (EC) with a local agricultural extension lab before purchasing amendments.',
    'Ask about secondary and micronutrients (zinc, sulfur, boron, or calcium) common to your district.',
    'Check soil moisture at planting time before making any split-nitrogen investment.',
  ];

  return {
    isIllustrative: isDemoData,
    cannotPrescribeRates: true,
    rateDisclaimer:
      'Soilwise does not invent exact fertilizer dosages (kg/acre or bags/ha). Safe application rates depend on your lab extraction method, soil organic matter, crop variety, and local extension recommendations.',
    whatResultSuggests,
    whatIsStillUnknown,
    whatToCheckLocally,
  };
}

export function generateRecommendation(
  farm: FarmProfile,
  assessment: SoilAssessmentInput,
  options: EngineOptions = {},
): RecommendationResult {
  const catalog = options.catalog ?? ILLUSTRATIVE_CROP_CATALOG;
  const assessmentId = options.assessmentId ?? assessment.id ?? 'unsaved-assessment';
  const isDemoData = Boolean(options.isDemoData);

  const geoContext = assessment.geoContext ?? farm.geoContext ?? null;
  const assessmentMode =
    assessment.assessmentMode ??
    (assessment.soilPh === null &&
    assessment.nitrogenValue === null &&
    assessment.phosphorusValue === null &&
    assessment.potassiumValue === null &&
    geoContext !== null
      ? 'location_quick'
      : 'full_lab');

  const effectiveTexture =
    assessment.soilTexture !== 'unknown' ? assessment.soilTexture : farm.soilTexture;
  const effectiveWater =
    assessment.waterAvailability !== 'unknown'
      ? assessment.waterAvailability
      : farm.waterAvailability;
  const effectiveSeason =
    assessment.season !== 'unknown' ? assessment.season : farm.typicalSeason;
  const effectivePreviousCrop =
    assessment.previousCrop.trim() || farm.previousCrop.trim();

  const nKgHa =
    assessment.nitrogenValue !== null
      ? convertNutrientToKgHa(assessment.nitrogenValue, assessment.nitrogenUnit)
      : null;
  const pKgHa =
    assessment.phosphorusValue !== null
      ? convertNutrientToKgHa(assessment.phosphorusValue, assessment.phosphorusUnit)
      : null;
  const kKgHa =
    assessment.potassiumValue !== null
      ? convertNutrientToKgHa(assessment.potassiumValue, assessment.potassiumUnit)
      : null;

  const dataDetails: RecommendationResult['dataQualitySummary']['details'] = [
    {
      label: 'Soil pH',
      valueDisplay: assessment.soilPh !== null ? assessment.soilPh.toFixed(1) : 'Not provided',
      source: assessment.soilPh !== null ? assessment.phSource : 'unknown',
    },
    {
      label: 'Nitrogen (N)',
      valueDisplay:
        assessment.nitrogenValue !== null
          ? `${assessment.nitrogenValue} ${assessment.nitrogenUnit}`
          : 'Not provided',
      source: assessment.nitrogenValue !== null ? assessment.nitrogenSource : 'unknown',
    },
    {
      label: 'Phosphorus (P)',
      valueDisplay:
        assessment.phosphorusValue !== null
          ? `${assessment.phosphorusValue} ${assessment.phosphorusUnit}`
          : 'Not provided',
      source: assessment.phosphorusValue !== null ? assessment.phosphorusSource : 'unknown',
    },
    {
      label: 'Potassium (K)',
      valueDisplay:
        assessment.potassiumValue !== null
          ? `${assessment.potassiumValue} ${assessment.potassiumUnit}`
          : 'Not provided',
      source: assessment.potassiumValue !== null ? assessment.potassiumSource : 'unknown',
    },
  ];

  let measuredCount = 0;
  let estimatedCount = 0;
  let unknownCount = 0;
  for (const item of dataDetails) {
    if (item.source === 'lab_report' || item.source === 'test_kit') measuredCount += 1;
    else if (item.source === 'farmer_estimate') estimatedCount += 1;
    else unknownCount += 1;
  }

  const knownSignalsCount =
    (assessment.soilPh !== null ? 1 : 0) +
    (nKgHa !== null ? 1 : 0) +
    (pKgHa !== null ? 1 : 0) +
    (kKgHa !== null ? 1 : 0) +
    (effectiveWater !== 'unknown' ? 1 : 0) +
    (effectiveTexture !== 'unknown' ? 1 : 0) +
    (effectiveSeason !== 'unknown' ? 1 : 0);

  const missingDataNotes: string[] = [];
  if (assessment.soilPh === null) {
    missingDataNotes.push('Soil pH is missing — pH strongly governs nutrient availability and crop tolerance.');
  }
  if (nKgHa === null || pKgHa === null || kKgHa === null) {
    const missingNpk = [
      nKgHa === null ? 'Nitrogen (N)' : null,
      pKgHa === null ? 'Phosphorus (P)' : null,
      kKgHa === null ? 'Potassium (K)' : null,
    ].filter(Boolean);
    missingDataNotes.push(
      `Missing nutrient values (${missingNpk.join(', ')}). Missing nutrients are not treated as zero, so nutrient-demanding crops should be verified with a local soil test.`,
    );
  }
  if (effectiveWater === 'unknown') {
    missingDataNotes.push(
      geoContext && geoContext.inferredWaterRegime !== 'unknown'
        ? `Water/irrigation source was not specified — using local rainfall pattern (${formatWaterLabel(geoContext.inferredWaterRegime).toLowerCase()}) as a baseline.`
        : 'Water/irrigation availability is unknown — drought-sensitive crops carry extra risk.',
    );
  }
  if (effectiveTexture === 'unknown') {
    missingDataNotes.push('Soil texture is unknown — drainage and root/peg penetration cannot be verified.');
  }
  if (effectiveSeason === 'unknown') {
    missingDataNotes.push('Growing season or planting window is unknown — seasonal crop timing may shift rankings.');
  }

  const { matchedTags: textRegionTags, isRecognizedRegion: isTextRegionRecognized } =
    resolveCatalogRegionTags(farm.countryRegion);
  const coordTags = geoContext
    ? inferRegionTagsFromCoordinates(geoContext.latitude, geoContext.longitude)
    : [];
  const matchedTags = Array.from(new Set([...textRegionTags, ...coordTags]));
  const isRecognizedRegion = geoContext !== null || isTextRegionRecognized;

  // Polar / alpine tundra safety gate
  if (geoContext?.biome === 'polar_tundra') {
    const fert = buildFertilizerGuidance(
      assessment,
      null,
      nKgHa,
      pKgHa,
      kKgHa,
      geoContext,
      isDemoData,
    );
    return {
      id: `rec-${assessmentId}`,
      assessmentId,
      farmId: farm.id,
      farmName: farm.name,
      farmRegion: geoContext.formattedAddress || farm.countryRegion,
      assessmentMode,
      geoContext,
      status: 'insufficient_data',
      confidenceLevel: 'insufficient',
      confidenceExplanation:
        'This location is classified as Polar / Alpine Tundra with extreme cold limitations.',
      summary: `Open-field cropping is severely constrained at ${geoContext.formattedAddress || farm.countryRegion} (${geoContext.biomeLabel}).`,
      dataQualitySummary: {
        measuredCount,
        estimatedCount,
        unknownCount,
        details: dataDetails,
      },
      missingDataNotes,
      whySummary:
        'Observed temperatures and/or latitude place this site in a Polar or Alpine Tundra biome where standard open-field crops cannot mature reliably.',
      verifyLocally: [
        'Consult local agricultural research stations about heated greenhouse or cold-frame production.',
        'Double-check your pinned Google Maps coordinates if your farm is in a milder valley microclimate.',
      ],
      assumptions: [
        'Geographic biome classification is derived from coordinates, elevation, and 12-month climate observations.',
      ],
      rankedCrops: [],
      fertilizerGuidance: fert,
      createdAt: new Date().toISOString(),
      isDemoData,
    };
  }

  // Without verified geoContext, preserve strict >=2 signals + recognized region check
  if (!geoContext && (knownSignalsCount < 2 || !isRecognizedRegion)) {
    const reason = !isRecognizedRegion
      ? `Soilwise's illustrative catalog does not yet include validated crop profiles for "${farm.countryRegion}".`
      : 'Not enough soil or farm information was provided to produce a reliable crop ranking.';

    const fert = buildFertilizerGuidance(
      assessment,
      null,
      nKgHa,
      pKgHa,
      kKgHa,
      null,
      isDemoData,
    );

    return {
      id: `rec-${assessmentId}`,
      assessmentId,
      farmId: farm.id,
      farmName: farm.name,
      farmRegion: farm.countryRegion,
      assessmentMode,
      geoContext: null,
      status: 'insufficient_data',
      confidenceLevel: 'insufficient',
      confidenceExplanation: !isRecognizedRegion
        ? 'Your entered region is outside the configured illustrative catalog.'
        : 'At least two soil or field signals (or a Google Maps farm location) are needed before comparing crops.',
      summary: reason,
      dataQualitySummary: {
        measuredCount,
        estimatedCount,
        unknownCount,
        details: dataDetails,
      },
      missingDataNotes,
      whySummary: !isRecognizedRegion
        ? 'Rather than guessing crops unsuitable for your local climate, Soilwise withholds a ranked list when the region is unsupported by the catalog or unverified by coordinates.'
        : 'To avoid false precision, Soilwise does not force a crop ranking when soil, water, and geographic coordinates are all missing.',
      verifyLocally: [
        'Paste a Google Maps link or pin your field to unlock location-based climate and crop discovery without a lab report.',
        'Or enter at least soil pH and water availability or season for manual comparison.',
      ],
      assumptions: [
        'Missing values are never converted to 0.',
        'Manual assessments without coordinates require recognized regional metadata.',
      ],
      rankedCrops: [],
      fertilizerGuidance: fert,
      createdAt: new Date().toISOString(),
      isDemoData,
    };
  }

  // Filter catalog: when geoContext is present, allow global biome-based discovery;
  // when manual-only (no geoContext), filter strictly to matched region tags.
  const candidateCatalog = geoContext
    ? catalog
    : catalog.filter((crop) => crop.supportedRegions.some((r) => matchedTags.includes(r)));

  const resolvedWater =
    effectiveWater !== 'unknown'
      ? effectiveWater
      : geoContext?.inferredWaterRegime && geoContext.inferredWaterRegime !== 'unknown'
        ? geoContext.inferredWaterRegime
        : 'unknown';
  const waterWasInferredFromGeo =
    effectiveWater === 'unknown' &&
    Boolean(geoContext?.inferredWaterRegime && geoContext.inferredWaterRegime !== 'unknown');

  const scoredItems: RankedCropItem[] = candidateCatalog.map((crop) => {
    let weightedSum = 0;
    let totalWeight = 0;
    const positiveFactors: string[] = [];
    const constrainingFactors: string[] = [];

    // A. Geographic Biome Alignment (weight: 28 when geoContext present)
    if (geoContext && geoContext.biome !== 'polar_tundra') {
      const w = 28;
      totalWeight += w;
      const biomeMatches = crop.suitableBiomes.includes(geoContext.biome);
      if (biomeMatches) {
        weightedSum += w * 1.0;
        positiveFactors.push(
          `Climate-adapted to ${geoContext.biomeLabel} conditions (${crop.profitProfile.marketOrientation.toLowerCase()}).`,
        );
      } else if (
        effectiveWater === 'irrigated' &&
        (geoContext.biome === 'arid_desert' || geoContext.biome === 'semi_arid_steppe') &&
        (geoContext.meanAnnualTempC === null ||
          geoContext.meanAnnualTempC <= crop.optimalTempC[1] + 4)
      ) {
        weightedSum += w * 0.45;
        positiveFactors.push(
          'Supplemental irrigation helps bridge dryland conditions, though heat and low humidity need careful management.',
        );
      } else {
        weightedSum += w * 0.08;
        constrainingFactors.push(
          `Not naturally suited to ${geoContext.biomeLabel} conditions.`,
        );
      }
    }

    // B. Annual Rainfall Envelope (weight: 18 when geoContext.annualRainfallMm present)
    if (geoContext && geoContext.annualRainfallMm !== null) {
      const w = 18;
      totalWeight += w;
      const rain = geoContext.annualRainfallMm;
      const [optMin, optMax] = crop.optimalAnnualRainfallMm;
      const [tolMin, tolMax] = crop.tolerableAnnualRainfallMm;

      if (effectiveWater === 'irrigated' && rain < optMin) {
        weightedSum += w * 0.85;
        positiveFactors.push(
          `Low local rainfall (~${Math.round(rain)} mm/yr) is offset by your irrigated water source.`,
        );
      } else if (rain >= optMin && rain <= optMax) {
        weightedSum += w * 1.0;
        positiveFactors.push(
          `Local annual rainfall (~${Math.round(rain)} mm/yr) sits comfortably within ${crop.commonName}'s optimal range (${optMin}–${optMax} mm).`,
        );
      } else if (rain >= tolMin && rain <= tolMax) {
        weightedSum += w * 0.62;
        if (rain > optMax) {
          constrainingFactors.push(
            `Annual rainfall (~${Math.round(rain)} mm/yr) exceeds optimal (${optMax} mm) — raised beds or drainage are advised.`,
          );
        } else {
          constrainingFactors.push(
            `Annual rainfall (~${Math.round(rain)} mm/yr) sits near the dry margin (${tolMin}–${optMin} mm); moisture conservation helps.`,
          );
        }
      } else {
        weightedSum += w * 0.1;
        constrainingFactors.push(
          rain < tolMin
            ? `Low local rainfall (~${Math.round(rain)} mm/yr) falls below ${crop.commonName}'s tolerable minimum (${tolMin} mm) without dedicated irrigation.`
            : `High local rainfall (~${Math.round(rain)} mm/yr) exceeds ${crop.commonName}'s upper moisture limit (${tolMax} mm), raising rot and disease risk.`,
        );
      }
    }

    // C. Temperature & Elevation Envelope (weight: 14 when geoContext has temp or elevation)
    if (
      geoContext &&
      (geoContext.meanAnnualTempC !== null || geoContext.elevationMeters !== null)
    ) {
      const w = 14;
      totalWeight += w;
      let tempScore = 0.8;
      let elevScore = 1.0;

      if (geoContext.meanAnnualTempC !== null) {
        const t = geoContext.meanAnnualTempC;
        const [tMin, tMax] = crop.optimalTempC;
        if (t >= tMin && t <= tMax) {
          tempScore = 1.0;
          positiveFactors.push(
            `Mean annual temperature (${t.toFixed(1)}°C) fits ${crop.commonName}'s preferred thermal band (${tMin}–${tMax}°C).`,
          );
        } else if (t >= tMin - 4 && t <= tMax + 4) {
          tempScore = 0.62;
        } else {
          tempScore = 0.15;
          constrainingFactors.push(
            `Mean temperature (${t.toFixed(1)}°C) sits outside ${crop.commonName}'s core thermal window (${tMin}–${tMax}°C).`,
          );
        }
      }

      if (geoContext.elevationMeters !== null) {
        const elev = geoContext.elevationMeters;
        if (elev <= crop.maxElevationM) {
          elevScore = 1.0;
        } else if (elev <= crop.maxElevationM + 350) {
          elevScore = 0.5;
          constrainingFactors.push(
            `Site elevation (${Math.round(elev)} m) is near the upper altitude limit (${crop.maxElevationM} m) for ${crop.commonName}.`,
          );
        } else {
          elevScore = 0.1;
          constrainingFactors.push(
            `Site elevation (${Math.round(elev)} m) exceeds ${crop.commonName}'s typical ceiling (~${crop.maxElevationM} m).`,
          );
        }
      }

      weightedSum += w * Math.min(tempScore, elevScore);
    }

    // 1. Soil pH (weight: 26)
    if (assessment.soilPh !== null) {
      const w = 26;
      totalWeight += w;
      const ph = assessment.soilPh;
      if (ph >= crop.phOptimalMin && ph <= crop.phOptimalMax) {
        weightedSum += w * 1.0;
        positiveFactors.push(
          `Soil pH (${ph.toFixed(1)}) sits right in ${crop.commonName}'s optimal window (${crop.phOptimalMin}–${crop.phOptimalMax}).`,
        );
      } else if (ph >= crop.phMin && ph <= crop.phMax) {
        weightedSum += w * 0.65;
        positiveFactors.push(
          `Soil pH (${ph.toFixed(1)}) is tolerable (${crop.phMin}–${crop.phMax}), though slightly outside ideal (${crop.phOptimalMin}–${crop.phOptimalMax}).`,
        );
      } else {
        weightedSum += w * 0.1;
        constrainingFactors.push(
          `Soil pH (${ph.toFixed(1)}) is outside ${crop.commonName}'s recommended range (${crop.phMin}–${crop.phMax}).`,
        );
      }
    }

    // 2. Water availability (weight: 24 if user-specified, 16 if inferred from climate)
    if (resolvedWater !== 'unknown') {
      const w = waterWasInferredFromGeo ? 16 : 24;
      totalWeight += w;
      let waterScore = 0.5;
      if (crop.waterNeed === 'low') {
        if (resolvedWater === 'rainfed_low' || resolvedWater === 'rainfed_moderate') {
          waterScore = 1.0;
          positiveFactors.push(
            waterWasInferredFromGeo
              ? `Low-water physiology suits local ${formatWaterLabel(resolvedWater).toLowerCase()} climate.`
              : `Well suited to ${formatWaterLabel(resolvedWater).toLowerCase()} conditions.`,
          );
        } else if (resolvedWater === 'irrigated') {
          waterScore = 0.84;
          positiveFactors.push(
            'Thrives with controlled drip or light supplemental irrigation without over-watering.',
          );
        } else {
          waterScore = 0.3;
          constrainingFactors.push(
            'Heavy rainfall increases waterlogging and fungal disease risk for this low-water crop.',
          );
        }
      } else if (crop.waterNeed === 'moderate') {
        if (resolvedWater === 'rainfed_moderate' || resolvedWater === 'irrigated') {
          waterScore = 1.0;
          positiveFactors.push(
            waterWasInferredFromGeo
              ? 'Moderate moisture need matches local rainfall outlook.'
              : `Water demand matches ${formatWaterLabel(resolvedWater).toLowerCase()} availability.`,
          );
        } else if (resolvedWater === 'rainfed_high') {
          waterScore = 0.72;
          positiveFactors.push('Adequate moisture, though good field drainage will be important.');
        } else {
          waterScore = 0.35;
          constrainingFactors.push(
            'Low/erratic rainfall may limit yields without supplemental irrigation during flowering or fruit fill.',
          );
        }
      } else {
        // High water need
        if (resolvedWater === 'irrigated' || resolvedWater === 'rainfed_high') {
          waterScore = 1.0;
          positiveFactors.push(
            waterWasInferredFromGeo
              ? 'Abundant local rainfall supports this moisture-demanding crop.'
              : `Reliable water (${formatWaterLabel(resolvedWater).toLowerCase()}) supports this moisture-demanding crop.`,
          );
        } else if (resolvedWater === 'rainfed_moderate') {
          waterScore = 0.55;
          constrainingFactors.push(
            'Moderate rainfall leaves risk of moisture stress during peak flowering or grain fill.',
          );
        } else {
          waterScore = 0.08;
          constrainingFactors.push(
            'High water requirement conflicts with low/erratic rainfed conditions.',
          );
        }
      }
      weightedSum += w * waterScore;
    }

    // 3. Soil Texture (weight: 16)
    if (effectiveTexture !== 'unknown') {
      const w = 16;
      totalWeight += w;
      if (crop.suitableTextures.includes(effectiveTexture)) {
        weightedSum += w * 1.0;
        positiveFactors.push(
          `${effectiveTexture.charAt(0).toUpperCase() + effectiveTexture.slice(1)} soil texture aligns with crop root and drainage needs.`,
        );
      } else {
        weightedSum += w * 0.25;
        constrainingFactors.push(
          `${effectiveTexture.charAt(0).toUpperCase() + effectiveTexture.slice(1)} soil is less ideal; crop prefers ${crop.suitableTextures.join(', ')} textures.`,
        );
      }
    }

    // 4. Season / Planting window (weight: 12)
    if (effectiveSeason !== 'unknown') {
      const w = 12;
      totalWeight += w;
      if (
        crop.supportedSeasons.includes(effectiveSeason) ||
        crop.supportedSeasons.includes('year_round')
      ) {
        weightedSum += w * 1.0;
        positiveFactors.push(
          `Fits the ${formatSeasonLabel(effectiveSeason)} planting window.`,
        );
      } else {
        weightedSum += w * 0.2;
        constrainingFactors.push(
          `Not typically planted in ${formatSeasonLabel(effectiveSeason)}; usually grown in ${crop.supportedSeasons.map(formatSeasonLabel).join(', ')}.`,
        );
      }
    }

    // 5. Nutrients N, P, K (weight: up to 16 total, only counting provided nutrients)
    const nutrientScores: number[] = [];
    if (nKgHa !== null) {
      const nBand = classifyNitrogen(nKgHa);
      const diff = bandRank(nBand) - bandRank(crop.nitrogenNeed);
      if (diff >= 0) {
        nutrientScores.push(1.0);
        if (crop.nitrogenNeed === 'low' && nBand === 'low') {
          positiveFactors.push('Low nitrogen demand suits current soil nitrogen levels.');
        } else if (crop.nitrogenNeed === 'high' && nBand === 'high') {
          positiveFactors.push('Abundant nitrogen supports this nitrogen-demanding crop.');
        }
      } else if (diff === -1) {
        nutrientScores.push(0.6);
        constrainingFactors.push(
          `Nitrogen (${assessment.nitrogenValue} ${assessment.nitrogenUnit}) is below ${crop.commonName}'s ${crop.nitrogenNeed} demand.`,
        );
      } else {
        nutrientScores.push(0.25);
        constrainingFactors.push(
          `Low soil nitrogen is a significant constraint for a high-nitrogen crop like ${crop.commonName}.`,
        );
      }
    }
    if (pKgHa !== null) {
      const pBand = classifyPhosphorus(pKgHa);
      const diff = bandRank(pBand) - bandRank(crop.phosphorusNeed);
      if (diff >= 0) {
        nutrientScores.push(1.0);
      } else if (diff === -1) {
        nutrientScores.push(0.65);
        constrainingFactors.push(
          `Phosphorus (${assessment.phosphorusValue} ${assessment.phosphorusUnit}) is slightly below crop demand.`,
        );
      } else {
        nutrientScores.push(0.3);
        constrainingFactors.push(
          `Low soil phosphorus may restrict early root growth for ${crop.commonName}.`,
        );
      }
    }
    if (kKgHa !== null) {
      const kBand = classifyPotassium(kKgHa);
      const diff = bandRank(kBand) - bandRank(crop.potassiumNeed);
      if (diff >= 0) {
        nutrientScores.push(1.0);
      } else if (diff === -1) {
        nutrientScores.push(0.65);
        constrainingFactors.push(
          `Potassium (${assessment.potassiumValue} ${assessment.potassiumUnit}) is moderately low for ${crop.commonName}.`,
        );
      } else {
        nutrientScores.push(0.3);
        constrainingFactors.push(
          `Low potassium limits stress resilience and quality for ${crop.commonName}.`,
        );
      }
    }
    if (nutrientScores.length > 0) {
      const w = 16;
      totalWeight += w;
      const avgNutrient =
        nutrientScores.reduce((acc, val) => acc + val, 0) / nutrientScores.length;
      weightedSum += w * avgNutrient;
    }

    // 6. Gentle regional familiarity boost when geoContext is active (+2)
    let regionBoost = 0;
    if (
      geoContext &&
      matchedTags.length > 0 &&
      crop.supportedRegions.some((r) => matchedTags.includes(r))
    ) {
      regionBoost = 2;
    }

    // 7. Crop rotation bonus/caution (gentle +/- 4..6 adjustment)
    let rotationDelta = 0;
    if (effectivePreviousCrop) {
      const prevLower = effectivePreviousCrop.toLowerCase();
      const cropLower = crop.commonName.toLowerCase();
      if (
        prevLower.includes(crop.slug.replace('_', ' ')) ||
        cropLower.includes(prevLower)
      ) {
        rotationDelta = -6;
        constrainingFactors.push(
          `Same crop family as previous crop (${effectivePreviousCrop}); continuous cropping can build up soil-borne pests and diseases.`,
        );
      } else if (
        crop.category.includes('Legume') &&
        (prevLower.includes('maize') ||
          prevLower.includes('corn') ||
          prevLower.includes('wheat') ||
          prevLower.includes('rice') ||
          prevLower.includes('sorghum') ||
          prevLower.includes('millet'))
      ) {
        rotationDelta = 4;
        positiveFactors.push(
          `Legume rotation after ${effectivePreviousCrop} helps break cereal pest cycles and rebuild soil nitrogen.`,
        );
      }
    }

    const baseScore = totalWeight > 0 ? Math.round((weightedSum / totalWeight) * 100) : 0;
    const suitabilityScore = Math.max(5, Math.min(98, baseScore + rotationDelta + regionBoost));
    const { tier, explanation } = getTierFromScore(suitabilityScore);

    const waterConsideration =
      effectiveWater === 'unknown'
        ? waterWasInferredFromGeo && geoContext
          ? `Requires ${crop.waterNeed} water; compared against inferred ${geoContext.biomeLabel} rainfall (~${geoContext.annualRainfallMm !== null ? Math.round(geoContext.annualRainfallMm) : '?'} mm/yr). Confirm borewell/canal access.`
          : `Requires ${crop.waterNeed} water; confirm local moisture or irrigation reliability.`
        : `${crop.commonName} has ${crop.waterNeed} water demand compared against your ${formatWaterLabel(effectiveWater).toLowerCase()} setting.`;

    const seasonConsideration = crop.supportedSeasons.length
      ? `Illustrative planting windows: ${crop.supportedSeasons.map(formatSeasonLabel).join(', ')}. Typical duration: ${crop.typicalDurationDays}.`
      : 'Check local sowing calendar for cultivar timing.';

    return {
      cropSlug: crop.slug,
      cropName: crop.commonName,
      botanicalName: crop.botanicalName,
      category: crop.category,
      rankOrder: 1,
      suitabilityScore,
      suitabilityTier: tier,
      tierExplanation: explanation,
      positiveFactors:
        positiveFactors.length > 0
          ? positiveFactors
          : ['Compatible with your regional climate in the illustrative catalog.'],
      constrainingFactors,
      waterConsideration,
      seasonConsideration,
      typicalDurationDays: crop.typicalDurationDays,
      profitProfile: crop.profitProfile,
      guidanceSummary: crop.guidanceNotes,
      limitations: crop.limitations,
      sourceName: crop.sourceName,
      isIllustrative: crop.isIllustrative,
    };
  });

  // Sort descending by score, then alphabetically for determinism
  scoredItems.sort((a, b) =>
    b.suitabilityScore !== a.suitabilityScore
      ? b.suitabilityScore - a.suitabilityScore
      : a.cropName.localeCompare(b.cropName),
  );

  // In Location-First mode (or global geo-discovery), focus on the top 10 biome-fit crops (5–10 options).
  // In manual full-lab regional mode, preserve all regional matches so rotation cautions remain visible.
  const selectedItems =
    assessmentMode === 'location_quick'
      ? scoredItems.slice(0, 10)
      : geoContext
        ? scoredItems.slice(0, 12)
        : scoredItems;

  const rankedCrops = selectedItems.map((item, idx) => ({
    ...item,
    rankOrder: idx + 1,
  }));

  // Determine overall confidence
  let confidenceLevel: ConfidenceLevel = 'low';
  let confidenceExplanation =
    'Low confidence: several key soil or water inputs are missing or estimated.';

  if (knownSignalsCount >= 6 && measuredCount >= 3) {
    confidenceLevel = 'high';
    confidenceExplanation =
      'High confidence within illustrative catalog limits: climate and soil factors were measured directly.';
  } else if (knownSignalsCount >= 4 && measuredCount + estimatedCount >= 2) {
    confidenceLevel = 'moderate';
    confidenceExplanation =
      'Moderate confidence: key soil or field signals are present, though missing or estimated parameters could shift rankings.';
  } else if (geoContext && (effectiveWater !== 'unknown' || effectiveTexture !== 'unknown')) {
    confidenceLevel = 'moderate';
    confidenceExplanation =
      'Location-verified moderate confidence: recommendations use real geographic biome, elevation, and local rainfall data plus your field water/soil basics. A local soil pH & N-P-K test is still advised before buying inputs.';
  } else if (geoContext) {
    confidenceLevel = 'low';
    confidenceExplanation =
      'Climate-only baseline: ranked using verified coordinates, elevation, and 12-month rainfall/temperature data because lab soil tests were not provided. Add water source or a soil pH check to refine further.';
  }

  const topCrop = rankedCrops[0] ?? null;
  const locationLabel = geoContext?.formattedAddress || farm.countryRegion;
  const summary = topCrop
    ? geoContext
      ? `${rankedCrops.length} viable crops ranked for ${farm.name} (${geoContext.biomeLabel}). ${topCrop.cropName} leads based on ${serializeGeoContextToSummary(geoContext)}.`
      : `${topCrop.cropName} ranks highest (${topCrop.suitabilityTier.replace('_', ' ')}) for ${farm.name} based on ${knownSignalsCount} available field and soil signals.`
    : 'No regional crop matches were found.';

  const whySummary = topCrop
    ? geoContext
      ? `Rankings combine real geographic data for ${locationLabel} (${geoContext.biomeLabel}${geoContext.elevationMeters !== null ? `, ${Math.round(geoContext.elevationMeters)} m elevation` : ''}${geoContext.annualRainfallMm !== null ? `, ~${Math.round(geoContext.annualRainfallMm)} mm/yr rainfall` : ''}) with any soil type, water source, or lab measurements you supplied. Missing lab values are never treated as zero. ${topCrop.cropName} scored highest because ${topCrop.positiveFactors[0]?.toLowerCase() ?? 'it fits your local climate and market conditions.'}`
      : `Rankings compare your reported soil pH, nutrient levels (when provided), water availability, soil texture, and planting season against each crop's documented ranges. Missing values are excluded from scoring rather than treated as zero. ${topCrop.cropName} scored highest because ${topCrop.positiveFactors[0]?.toLowerCase() ?? 'it fits your reported conditions.'}`
    : 'Unable to rank crops for this region.';

  const verifyLocally = [
    'Confirm local wholesale buyers, cold-chain/storage access, and seed availability in your district before committing acreage.',
    'Check soil pH and electrical conductivity (salinity) at a local extension lab — especially if irrigating in dry zones or clearing rainforest soils.',
    'Verify sowing dates against local monsoon/frost onset with nearby farmers or an agronomist.',
  ];

  const assumptions = [
    ...(geoContext
      ? [
          `Geographic climate profile (${geoContext.biomeLabel}) was derived from coordinates (${geoContext.latitude.toFixed(4)}, ${geoContext.longitude.toFixed(4)}), elevation, and ${geoContext.climateDataSource}.`,
        ]
      : []),
    ...(waterWasInferredFromGeo && geoContext
      ? [
          `Because water source was left unknown, moisture scoring gently referenced the local climate regime (${formatWaterLabel(geoContext.inferredWaterRegime).toLowerCase()}).`,
        ]
      : []),
    'Market and profitability notes describe general crop economics and value drivers — actual net profit depends on local mandi/buyer prices, input costs, and yields.',
    'Missing or "I don\'t know" lab values are excluded from score denominators and never treated as zero.',
    'All crop suitability profiles come from the Soilwise Illustrative Seed Catalog and must be verified locally.',
  ];

  const fertilizerGuidance = buildFertilizerGuidance(
    assessment,
    topCrop,
    nKgHa,
    pKgHa,
    kKgHa,
    geoContext,
    isDemoData,
  );

  return {
    id: `rec-${assessmentId}`,
    assessmentId,
    farmId: farm.id,
    farmName: farm.name,
    farmRegion: farm.countryRegion,
    assessmentMode,
    geoContext,
    status: 'ranked',
    confidenceLevel,
    confidenceExplanation,
    summary,
    dataQualitySummary: {
      measuredCount,
      estimatedCount,
      unknownCount,
      details: dataDetails,
    },
    missingDataNotes,
    whySummary,
    verifyLocally,
    assumptions,
    rankedCrops,
    fertilizerGuidance,
    createdAt: new Date().toISOString(),
    isDemoData,
  };
}
