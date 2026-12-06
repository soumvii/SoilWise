export type NutrientUnit = 'kg/ha' | 'ppm' | 'lb/acre';
export type AreaUnit = 'acres' | 'hectares';
export type MeasurementSource = 'lab_report' | 'test_kit' | 'farmer_estimate' | 'unknown';
export type SoilTexture = 'sandy' | 'loamy' | 'clay' | 'silty' | 'peaty' | 'unknown';
export type WaterAvailability =
  | 'rainfed_low'
  | 'rainfed_moderate'
  | 'rainfed_high'
  | 'irrigated'
  | 'unknown';

export type SeasonOption =
  | 'kharif_monsoon'
  | 'rabi_cool'
  | 'zaid_summer'
  | 'spring'
  | 'summer'
  | 'autumn'
  | 'year_round'
  | 'unknown';

export type BiomeType =
  | 'arid_desert'
  | 'semi_arid_steppe'
  | 'tropical_rainforest'
  | 'tropical_monsoon_savanna'
  | 'humid_subtropical'
  | 'mediterranean'
  | 'temperate'
  | 'highland_montane'
  | 'polar_tundra';

export type ProfitabilityTier =
  | 'high_margin_intensive'
  | 'steady_market_demand'
  | 'low_input_resilient';

export interface GeoClimateContext {
  latitude: number;
  longitude: number;
  formattedAddress: string;
  country: string;
  administrativeArea: string;
  placeId?: string;
  elevationMeters: number | null;
  annualRainfallMm: number | null;
  meanAnnualTempC: number | null;
  warmestMonthTempC: number | null;
  coldestMonthTempC: number | null;
  driestMonthRainfallMm: number | null;
  wettestMonthRainfallMm: number | null;
  biome: BiomeType;
  biomeLabel: string;
  biomeSummary: string;
  climateZoneNotes: string;
  inferredWaterRegime: WaterAvailability;
  climateDataSource: string;
  resolvedAt: string;
}

export type AssessmentMode = 'location_quick' | 'full_lab';

export type SuitabilityTier =
  | 'strong_match'
  | 'moderate_fit'
  | 'conditional_fit'
  | 'poor_fit';

export type ConfidenceLevel = 'high' | 'moderate' | 'low' | 'insufficient';

export interface UserProfile {
  id: string;
  email?: string;
  fullName: string;
  preferredAreaUnit: AreaUnit;
  preferredNutrientUnit: NutrientUnit;
  defaultRegion: string;
}

export interface FarmProfile {
  id: string;
  userId: string;
  name: string;
  countryRegion: string;
  administrativeArea: string;
  locationText: string;
  latitude: number | null;
  longitude: number | null;
  elevationMeters?: number | null;
  geoContext?: GeoClimateContext | null;
  areaValue: number | null;
  areaUnit: AreaUnit;
  soilTexture: SoilTexture;
  waterAvailability: WaterAvailability;
  typicalSeason: SeasonOption;
  previousCrop: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface SoilAssessmentInput {
  id?: string;
  farmId: string;
  assessmentMode?: AssessmentMode;
  testDate: string;
  nitrogenValue: number | null;
  nitrogenUnit: NutrientUnit;
  nitrogenSource: MeasurementSource;
  phosphorusValue: number | null;
  phosphorusUnit: NutrientUnit;
  phosphorusSource: MeasurementSource;
  potassiumValue: number | null;
  potassiumUnit: NutrientUnit;
  potassiumSource: MeasurementSource;
  soilPh: number | null;
  phSource: MeasurementSource;
  soilTexture: SoilTexture;
  waterAvailability: WaterAvailability;
  season: SeasonOption;
  previousCrop: string;
  notes: string;
  attachmentNote?: string;
  attachmentFileName?: string;
  geoContext?: GeoClimateContext | null;
}

export interface SoilAssessmentRecord extends SoilAssessmentInput {
  id: string;
  userId: string;
  farmName?: string;
  farmRegion?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CropProfitProfile {
  marketOrientation: string;
  profitabilityTier: ProfitabilityTier;
  valueDrivers: string;
  costAndRiskNote: string;
}

export interface CropCatalogEntry {
  slug: string;
  commonName: string;
  botanicalName: string;
  category: string;
  description: string;
  phMin: number;
  phOptimalMin: number;
  phOptimalMax: number;
  phMax: number;
  nitrogenNeed: 'low' | 'moderate' | 'high';
  phosphorusNeed: 'low' | 'moderate' | 'high';
  potassiumNeed: 'low' | 'moderate' | 'high';
  waterNeed: 'low' | 'moderate' | 'high';
  suitableTextures: Exclude<SoilTexture, 'unknown'>[];
  supportedSeasons: Exclude<SeasonOption, 'unknown'>[];
  supportedRegions: string[];
  suitableBiomes: Exclude<BiomeType, 'polar_tundra'>[];
  optimalAnnualRainfallMm: [number, number];
  tolerableAnnualRainfallMm: [number, number];
  optimalTempC: [number, number];
  maxElevationM: number;
  profitProfile: CropProfitProfile;
  typicalDurationDays: string;
  isIllustrative: boolean;
  sourceName: string;
  sourceNotes: string;
  guidanceNotes: string;
  limitations: string;
}

export interface RankedCropItem {
  cropSlug: string;
  cropName: string;
  botanicalName: string;
  category: string;
  rankOrder: number;
  suitabilityScore: number;
  suitabilityTier: SuitabilityTier;
  tierExplanation: string;
  positiveFactors: string[];
  constrainingFactors: string[];
  waterConsideration: string;
  seasonConsideration: string;
  typicalDurationDays: string;
  profitProfile?: CropProfitProfile;
  guidanceSummary: string;
  limitations: string;
  sourceName: string;
  isIllustrative: boolean;
}

export interface FertilizerGuidanceItem {
  nutrientOrTopic: string;
  statusLabel: string;
  plainExplanation: string;
  practicalNextStep: string;
}

export interface FertilizerGuidance {
  isIllustrative: boolean;
  cannotPrescribeRates: boolean;
  rateDisclaimer: string;
  whatResultSuggests: FertilizerGuidanceItem[];
  whatIsStillUnknown: string[];
  whatToCheckLocally: string[];
}

export interface RecommendationResult {
  id: string;
  assessmentId: string;
  farmId: string;
  farmName: string;
  farmRegion: string;
  assessmentMode?: AssessmentMode;
  geoContext?: GeoClimateContext | null;
  status: 'ranked' | 'insufficient_data';
  confidenceLevel: ConfidenceLevel;
  confidenceExplanation: string;
  summary: string;
  dataQualitySummary: {
    measuredCount: number;
    estimatedCount: number;
    unknownCount: number;
    details: { label: string; valueDisplay: string; source: MeasurementSource }[];
  };
  missingDataNotes: string[];
  whySummary: string;
  verifyLocally: string[];
  assumptions: string[];
  rankedCrops: RankedCropItem[];
  fertilizerGuidance: FertilizerGuidance;
  createdAt: string;
  isDemoData?: boolean;
}

export interface SavedAssessmentBundle {
  assessment: SoilAssessmentRecord;
  recommendation: RecommendationResult;
}
