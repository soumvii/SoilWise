import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { buildDemoBundles, DEMO_FARMS, DEMO_USER } from './demoSeed';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import { generateRecommendation } from './recommendationEngine';
import type {
  FarmProfile,
  GeoClimateContext,
  RecommendationResult,
  SavedAssessmentBundle,
  SoilAssessmentInput,
  SoilAssessmentRecord,
  UserProfile,
} from './types';
import { farmProfileSchema, sanitizePlainText, soilAssessmentSchema } from './validation';

const DEMO_STORAGE_KEY = 'soilwise_demo_workspace_v1';

export type WorkspaceMode = 'firebase' | 'demo';

interface DemoWorkspaceState {
  profile: UserProfile;
  farms: FarmProfile[];
  bundles: SavedAssessmentBundle[];
}

function createInitialDemoState(): DemoWorkspaceState {
  return {
    profile: {
      id: DEMO_USER.id,
      email: DEMO_USER.email,
      fullName: DEMO_USER.fullName,
      preferredAreaUnit: 'acres',
      preferredNutrientUnit: 'kg/ha',
      defaultRegion: 'Karnataka, India',
    },
    farms: DEMO_FARMS,
    bundles: buildDemoBundles(),
  };
}

function loadDemoState(): DemoWorkspaceState {
  try {
    const raw = window.localStorage.getItem(DEMO_STORAGE_KEY);
    if (!raw) {
      const initial = createInitialDemoState();
      window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(initial));
      return initial;
    }
    const parsed = JSON.parse(raw) as DemoWorkspaceState;
    if (!Array.isArray(parsed.farms) || !Array.isArray(parsed.bundles)) {
      const initial = createInitialDemoState();
      window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(initial));
      return initial;
    }
    return parsed;
  } catch {
    return createInitialDemoState();
  }
}

function saveDemoState(state: DemoWorkspaceState): void {
  try {
    window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function resetDemoWorkspace(): DemoWorkspaceState {
  const fresh = createInitialDemoState();
  saveDemoState(fresh);
  return fresh;
}

export function clearDemoWorkspaceData(): DemoWorkspaceState {
  const empty: DemoWorkspaceState = {
    profile: {
      id: DEMO_USER.id,
      email: DEMO_USER.email,
      fullName: DEMO_USER.fullName,
      preferredAreaUnit: 'acres',
      preferredNutrientUnit: 'kg/ha',
      defaultRegion: 'Karnataka, India',
    },
    farms: [],
    bundles: [],
  };
  saveDemoState(empty);
  return empty;
}

export function getLocalDemoBackupCounts(): {
  farmsCount: number;
  bundlesCount: number;
} {
  try {
    const raw = window.localStorage.getItem(DEMO_STORAGE_KEY);
    if (!raw) return { farmsCount: 0, bundlesCount: 0 };
    const parsed = JSON.parse(raw) as Partial<DemoWorkspaceState>;
    return {
      farmsCount: Array.isArray(parsed.farms) ? parsed.farms.length : 0,
      bundlesCount: Array.isArray(parsed.bundles) ? parsed.bundles.length : 0,
    };
  } catch {
    return { farmsCount: 0, bundlesCount: 0 };
  }
}

function makeUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `sw-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function sanitizeDocId(rawId: string): string {
  const cleaned = rawId.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 128);
  return cleaned || makeUuid();
}

function timestampToIso(value: unknown, fallbackIso = new Date().toISOString()): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (value && typeof value === 'object' && 'toDate' in value && typeof (value as { toDate: () => Date }).toDate === 'function') {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof value === 'string' && value.trim()) {
    return value;
  }
  return fallbackIso;
}

function normalizeGeoContext(geo?: GeoClimateContext | null): Record<string, unknown> | null {
  if (!geo) return null;
  return {
    latitude: Number(geo.latitude),
    longitude: Number(geo.longitude),
    formattedAddress: sanitizePlainText(geo.formattedAddress || '', 300),
    country: sanitizePlainText(geo.country || '', 120),
    administrativeArea: sanitizePlainText(geo.administrativeArea || '', 120),
    placeId: geo.placeId ? sanitizePlainText(geo.placeId, 200) : null,
    elevationMeters:
      geo.elevationMeters !== null && geo.elevationMeters !== undefined
        ? Number(geo.elevationMeters)
        : null,
    annualRainfallMm:
      geo.annualRainfallMm !== null && geo.annualRainfallMm !== undefined
        ? Number(geo.annualRainfallMm)
        : null,
    meanAnnualTempC:
      geo.meanAnnualTempC !== null && geo.meanAnnualTempC !== undefined
        ? Number(geo.meanAnnualTempC)
        : null,
    warmestMonthTempC:
      geo.warmestMonthTempC !== null && geo.warmestMonthTempC !== undefined
        ? Number(geo.warmestMonthTempC)
        : null,
    coldestMonthTempC:
      geo.coldestMonthTempC !== null && geo.coldestMonthTempC !== undefined
        ? Number(geo.coldestMonthTempC)
        : null,
    driestMonthRainfallMm:
      geo.driestMonthRainfallMm !== null && geo.driestMonthRainfallMm !== undefined
        ? Number(geo.driestMonthRainfallMm)
        : null,
    wettestMonthRainfallMm:
      geo.wettestMonthRainfallMm !== null && geo.wettestMonthRainfallMm !== undefined
        ? Number(geo.wettestMonthRainfallMm)
        : null,
    biome: geo.biome,
    biomeLabel: sanitizePlainText(geo.biomeLabel || '', 120),
    biomeSummary: sanitizePlainText(geo.biomeSummary || '', 500),
    climateZoneNotes: sanitizePlainText(geo.climateZoneNotes || '', 500),
    inferredWaterRegime: geo.inferredWaterRegime,
    climateDataSource: sanitizePlainText(geo.climateDataSource || '', 200),
    resolvedAt: sanitizePlainText(geo.resolvedAt || new Date().toISOString(), 60),
  };
}

function mapFirestoreGeoContext(raw: unknown): GeoClimateContext | null {
  if (!raw || typeof raw !== 'object') return null;
  const g = raw as Record<string, unknown>;
  return {
    latitude: Number(g.latitude ?? 0),
    longitude: Number(g.longitude ?? 0),
    formattedAddress: String(g.formattedAddress ?? ''),
    country: String(g.country ?? ''),
    administrativeArea: String(g.administrativeArea ?? ''),
    placeId: typeof g.placeId === 'string' ? g.placeId : undefined,
    elevationMeters: g.elevationMeters !== null && g.elevationMeters !== undefined ? Number(g.elevationMeters) : null,
    annualRainfallMm: g.annualRainfallMm !== null && g.annualRainfallMm !== undefined ? Number(g.annualRainfallMm) : null,
    meanAnnualTempC: g.meanAnnualTempC !== null && g.meanAnnualTempC !== undefined ? Number(g.meanAnnualTempC) : null,
    warmestMonthTempC: g.warmestMonthTempC !== null && g.warmestMonthTempC !== undefined ? Number(g.warmestMonthTempC) : null,
    coldestMonthTempC: g.coldestMonthTempC !== null && g.coldestMonthTempC !== undefined ? Number(g.coldestMonthTempC) : null,
    driestMonthRainfallMm: g.driestMonthRainfallMm !== null && g.driestMonthRainfallMm !== undefined ? Number(g.driestMonthRainfallMm) : null,
    wettestMonthRainfallMm: g.wettestMonthRainfallMm !== null && g.wettestMonthRainfallMm !== undefined ? Number(g.wettestMonthRainfallMm) : null,
    biome: g.biome as GeoClimateContext['biome'],
    biomeLabel: String(g.biomeLabel ?? ''),
    biomeSummary: String(g.biomeSummary ?? ''),
    climateZoneNotes: String(g.climateZoneNotes ?? ''),
    inferredWaterRegime: g.inferredWaterRegime as GeoClimateContext['inferredWaterRegime'],
    climateDataSource: String(g.climateDataSource ?? ''),
    resolvedAt: String(g.resolvedAt ?? ''),
  };
}

function mapFirestoreFarm(docId: string, data: Record<string, unknown>): FarmProfile {
  return {
    id: String(data.id ?? docId),
    userId: String(data.userId ?? ''),
    name: String(data.name ?? ''),
    countryRegion: String(data.countryRegion ?? ''),
    administrativeArea: String(data.administrativeArea ?? ''),
    locationText: String(data.locationText ?? ''),
    latitude: data.latitude !== null && data.latitude !== undefined ? Number(data.latitude) : null,
    longitude: data.longitude !== null && data.longitude !== undefined ? Number(data.longitude) : null,
    elevationMeters: data.elevationMeters !== null && data.elevationMeters !== undefined ? Number(data.elevationMeters) : null,
    geoContext: mapFirestoreGeoContext(data.geoContext),
    areaValue: data.areaValue !== null && data.areaValue !== undefined ? Number(data.areaValue) : null,
    areaUnit: (data.areaUnit as FarmProfile['areaUnit']) || 'acres',
    soilTexture: (data.soilTexture as FarmProfile['soilTexture']) || 'unknown',
    waterAvailability: (data.waterAvailability as FarmProfile['waterAvailability']) || 'unknown',
    typicalSeason: (data.typicalSeason as FarmProfile['typicalSeason']) || 'unknown',
    previousCrop: String(data.previousCrop ?? ''),
    notes: String(data.notes ?? ''),
    createdAt: timestampToIso(data.createdAt),
    updatedAt: timestampToIso(data.updatedAt),
  };
}

function buildAssessmentDocPayload(
  userId: string,
  assessmentId: string,
  farm: FarmProfile,
  record: SoilAssessmentRecord,
  recommendation: RecommendationResult,
): Record<string, unknown> {
  return {
    id: assessmentId,
    userId,
    farmId: farm.id,
    assessment: {
      id: assessmentId,
      userId,
      farmId: farm.id,
      farmName: sanitizePlainText(record.farmName || farm.name, 120),
      farmRegion: sanitizePlainText(record.farmRegion || farm.countryRegion, 120),
      assessmentMode: record.assessmentMode ?? recommendation.assessmentMode ?? 'full_lab',
      testDate: record.testDate,
      nitrogenValue: record.nitrogenValue,
      nitrogenUnit: record.nitrogenUnit,
      nitrogenSource: record.nitrogenSource,
      phosphorusValue: record.phosphorusValue,
      phosphorusUnit: record.phosphorusUnit,
      phosphorusSource: record.phosphorusSource,
      potassiumValue: record.potassiumValue,
      potassiumUnit: record.potassiumUnit,
      potassiumSource: record.potassiumSource,
      soilPh: record.soilPh,
      phSource: record.phSource,
      soilTexture: record.soilTexture,
      waterAvailability: record.waterAvailability,
      season: record.season,
      previousCrop: sanitizePlainText(record.previousCrop || '', 120),
      notes: sanitizePlainText(record.notes || '', 1200),
      attachmentNote: sanitizePlainText(record.attachmentNote || '', 400),
      attachmentFileName: sanitizePlainText(record.attachmentFileName || '', 200),
      geoContext: normalizeGeoContext(record.geoContext ?? farm.geoContext ?? null),
    },
    recommendation: {
      id: sanitizeDocId(recommendation.id || `rec-${assessmentId}`),
      assessmentId,
      farmId: farm.id,
      farmName: sanitizePlainText(recommendation.farmName || farm.name, 120),
      farmRegion: sanitizePlainText(recommendation.farmRegion || farm.countryRegion, 120),
      assessmentMode: recommendation.assessmentMode ?? 'full_lab',
      geoContext: normalizeGeoContext(recommendation.geoContext ?? farm.geoContext ?? null),
      status: recommendation.status,
      confidenceLevel: recommendation.confidenceLevel,
      confidenceExplanation: sanitizePlainText(recommendation.confidenceExplanation || '', 1000),
      summary: sanitizePlainText(recommendation.summary || '', 1000),
      dataQualitySummary: {
        measuredCount: Number(recommendation.dataQualitySummary?.measuredCount ?? 0),
        estimatedCount: Number(recommendation.dataQualitySummary?.estimatedCount ?? 0),
        unknownCount: Number(recommendation.dataQualitySummary?.unknownCount ?? 0),
        details: (recommendation.dataQualitySummary?.details ?? []).slice(0, 10).map((d) => ({
          label: sanitizePlainText(d.label || '', 100),
          valueDisplay: sanitizePlainText(d.valueDisplay || '', 100),
          source: d.source,
        })),
      },
      missingDataNotes: (recommendation.missingDataNotes ?? [])
        .slice(0, 20)
        .map((n) => sanitizePlainText(n, 400)),
      whySummary: sanitizePlainText(recommendation.whySummary || '', 1000),
      verifyLocally: (recommendation.verifyLocally ?? [])
        .slice(0, 20)
        .map((v) => sanitizePlainText(v, 400)),
      assumptions: (recommendation.assumptions ?? [])
        .slice(0, 20)
        .map((a) => sanitizePlainText(a, 400)),
      rankedCrops: (recommendation.rankedCrops ?? []).slice(0, 15).map((crop) => ({
        ...crop,
        cropSlug: sanitizePlainText(crop.cropSlug || '', 100),
        cropName: sanitizePlainText(crop.cropName || '', 120),
      })),
      fertilizerGuidance: {
        isIllustrative: Boolean(recommendation.fertilizerGuidance?.isIllustrative ?? true),
        cannotPrescribeRates: Boolean(
          recommendation.fertilizerGuidance?.cannotPrescribeRates ?? true,
        ),
        rateDisclaimer: sanitizePlainText(
          recommendation.fertilizerGuidance?.rateDisclaimer || '',
          800,
        ),
        whatResultSuggests: (recommendation.fertilizerGuidance?.whatResultSuggests ?? [])
          .slice(0, 15)
          .map((item) => ({
            nutrientOrTopic: sanitizePlainText(item.nutrientOrTopic || '', 120),
            statusLabel: sanitizePlainText(item.statusLabel || '', 120),
            plainExplanation: sanitizePlainText(item.plainExplanation || '', 500),
            practicalNextStep: sanitizePlainText(item.practicalNextStep || '', 500),
          })),
        whatIsStillUnknown: (recommendation.fertilizerGuidance?.whatIsStillUnknown ?? [])
          .slice(0, 15)
          .map((item) => sanitizePlainText(item, 400)),
        whatToCheckLocally: (recommendation.fertilizerGuidance?.whatToCheckLocally ?? [])
          .slice(0, 15)
          .map((item) => sanitizePlainText(item, 400)),
      },
      isDemoData: false,
    },
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

export async function ensureFirebaseUserProfile(
  userId: string,
  emailHint?: string,
  fullNameHint?: string,
): Promise<UserProfile> {
  const userPath = `users/${userId}`;
  const userRef = doc(db, 'users', userId);
  let snap;
  try {
    snap = await getDoc(userRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  if (snap.exists()) {
    const data = snap.data() as Record<string, unknown>;
    return {
      id: userId,
      email: String(data.email ?? emailHint ?? ''),
      fullName: String(data.fullName ?? fullNameHint ?? 'Farmer'),
      preferredAreaUnit: (data.preferredAreaUnit as UserProfile['preferredAreaUnit']) || 'acres',
      preferredNutrientUnit:
        (data.preferredNutrientUnit as UserProfile['preferredNutrientUnit']) || 'kg/ha',
      defaultRegion: String(data.defaultRegion ?? ''),
    };
  }

  const email = sanitizePlainText(
    auth.currentUser?.email || emailHint || '',
    200,
  );
  const derivedName =
    sanitizePlainText(
      fullNameHint ||
        auth.currentUser?.displayName ||
        (email ? email.split('@')[0] : '') ||
        'Farmer',
      100,
    ) || 'Farmer';

  const newProfileDoc = {
    userId,
    email,
    fullName: derivedName,
    preferredAreaUnit: 'acres' as const,
    preferredNutrientUnit: 'kg/ha' as const,
    defaultRegion: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(userRef, newProfileDoc);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, userPath);
  }

  return {
    id: userId,
    email,
    fullName: derivedName,
    preferredAreaUnit: 'acres',
    preferredNutrientUnit: 'kg/ha',
    defaultRegion: '',
  };
}

// ============================================================================
// Workspace Loaders & Mutations (Firebase Cloud Firestore vs Isolated Demo Mode)
// ============================================================================

export async function fetchWorkspaceData(
  mode: WorkspaceMode,
  userId: string,
  emailHint?: string,
  fullNameHint?: string,
): Promise<{
  profile: UserProfile;
  farms: FarmProfile[];
  bundles: SavedAssessmentBundle[];
}> {
  if (mode === 'demo') {
    const state = loadDemoState();
    return {
      profile: state.profile,
      farms: state.farms,
      bundles: state.bundles,
    };
  }

  const profile = await ensureFirebaseUserProfile(userId, emailHint, fullNameHint);

  const farmsPath = `users/${userId}/farms`;
  const assessmentsPath = `users/${userId}/assessments`;

  let farmsSnap;
  try {
    const farmsQuery = query(
      collection(db, 'users', userId, 'farms'),
      where('userId', '==', userId),
      limit(50),
    );
    farmsSnap = await getDocs(farmsQuery);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, farmsPath);
  }

  let assessSnap;
  try {
    const assessQuery = query(
      collection(db, 'users', userId, 'assessments'),
      where('userId', '==', userId),
      limit(50),
    );
    assessSnap = await getDocs(assessQuery);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, assessmentsPath);
  }

  const farms = farmsSnap.docs
    .map((d) => mapFirestoreFarm(d.id, d.data() as Record<string, unknown>))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  const bundles: SavedAssessmentBundle[] = assessSnap.docs
    .map((d) => {
      const data = d.data() as Record<string, unknown>;
      const createdIso = timestampToIso(data.createdAt);
      const updatedIso = timestampToIso(data.updatedAt, createdIso);
      const rawAssess = (data.assessment ?? {}) as Record<string, unknown>;
      const rawRec = (data.recommendation ?? {}) as Record<string, unknown>;

      const assessment: SoilAssessmentRecord = {
        id: String(rawAssess.id ?? d.id),
        userId: String(rawAssess.userId ?? userId),
        farmId: String(rawAssess.farmId ?? data.farmId ?? ''),
        farmName: String(rawAssess.farmName ?? 'Farm plot'),
        farmRegion: String(rawAssess.farmRegion ?? ''),
        assessmentMode:
          (rawAssess.assessmentMode as SoilAssessmentRecord['assessmentMode']) ||
          'full_lab',
        testDate: String(rawAssess.testDate ?? createdIso.slice(0, 10)),
        nitrogenValue:
          rawAssess.nitrogenValue !== null && rawAssess.nitrogenValue !== undefined
            ? Number(rawAssess.nitrogenValue)
            : null,
        nitrogenUnit:
          (rawAssess.nitrogenUnit as SoilAssessmentRecord['nitrogenUnit']) || 'kg/ha',
        nitrogenSource:
          (rawAssess.nitrogenSource as SoilAssessmentRecord['nitrogenSource']) ||
          'unknown',
        phosphorusValue:
          rawAssess.phosphorusValue !== null && rawAssess.phosphorusValue !== undefined
            ? Number(rawAssess.phosphorusValue)
            : null,
        phosphorusUnit:
          (rawAssess.phosphorusUnit as SoilAssessmentRecord['phosphorusUnit']) || 'kg/ha',
        phosphorusSource:
          (rawAssess.phosphorusSource as SoilAssessmentRecord['phosphorusSource']) ||
          'unknown',
        potassiumValue:
          rawAssess.potassiumValue !== null && rawAssess.potassiumValue !== undefined
            ? Number(rawAssess.potassiumValue)
            : null,
        potassiumUnit:
          (rawAssess.potassiumUnit as SoilAssessmentRecord['potassiumUnit']) || 'kg/ha',
        potassiumSource:
          (rawAssess.potassiumSource as SoilAssessmentRecord['potassiumSource']) ||
          'unknown',
        soilPh:
          rawAssess.soilPh !== null && rawAssess.soilPh !== undefined
            ? Number(rawAssess.soilPh)
            : null,
        phSource:
          (rawAssess.phSource as SoilAssessmentRecord['phSource']) || 'unknown',
        soilTexture:
          (rawAssess.soilTexture as SoilAssessmentRecord['soilTexture']) || 'unknown',
        waterAvailability:
          (rawAssess.waterAvailability as SoilAssessmentRecord['waterAvailability']) ||
          'unknown',
        season: (rawAssess.season as SoilAssessmentRecord['season']) || 'unknown',
        previousCrop: String(rawAssess.previousCrop ?? ''),
        notes: String(rawAssess.notes ?? ''),
        attachmentNote: rawAssess.attachmentNote
          ? String(rawAssess.attachmentNote)
          : undefined,
        attachmentFileName: rawAssess.attachmentFileName
          ? String(rawAssess.attachmentFileName)
          : undefined,
        geoContext: mapFirestoreGeoContext(rawAssess.geoContext),
        createdAt: createdIso,
        updatedAt: updatedIso,
      };

      const recommendation: RecommendationResult = {
        id: String(rawRec.id ?? `rec-${assessment.id}`),
        assessmentId: assessment.id,
        farmId: assessment.farmId,
        farmName: String(rawRec.farmName ?? assessment.farmName ?? 'Farm plot'),
        farmRegion: String(rawRec.farmRegion ?? assessment.farmRegion ?? ''),
        assessmentMode:
          (rawRec.assessmentMode as RecommendationResult['assessmentMode']) ||
          assessment.assessmentMode,
        geoContext: mapFirestoreGeoContext(rawRec.geoContext) ?? assessment.geoContext,
        status:
          (rawRec.status as RecommendationResult['status']) || 'insufficient_data',
        confidenceLevel:
          (rawRec.confidenceLevel as RecommendationResult['confidenceLevel']) ||
          'insufficient',
        confidenceExplanation: String(rawRec.confidenceExplanation ?? ''),
        summary: String(rawRec.summary ?? ''),
        dataQualitySummary:
          (rawRec.dataQualitySummary as RecommendationResult['dataQualitySummary']) || {
            measuredCount: 0,
            estimatedCount: 0,
            unknownCount: 4,
            details: [],
          },
        missingDataNotes: Array.isArray(rawRec.missingDataNotes)
          ? (rawRec.missingDataNotes as string[])
          : [],
        whySummary: String(rawRec.whySummary ?? ''),
        verifyLocally: Array.isArray(rawRec.verifyLocally)
          ? (rawRec.verifyLocally as string[])
          : [],
        assumptions: Array.isArray(rawRec.assumptions)
          ? (rawRec.assumptions as string[])
          : [],
        rankedCrops: Array.isArray(rawRec.rankedCrops)
          ? (rawRec.rankedCrops as RecommendationResult['rankedCrops'])
          : [],
        fertilizerGuidance:
          (rawRec.fertilizerGuidance as RecommendationResult['fertilizerGuidance']) || {
            isIllustrative: true,
            cannotPrescribeRates: true,
            rateDisclaimer: '',
            whatResultSuggests: [],
            whatIsStillUnknown: [],
            whatToCheckLocally: [],
          },
        createdAt: createdIso,
        isDemoData: false,
      };

      return { assessment, recommendation };
    })
    .sort((a, b) => {
      const dateCmp = b.assessment.testDate.localeCompare(a.assessment.testDate);
      if (dateCmp !== 0) return dateCmp;
      return b.assessment.createdAt.localeCompare(a.assessment.createdAt);
    });

  return { profile, farms, bundles };
}

export async function saveFarmProfile(
  mode: WorkspaceMode,
  userId: string,
  input: Omit<FarmProfile, 'id' | 'userId' | 'createdAt' | 'updatedAt'> & { id?: string },
): Promise<FarmProfile> {
  const parsed = farmProfileSchema.parse(input);
  const now = new Date().toISOString();

  if (mode === 'demo') {
    const state = loadDemoState();
    if (input.id) {
      const idx = state.farms.findIndex((f) => f.id === input.id);
      if (idx === -1) throw new Error('Farm not found in demo workspace.');
      const updated: FarmProfile = {
        ...state.farms[idx],
        ...parsed,
        name: sanitizePlainText(parsed.name, 120),
        countryRegion: sanitizePlainText(parsed.countryRegion, 120),
        administrativeArea: sanitizePlainText(parsed.administrativeArea, 120),
        locationText: sanitizePlainText(parsed.locationText, 200),
        previousCrop: sanitizePlainText(parsed.previousCrop, 120),
        notes: sanitizePlainText(parsed.notes, 1000),
        updatedAt: now,
      };
      state.farms[idx] = updated;
      saveDemoState(state);
      return updated;
    }

    const created: FarmProfile = {
      id: makeUuid(),
      userId,
      ...parsed,
      name: sanitizePlainText(parsed.name, 120),
      countryRegion: sanitizePlainText(parsed.countryRegion, 120),
      administrativeArea: sanitizePlainText(parsed.administrativeArea, 120),
      locationText: sanitizePlainText(parsed.locationText, 200),
      previousCrop: sanitizePlainText(parsed.previousCrop, 120),
      notes: sanitizePlainText(parsed.notes, 1000),
      createdAt: now,
      updatedAt: now,
    };
    state.farms = [created, ...state.farms];
    saveDemoState(state);
    return created;
  }

  await ensureFirebaseUserProfile(userId);

  const normalizedFields = {
    name: sanitizePlainText(parsed.name, 120),
    countryRegion: sanitizePlainText(parsed.countryRegion, 120),
    administrativeArea: sanitizePlainText(parsed.administrativeArea, 120),
    locationText: sanitizePlainText(parsed.locationText, 200),
    latitude: parsed.latitude ?? null,
    longitude: parsed.longitude ?? null,
    elevationMeters: parsed.elevationMeters ?? parsed.geoContext?.elevationMeters ?? null,
    geoContext: normalizeGeoContext(parsed.geoContext ?? null),
    areaValue: parsed.areaValue ?? null,
    areaUnit: parsed.areaUnit,
    soilTexture: parsed.soilTexture,
    waterAvailability: parsed.waterAvailability,
    typicalSeason: parsed.typicalSeason,
    previousCrop: sanitizePlainText(parsed.previousCrop, 120),
    notes: sanitizePlainText(parsed.notes, 1000),
  };

  if (input.id) {
    const farmId = sanitizeDocId(input.id);
    const farmPath = `users/${userId}/farms/${farmId}`;
    const farmRef = doc(db, 'users', userId, 'farms', farmId);
    try {
      await updateDoc(farmRef, {
        ...normalizedFields,
        updatedAt: serverTimestamp(),
      });
      const updatedSnap = await getDoc(farmRef);
      if (updatedSnap.exists()) {
        return mapFirestoreFarm(
          updatedSnap.id,
          updatedSnap.data() as Record<string, unknown>,
        );
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, farmPath);
    }
    return {
      id: farmId,
      userId,
      ...parsed,
      ...normalizedFields,
      geoContext: parsed.geoContext ?? null,
      createdAt: now,
      updatedAt: now,
    };
  }

  const farmId = makeUuid();
  const farmPath = `users/${userId}/farms/${farmId}`;
  const farmRef = doc(db, 'users', userId, 'farms', farmId);

  try {
    await setDoc(farmRef, {
      id: farmId,
      userId,
      ...normalizedFields,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, farmPath);
  }

  return {
    id: farmId,
    userId,
    ...parsed,
    ...normalizedFields,
    geoContext: parsed.geoContext ?? null,
    createdAt: now,
    updatedAt: now,
  };
}

export async function deleteFarmProfile(
  mode: WorkspaceMode,
  userId: string,
  farmId: string,
): Promise<void> {
  if (mode === 'demo') {
    const state = loadDemoState();
    state.farms = state.farms.filter((f) => f.id !== farmId);
    state.bundles = state.bundles.filter((b) => b.assessment.farmId !== farmId);
    saveDemoState(state);
    return;
  }

  const cleanFarmId = sanitizeDocId(farmId);
  const farmPath = `users/${userId}/farms/${cleanFarmId}`;
  const assessmentsPath = `users/${userId}/assessments`;

  try {
    const assessSnap = await getDocs(
      query(
        collection(db, 'users', userId, 'assessments'),
        where('userId', '==', userId),
        limit(100),
      ),
    );
    const batch = writeBatch(db);
    for (const d of assessSnap.docs) {
      if ((d.data() as Record<string, unknown>).farmId === cleanFarmId) {
        batch.delete(d.ref);
      }
    }
    batch.delete(doc(db, 'users', userId, 'farms', cleanFarmId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${farmPath} & ${assessmentsPath}`);
  }
}

export async function runAndSaveAssessment(
  mode: WorkspaceMode,
  userId: string,
  farm: FarmProfile,
  input: SoilAssessmentInput,
  attachmentFile?: File | null,
): Promise<SavedAssessmentBundle> {
  const parsed = soilAssessmentSchema.parse(input);
  const now = new Date().toISOString();

  const response = await fetch('/api/recommend', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      farm,
      assessment: parsed,
      isDemo: mode === 'demo',
    }),
  });

  if (!response.ok) {
    const errPayload = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(errPayload.error || 'Failed to compute soil recommendation.');
  }

  const { recommendation: serverRec } = (await response.json()) as {
    recommendation: RecommendationResult;
  };

  const assessmentId = makeUuid();
  const record: SoilAssessmentRecord = {
    ...parsed,
    id: assessmentId,
    userId,
    farmName: farm.name,
    farmRegion: farm.countryRegion,
    previousCrop: sanitizePlainText(parsed.previousCrop, 120),
    notes: sanitizePlainText(parsed.notes, 1200),
    attachmentNote: parsed.attachmentNote
      ? sanitizePlainText(parsed.attachmentNote, 400)
      : undefined,
    attachmentFileName: attachmentFile?.name
      ? sanitizePlainText(attachmentFile.name, 200)
      : parsed.attachmentFileName
        ? sanitizePlainText(parsed.attachmentFileName, 200)
        : undefined,
    createdAt: now,
    updatedAt: now,
  };

  const finalRec: RecommendationResult = {
    ...serverRec,
    id: `rec-${assessmentId}`,
    assessmentId,
    isDemoData: mode === 'demo',
  };

  if (mode === 'demo') {
    const state = loadDemoState();
    state.bundles = [{ assessment: record, recommendation: finalRec }, ...state.bundles];
    saveDemoState(state);
    return { assessment: record, recommendation: finalRec };
  }

  await ensureFirebaseUserProfile(userId);

  const assessmentPath = `users/${userId}/assessments/${assessmentId}`;
  const assessmentRef = doc(db, 'users', userId, 'assessments', assessmentId);
  const bundleDoc = buildAssessmentDocPayload(
    userId,
    assessmentId,
    farm,
    record,
    finalRec,
  );

  try {
    await setDoc(assessmentRef, bundleDoc);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, assessmentPath);
  }

  return { assessment: record, recommendation: finalRec };
}

export async function deleteAssessmentBundle(
  mode: WorkspaceMode,
  userId: string,
  assessmentId: string,
): Promise<void> {
  if (mode === 'demo') {
    const state = loadDemoState();
    state.bundles = state.bundles.filter((b) => b.assessment.id !== assessmentId);
    saveDemoState(state);
    return;
  }

  const cleanId = sanitizeDocId(assessmentId);
  const path = `users/${userId}/assessments/${cleanId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'assessments', cleanId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveUserProfile(
  mode: WorkspaceMode,
  userId: string,
  updates: Partial<UserProfile>,
): Promise<UserProfile> {
  if (mode === 'demo') {
    const state = loadDemoState();
    state.profile = { ...state.profile, ...updates };
    saveDemoState(state);
    return state.profile;
  }

  const existing = await ensureFirebaseUserProfile(userId, updates.email, updates.fullName);
  const merged: UserProfile = {
    id: userId,
    email: existing.email || updates.email || '',
    fullName:
      sanitizePlainText(updates.fullName ?? existing.fullName ?? 'Farmer', 100) ||
      'Farmer',
    preferredAreaUnit: updates.preferredAreaUnit ?? existing.preferredAreaUnit ?? 'acres',
    preferredNutrientUnit:
      updates.preferredNutrientUnit ?? existing.preferredNutrientUnit ?? 'kg/ha',
    defaultRegion: sanitizePlainText(
      updates.defaultRegion ?? existing.defaultRegion ?? '',
      120,
    ),
  };

  const userPath = `users/${userId}`;
  try {
    await updateDoc(doc(db, 'users', userId), {
      fullName: merged.fullName,
      preferredAreaUnit: merged.preferredAreaUnit,
      preferredNutrientUnit: merged.preferredNutrientUnit,
      defaultRegion: merged.defaultRegion,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }

  return merged;
}

export async function backupLocalWorkspaceToFirebase(
  userId: string,
  emailHint?: string,
  fullNameHint?: string,
): Promise<{
  backedUpFarms: number;
  backedUpAssessments: number;
  skippedExisting: number;
}> {
  const localState = loadDemoState();
  await ensureFirebaseUserProfile(userId, emailHint, fullNameHint);

  let existingFarmIds = new Set<string>();
  let existingAssessIds = new Set<string>();

  try {
    const [farmsSnap, assessSnap] = await Promise.all([
      getDocs(
        query(
          collection(db, 'users', userId, 'farms'),
          where('userId', '==', userId),
          limit(100),
        ),
      ),
      getDocs(
        query(
          collection(db, 'users', userId, 'assessments'),
          where('userId', '==', userId),
          limit(100),
        ),
      ),
    ]);
    existingFarmIds = new Set(farmsSnap.docs.map((d) => d.id));
    existingAssessIds = new Set(assessSnap.docs.map((d) => d.id));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `users/${userId}/backup-check`);
  }

  let backedUpFarms = 0;
  let backedUpAssessments = 0;
  let skippedExisting = 0;
  const farmById = new Map<string, FarmProfile>();

  for (const farm of localState.farms) {
    const cleanFarmId = sanitizeDocId(farm.id);
    const normalizedFarm: FarmProfile = {
      ...farm,
      id: cleanFarmId,
      userId,
    };
    farmById.set(cleanFarmId, normalizedFarm);

    if (existingFarmIds.has(cleanFarmId)) {
      skippedExisting += 1;
      continue;
    }

    const parsed = farmProfileSchema.safeParse(normalizedFarm);
    if (!parsed.success) continue;

    const farmPath = `users/${userId}/farms/${cleanFarmId}`;
    try {
      await setDoc(doc(db, 'users', userId, 'farms', cleanFarmId), {
        id: cleanFarmId,
        userId,
        name: sanitizePlainText(parsed.data.name, 120),
        countryRegion: sanitizePlainText(parsed.data.countryRegion, 120),
        administrativeArea: sanitizePlainText(parsed.data.administrativeArea, 120),
        locationText: sanitizePlainText(parsed.data.locationText, 200),
        latitude: parsed.data.latitude ?? null,
        longitude: parsed.data.longitude ?? null,
        elevationMeters:
          parsed.data.elevationMeters ?? parsed.data.geoContext?.elevationMeters ?? null,
        geoContext: normalizeGeoContext(parsed.data.geoContext ?? null),
        areaValue: parsed.data.areaValue ?? null,
        areaUnit: parsed.data.areaUnit,
        soilTexture: parsed.data.soilTexture,
        waterAvailability: parsed.data.waterAvailability,
        typicalSeason: parsed.data.typicalSeason,
        previousCrop: sanitizePlainText(parsed.data.previousCrop, 120),
        notes: sanitizePlainText(parsed.data.notes, 1000),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      existingFarmIds.add(cleanFarmId);
      backedUpFarms += 1;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, farmPath);
    }
  }

  for (const bundle of localState.bundles) {
    const cleanAssessId = sanitizeDocId(bundle.assessment.id);
    const cleanFarmId = sanitizeDocId(bundle.assessment.farmId);

    if (existingAssessIds.has(cleanAssessId)) {
      skippedExisting += 1;
      continue;
    }
    if (!existingFarmIds.has(cleanFarmId)) {
      continue;
    }

    const parentFarm =
      farmById.get(cleanFarmId) ??
      ({
        id: cleanFarmId,
        userId,
        name: bundle.assessment.farmName || 'Farm plot',
        countryRegion: bundle.assessment.farmRegion || 'Unknown region',
        administrativeArea: '',
        locationText: '',
        latitude: null,
        longitude: null,
        areaValue: null,
        areaUnit: 'acres',
        soilTexture: bundle.assessment.soilTexture,
        waterAvailability: bundle.assessment.waterAvailability,
        typicalSeason: bundle.assessment.season,
        previousCrop: bundle.assessment.previousCrop,
        notes: '',
        createdAt: bundle.assessment.createdAt,
        updatedAt: bundle.assessment.updatedAt,
      } satisfies FarmProfile);

    const normalizedRecord: SoilAssessmentRecord = {
      ...bundle.assessment,
      id: cleanAssessId,
      userId,
      farmId: cleanFarmId,
    };

    const normalizedRec: RecommendationResult = {
      ...bundle.recommendation,
      id: sanitizeDocId(bundle.recommendation.id || `rec-${cleanAssessId}`),
      assessmentId: cleanAssessId,
      farmId: cleanFarmId,
      isDemoData: false,
    };

    const assessPath = `users/${userId}/assessments/${cleanAssessId}`;
    try {
      await setDoc(
        doc(db, 'users', userId, 'assessments', cleanAssessId),
        buildAssessmentDocPayload(
          userId,
          cleanAssessId,
          parentFarm,
          normalizedRecord,
          normalizedRec,
        ),
      );
      existingAssessIds.add(cleanAssessId);
      backedUpAssessments += 1;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, assessPath);
    }
  }

  return { backedUpFarms, backedUpAssessments, skippedExisting };
}

export function buildWorkspaceBackupJson(
  profile: UserProfile,
  farms: FarmProfile[],
  bundles: SavedAssessmentBundle[],
  mode: WorkspaceMode,
): string {
  return JSON.stringify(
    {
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      source: mode === 'firebase' ? 'firebase-firestore' : 'local-demo-browser',
      profile: {
        fullName: profile.fullName,
        preferredAreaUnit: profile.preferredAreaUnit,
        preferredNutrientUnit: profile.preferredNutrientUnit,
        defaultRegion: profile.defaultRegion,
      },
      farms,
      assessments: bundles,
    },
    null,
    2,
  );
}
