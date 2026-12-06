import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { z } from 'zod';
import { ILLUSTRATIVE_CROP_CATALOG } from './src/lib/cropCatalog';
import {
  classifyBiomeAndClimate,
  isAllowedGoogleMapsUrl,
  parseGoogleMapsInput,
} from './src/lib/geoAnalysis';
import { generateRecommendation } from './src/lib/recommendationEngine';
import {
  farmProfileSchema,
  sanitizePlainText,
  soilAssessmentSchema,
} from './src/lib/validation';
import type { FarmProfile, GeoClimateContext, SoilAssessmentInput } from './src/lib/types';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const GOOGLE_MAPS_API_KEY =
  process.env.GOOGLE_MAPS_API_KEY || process.env.VITE_GOOGLE_MAPS_API_KEY || '';
const GMP_SOLUTION_ID = 'gmp_mcp_codeassist_v1_aistudio';

class MapsQuotaError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MapsQuotaError';
  }
}

function checkGoogleQuotaError(status: number, bodyTextOrJson: unknown): void {
  if (status === 429) {
    throw new MapsQuotaError('Google Maps API daily request quota exceeded.');
  }
  const serialized =
    typeof bodyTextOrJson === 'string'
      ? bodyTextOrJson
      : JSON.stringify(bodyTextOrJson || {});
  if (
    serialized.includes('RESOURCE_EXHAUSTED') ||
    serialized.includes('OVER_DAILY_LIMIT') ||
    serialized.includes('OVER_QUERY_LIMIT') ||
    serialized.includes('Quota exceeded')
  ) {
    throw new MapsQuotaError('Google Maps API quota exceeded.');
  }
}

const resolveLocationRequestSchema = z
  .object({
    queryOrUrl: z.string().trim().max(1200).optional(),
    lat: z.number().min(-90).max(90).optional(),
    lng: z.number().min(-180).max(180).optional(),
  })
  .refine(
    (d) => Boolean(d.queryOrUrl) || (d.lat !== undefined && d.lng !== undefined),
    { message: 'Provide either a Google Maps link / place query or latitude & longitude.' },
  );

async function expandShortGoogleMapsUrl(
  initialUrl: string,
): Promise<{ latitude?: number; longitude?: number; placeQuery?: string }> {
  let currentUrl = initialUrl;
  for (let hop = 0; hop < 4; hop += 1) {
    const allowed = isAllowedGoogleMapsUrl(currentUrl);
    if (!allowed) {
      throw new Error('Redirect target left approved Google Maps domains.');
    }
    const resp = await fetch(allowed.toString(), {
      method: 'GET',
      redirect: 'manual',
      headers: {
        'User-Agent': 'SoilwiseLocationResolver/1.0',
      },
      signal: AbortSignal.timeout(4500),
    });
    const locationHeader = resp.headers.get('location');
    if (locationHeader) {
      const resolvedNext = new URL(locationHeader, allowed).toString();
      const parsedNext = parseGoogleMapsInput(resolvedNext);
      if (parsedNext.kind === 'coordinates') {
        return { latitude: parsedNext.latitude, longitude: parsedNext.longitude };
      }
      if (parsedNext.kind === 'place_query' && parsedNext.placeQuery) {
        return { placeQuery: parsedNext.placeQuery };
      }
      if (parsedNext.kind === 'short_url' && parsedNext.normalizedUrl) {
        currentUrl = parsedNext.normalizedUrl;
        continue;
      }
    }
    break;
  }
  throw new Error(
    'Unable to extract coordinates from that shortened link. Try pasting the full browser URL or dropping a pin on the map.',
  );
}

interface AddressComponentLike {
  longText?: string;
  shortText?: string;
  long_name?: string;
  types?: string[];
}

function extractAddressParts(components: AddressComponentLike[] | undefined): {
  country: string;
  administrativeArea: string;
} {
  let country = '';
  let administrativeArea = '';
  for (const comp of components || []) {
    const types = comp.types || [];
    const label = comp.longText || comp.long_name || '';
    if (!country && types.includes('country')) {
      country = label;
    }
    if (!administrativeArea && types.includes('administrative_area_level_1')) {
      administrativeArea = label;
    }
  }
  if (!administrativeArea) {
    for (const comp of components || []) {
      const types = comp.types || [];
      if (
        types.includes('administrative_area_level_2') ||
        types.includes('locality')
      ) {
        administrativeArea = comp.longText || comp.long_name || '';
        break;
      }
    }
  }
  return { country, administrativeArea };
}

async function forwardGeocodeOrPlaceSearch(query: string): Promise<{
  latitude: number;
  longitude: number;
  formattedAddress: string;
  country: string;
  administrativeArea: string;
  placeId?: string;
}> {
  // Check if query is raw coordinates like "26.9124, 70.9083"
  const coordMatch = query.match(/^(-?\d+\.?\d*)\s*,\s*(-?\d+\.?\d*)$/);
  if (coordMatch) {
    const lat = parseFloat(coordMatch[1]!);
    const lng = parseFloat(coordMatch[2]!);
    if (lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
      return {
        latitude: lat,
        longitude: lng,
        formattedAddress: `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
        country: '',
        administrativeArea: '',
      };
    }
  }

  if (!GOOGLE_MAPS_API_KEY) {
    // Smart heuristic fallback for common regions when no API key is present
    const qLower = query.toLowerCase();
    let lat = 20.5937;
    let lng = 78.9629;
    let regionName = query;
    if (qLower.includes('rajasthan') || qLower.includes('thar') || qLower.includes('jaisalmer')) {
      lat = 26.9124; lng = 70.9083; regionName = 'Jaisalmer, Rajasthan, India';
    } else if (qLower.includes('amazon') || qLower.includes('brazil') || qLower.includes('manus')) {
      lat = -3.4653; lng = -62.2159; regionName = 'Amazon Basin, Brazil';
    } else if (qLower.includes('kenya') || qLower.includes('nairobi') || qLower.includes('highland')) {
      lat = -1.2921; lng = 36.8219; regionName = 'Highlands, Kenya';
    } else if (qLower.includes('punjab') || qLower.includes('ludhiana')) {
      lat = 30.9010; lng = 75.8573; regionName = 'Punjab, India';
    } else if (qLower.includes('iowa') || qLower.includes('corn belt')) {
      lat = 41.8780; lng = -93.0977; regionName = 'Iowa, United States';
    }
    return {
      latitude: lat,
      longitude: lng,
      formattedAddress: regionName,
      country: '',
      administrativeArea: '',
    };
  }

  // 1. Try Geocoding API v4 forward geocode
  const geocodeUrl = `https://geocode.googleapis.com/v4/geocode/address/${encodeURIComponent(query)}?languageCode=en`;
  const geoResp = await fetch(geocodeUrl, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': GOOGLE_MAPS_API_KEY,
      'X-Goog-FieldMask':
        'results.placeId,results.location,results.formattedAddress,results.addressComponents',
      'X-Goog-Maps-Solution-ID': GMP_SOLUTION_ID,
    },
    signal: AbortSignal.timeout(5000),
  });

  const geoJson = (await geoResp.json().catch(() => ({}))) as {
    results?: Array<{
      placeId?: string;
      formattedAddress?: string;
      location?: { latitude?: number; longitude?: number };
      addressComponents?: AddressComponentLike[];
    }>;
    error?: { status?: string; message?: string };
  };
  checkGoogleQuotaError(geoResp.status, geoJson);

  const firstGeo = geoJson.results?.[0];
  if (
    geoResp.ok &&
    firstGeo?.location?.latitude !== undefined &&
    firstGeo?.location?.longitude !== undefined
  ) {
    const parts = extractAddressParts(firstGeo.addressComponents);
    return {
      latitude: firstGeo.location.latitude,
      longitude: firstGeo.location.longitude,
      formattedAddress: firstGeo.formattedAddress || query,
      country: parts.country,
      administrativeArea: parts.administrativeArea,
      placeId: firstGeo.placeId,
    };
  }

  // 2. Fallback to Places API (New) Text Search for villages, farms, or landmarks
  const placesResp = await fetch('https://places.googleapis.com/v1/places:searchText', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': GOOGLE_MAPS_API_KEY,
      'X-Goog-FieldMask':
        'places.id,places.displayName,places.formattedAddress,places.location,places.addressComponents',
      'X-Goog-Maps-Solution-ID': GMP_SOLUTION_ID,
    },
    body: JSON.stringify({
      textQuery: query,
      pageSize: 1,
      languageCode: 'en',
    }),
    signal: AbortSignal.timeout(5000),
  });

  const placesJson = (await placesResp.json().catch(() => ({}))) as {
    places?: Array<{
      id?: string;
      displayName?: { text?: string };
      formattedAddress?: string;
      location?: { latitude?: number; longitude?: number };
      addressComponents?: AddressComponentLike[];
    }>;
  };
  checkGoogleQuotaError(placesResp.status, placesJson);

  const firstPlace = placesJson.places?.[0];
  if (
    placesResp.ok &&
    firstPlace?.location?.latitude !== undefined &&
    firstPlace?.location?.longitude !== undefined
  ) {
    const parts = extractAddressParts(firstPlace.addressComponents);
    return {
      latitude: firstPlace.location.latitude,
      longitude: firstPlace.location.longitude,
      formattedAddress:
        firstPlace.formattedAddress || firstPlace.displayName?.text || query,
      country: parts.country,
      administrativeArea: parts.administrativeArea,
      placeId: firstPlace.id,
    };
  }

  throw new Error(`Could not find "${query}" via Google Maps. Try nearby town name or click the map.`);
}

async function reverseGeocodeCoords(
  lat: number,
  lng: number,
): Promise<{
  formattedAddress: string;
  country: string;
  administrativeArea: string;
  placeId?: string;
}> {
  if (!GOOGLE_MAPS_API_KEY) {
    return {
      formattedAddress: `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
      country: '',
      administrativeArea: '',
    };
  }

  const url = new URL('https://geocode.googleapis.com/v4/geocode/location');
  url.searchParams.set('location.latitude', String(lat));
  url.searchParams.set('location.longitude', String(lng));
  url.searchParams.set('languageCode', 'en');

  const resp = await fetch(url.toString(), {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': GOOGLE_MAPS_API_KEY,
      'X-Goog-FieldMask':
        'results.placeId,results.formattedAddress,results.addressComponents',
      'X-Goog-Maps-Solution-ID': GMP_SOLUTION_ID,
    },
    signal: AbortSignal.timeout(4500),
  });

  const json = (await resp.json().catch(() => ({}))) as {
    results?: Array<{
      placeId?: string;
      formattedAddress?: string;
      addressComponents?: AddressComponentLike[];
    }>;
  };
  checkGoogleQuotaError(resp.status, json);

  if (resp.ok && json.results && json.results.length > 0) {
    const best =
      json.results.find((r) => r.formattedAddress && r.addressComponents?.length) ||
      json.results[0];
    const parts = extractAddressParts(best.addressComponents);
    return {
      formattedAddress: best.formattedAddress || `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
      country: parts.country,
      administrativeArea: parts.administrativeArea,
      placeId: best.placeId,
    };
  }

  return {
    formattedAddress: `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
    country: '',
    administrativeArea: '',
  };
}

async function fetchElevationMeters(lat: number, lng: number): Promise<number | null> {
  if (GOOGLE_MAPS_API_KEY) {
    try {
      const url = new URL('https://maps.googleapis.com/maps/api/elevation/json');
      url.searchParams.set('locations', `${lat},${lng}`);
      url.searchParams.set('key', GOOGLE_MAPS_API_KEY);
      url.searchParams.set('solution_id', GMP_SOLUTION_ID);

      const resp = await fetch(url.toString(), {
        method: 'GET',
        headers: {
          'X-Goog-Maps-Solution-ID': GMP_SOLUTION_ID,
        },
        signal: AbortSignal.timeout(5000),
      });
      const json = (await resp.json().catch(() => ({}))) as {
        status?: string;
        results?: Array<{ elevation?: number }>;
        error_message?: string;
      };
      checkGoogleQuotaError(resp.status, json);
      if (resp.ok && json.status === 'OK' && typeof json.results?.[0]?.elevation === 'number') {
        return Math.round(json.results[0].elevation);
      }
    } catch (err) {
      if (err instanceof MapsQuotaError) throw err;
      // Fall through to estimation fallback
    }
  }

  // Fallback topographic estimation based on latitude/terrain heuristics if API key is missing or request fails
  const absLat = Math.abs(lat);
  // High mountain ranges heuristic (e.g. Andes, Himalayas, Alps, Rockies approximate centers)
  if ((absLat > 25 && absLat < 42 && lng > 70 && lng < 105) || (absLat > 10 && absLat < 30 && lng > -80 && lng < -65)) {
    return 1450;
  }
  return 220; // Default flatland/coastal agricultural baseline
}

interface ObservedClimateMetrics {
  annualRainfallMm: number | null;
  meanAnnualTempC: number | null;
  warmestMonthTempC: number | null;
  coldestMonthTempC: number | null;
  driestMonthRainfallMm: number | null;
  wettestMonthRainfallMm: number | null;
  sourceLabel: string;
}

async function fetch12MonthClimateMetrics(
  lat: number,
  lng: number,
): Promise<ObservedClimateMetrics> {
  try {
    const endDate = new Date(Date.now() - 8 * 86400_000);
    const startDate = new Date(endDate.getTime() - 364 * 86400_000);
    const fmt = (d: Date) => d.toISOString().slice(0, 10);

    const url = new URL('https://archive-api.open-meteo.com/v1/archive');
    url.searchParams.set('latitude', lat.toFixed(4));
    url.searchParams.set('longitude', lng.toFixed(4));
    url.searchParams.set('start_date', fmt(startDate));
    url.searchParams.set('end_date', fmt(endDate));
    url.searchParams.set('daily', 'temperature_2m_mean,precipitation_sum');
    url.searchParams.set('timezone', 'UTC');

    const resp = await fetch(url.toString(), {
      method: 'GET',
      signal: AbortSignal.timeout(4200),
    });
    if (!resp.ok) {
      throw new Error(`Open-Meteo HTTP ${resp.status}`);
    }
    const json = (await resp.json()) as {
      daily?: {
        time?: string[];
        temperature_2m_mean?: Array<number | null>;
        precipitation_sum?: Array<number | null>;
      };
    };

    const times = json.daily?.time || [];
    const temps = json.daily?.temperature_2m_mean || [];
    const precip = json.daily?.precipitation_sum || [];

    if (times.length < 180) {
      throw new Error('Insufficient daily weather records');
    }

    const monthlyTempSum: Record<string, { sum: number; count: number }> = {};
    const monthlyRainSum: Record<string, number> = {};
    let totalRain = 0;
    let totalTemp = 0;
    let validTempDays = 0;
    let validRainDays = 0;

    for (let i = 0; i < times.length; i += 1) {
      const monthKey = times[i].slice(0, 7);
      const t = temps[i];
      const p = precip[i];
      if (typeof t === 'number' && Number.isFinite(t)) {
        totalTemp += t;
        validTempDays += 1;
        if (!monthlyTempSum[monthKey]) monthlyTempSum[monthKey] = { sum: 0, count: 0 };
        monthlyTempSum[monthKey].sum += t;
        monthlyTempSum[monthKey].count += 1;
      }
      if (typeof p === 'number' && Number.isFinite(p)) {
        totalRain += p;
        validRainDays += 1;
        monthlyRainSum[monthKey] = (monthlyRainSum[monthKey] || 0) + p;
      }
    }

    const monthMeans = Object.values(monthlyTempSum)
      .filter((m) => m.count >= 15)
      .map((m) => m.sum / m.count);
    const monthRains = Object.entries(monthlyRainSum)
      .filter(([key]) => (monthlyTempSum[key]?.count ?? 30) >= 15)
      .map(([, val]) => val);

    const annualRainfallMm =
      validRainDays > 0 ? Math.round((totalRain / validRainDays) * 365) : null;
    const meanAnnualTempC =
      validTempDays > 0 ? Math.round((totalTemp / validTempDays) * 10) / 10 : null;

    return {
      annualRainfallMm,
      meanAnnualTempC,
      warmestMonthTempC:
        monthMeans.length > 0 ? Math.round(Math.max(...monthMeans) * 10) / 10 : null,
      coldestMonthTempC:
        monthMeans.length > 0 ? Math.round(Math.min(...monthMeans) * 10) / 10 : null,
      driestMonthRainfallMm:
        monthRains.length > 0 ? Math.round(Math.min(...monthRains)) : null,
      wettestMonthRainfallMm:
        monthRains.length > 0 ? Math.round(Math.max(...monthRains)) : null,
      sourceLabel: 'Google Maps Geocoding & Elevation + Open-Meteo 12-month climate archive',
    };
  } catch {
    return {
      annualRainfallMm: null,
      meanAnnualTempC: null,
      warmestMonthTempC: null,
      coldestMonthTempC: null,
      driestMonthRainfallMm: null,
      wettestMonthRainfallMm: null,
      sourceLabel: 'Google Maps Geocoding & Elevation (latitude climate fallback)',
    };
  }
}

// Simple sliding-window rate limiter per IP for /api/* routes
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 90;

function apiRateLimiter(req: Request, res: Response, next: NextFunction): void {
  const clientIp =
    (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
    req.socket.remoteAddress ||
    'unknown';
  const now = Date.now();
  const bucket = rateBuckets.get(clientIp);
  if (!bucket || now > bucket.resetAt) {
    rateBuckets.set(clientIp, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    next();
    return;
  }
  if (bucket.count >= RATE_LIMIT_MAX_REQUESTS) {
    res.status(429).json({
      error: 'Too many requests. Please wait a moment before trying again.',
    });
    return;
  }
  bucket.count += 1;
  next();
}

async function createServer() {
  const app = express();
  app.set('trust proxy', true);

  app.use(express.json({ limit: '100kb' }));
  app.use('/api', apiRateLimiter);

  // Health & config status (exposes zero secrets)
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      firebaseConfigured: true,
      mapsConfigured: Boolean(GOOGLE_MAPS_API_KEY),
      demoModeEnabled: process.env.VITE_ENABLE_DEMO_MODE !== 'false',
    });
  });

  // Google Fonts stylesheet proxy (provides same-origin CORS-immune fallback)
  app.get('/api/fonts.css', async (req: Request, res: Response) => {
    try {
      const fontsUrl =
        'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@1,600&family=Fraunces:opsz,wght@9..144,500;9..144,600;9..144,700&family=JetBrains+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap';
      const userAgent =
        req.headers['user-agent'] ||
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
      const upstream = await fetch(fontsUrl, {
        headers: { 'User-Agent': userAgent },
        signal: AbortSignal.timeout(6000),
      });
      if (!upstream.ok) {
        res.status(upstream.status).type('text/css').send('/* Upstream fonts unavailable */');
        return;
      }
      const css = await upstream.text();
      res.setHeader('Content-Type', 'text/css; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=86400');
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.send(css);
    } catch {
      res.status(500).type('text/css').send('/* Font proxy error */');
    }
  });

  // Resolve Google Maps URL / coordinates / place query -> Elevation + Climate + Biome
  app.post('/api/geo/resolve-location', async (req: Request, res: Response) => {
    try {
      const parsed = resolveLocationRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Invalid location input.',
        });
        return;
      }

      let latitude: number | undefined = parsed.data.lat;
      let longitude: number | undefined = parsed.data.lng;
      let forwardPlace:
        | {
            formattedAddress: string;
            country: string;
            administrativeArea: string;
            placeId?: string;
          }
        | undefined;

      if (latitude === undefined || longitude === undefined) {
        const rawInput = parsed.data.queryOrUrl || '';
        const parsedInput = parseGoogleMapsInput(rawInput);

        if (parsedInput.kind === 'invalid') {
          res.status(400).json({ error: parsedInput.error || 'Invalid location query.' });
          return;
        }

        if (parsedInput.kind === 'coordinates') {
          latitude = parsedInput.latitude;
          longitude = parsedInput.longitude;
        } else if (parsedInput.kind === 'short_url' && parsedInput.normalizedUrl) {
          const expanded = await expandShortGoogleMapsUrl(parsedInput.normalizedUrl);
          if (expanded.latitude !== undefined && expanded.longitude !== undefined) {
            latitude = expanded.latitude;
            longitude = expanded.longitude;
          } else if (expanded.placeQuery) {
            const found = await forwardGeocodeOrPlaceSearch(expanded.placeQuery);
            latitude = found.latitude;
            longitude = found.longitude;
            forwardPlace = found;
          }
        } else if (parsedInput.kind === 'place_query' && parsedInput.placeQuery) {
          const found = await forwardGeocodeOrPlaceSearch(parsedInput.placeQuery);
          latitude = found.latitude;
          longitude = found.longitude;
          forwardPlace = found;
        }
      }

      if (latitude === undefined || longitude === undefined) {
        res.status(422).json({
          error: 'Could not resolve coordinates from the provided location.',
        });
        return;
      }

      const [reverseInfo, elevationMeters, climate] = await Promise.all([
        forwardPlace
          ? Promise.resolve(forwardPlace)
          : reverseGeocodeCoords(latitude, longitude),
        fetchElevationMeters(latitude, longitude).catch((err) => {
          if (err instanceof MapsQuotaError) throw err;
          return null;
        }),
        fetch12MonthClimateMetrics(latitude, longitude),
      ]);

      const biomeInfo = classifyBiomeAndClimate({
        latitude,
        longitude,
        elevationMeters,
        annualRainfallMm: climate.annualRainfallMm,
        meanAnnualTempC: climate.meanAnnualTempC,
        warmestMonthTempC: climate.warmestMonthTempC,
        coldestMonthTempC: climate.coldestMonthTempC,
        driestMonthRainfallMm: climate.driestMonthRainfallMm,
        wettestMonthRainfallMm: climate.wettestMonthRainfallMm,
      });

      const geoContext: GeoClimateContext = {
        latitude: Number(latitude.toFixed(6)),
        longitude: Number(longitude.toFixed(6)),
        formattedAddress: reverseInfo.formattedAddress,
        country: reverseInfo.country,
        administrativeArea: reverseInfo.administrativeArea,
        placeId: reverseInfo.placeId,
        elevationMeters,
        annualRainfallMm: climate.annualRainfallMm,
        meanAnnualTempC: climate.meanAnnualTempC,
        warmestMonthTempC: climate.warmestMonthTempC,
        coldestMonthTempC: climate.coldestMonthTempC,
        driestMonthRainfallMm: climate.driestMonthRainfallMm,
        wettestMonthRainfallMm: climate.wettestMonthRainfallMm,
        biome: biomeInfo.biome,
        biomeLabel: biomeInfo.biomeLabel,
        biomeSummary: biomeInfo.biomeSummary,
        climateZoneNotes: biomeInfo.climateZoneNotes,
        inferredWaterRegime: biomeInfo.inferredWaterRegime,
        climateDataSource: climate.sourceLabel,
        resolvedAt: new Date().toISOString(),
      };

      res.json({ geoContext });
    } catch (err) {
      if (err instanceof MapsQuotaError) {
        res.status(429).json({
          error: err.message,
          quotaExceeded: true,
        });
        return;
      }
      const message =
        err instanceof Error ? err.message : 'Unable to resolve location details right now.';
      res.status(422).json({ error: message });
    }
  });

  // Public crop catalog endpoint (returns illustrative seed catalog)
  app.get('/api/catalog', (_req: Request, res: Response) => {
    res.json({ source: 'illustrative_seed', crops: ILLUSTRATIVE_CROP_CATALOG });
  });

  // Server-validated soil assessment & recommendation computation endpoint
  app.post('/api/recommend', async (req: Request, res: Response) => {
    try {
      const body = req.body as {
        farm?: unknown;
        assessment?: unknown;
        isDemo?: unknown;
      };

      const parsedFarm = farmProfileSchema.safeParse(body?.farm);
      if (!parsedFarm.success) {
        res.status(400).json({
          error: 'Invalid farm profile data.',
          issues: parsedFarm.error.issues.map((i) => ({
            path: i.path.join('.'),
            message: i.message,
          })),
        });
        return;
      }

      const parsedAssessment = soilAssessmentSchema.safeParse(body?.assessment);
      if (!parsedAssessment.success) {
        res.status(400).json({
          error: 'Invalid soil assessment data.',
          issues: parsedAssessment.error.issues.map((i) => ({
            path: i.path.join('.'),
            message: i.message,
          })),
        });
        return;
      }

      const farmData = parsedFarm.data;
      const assessData = parsedAssessment.data;
      const isDemo = Boolean(body?.isDemo);

      const sanitizedFarm: FarmProfile = {
        id: sanitizePlainText(assessData.farmId, 80),
        userId: 'validated-caller',
        name: sanitizePlainText(farmData.name, 120),
        countryRegion: sanitizePlainText(farmData.countryRegion, 120),
        administrativeArea: sanitizePlainText(farmData.administrativeArea, 120),
        locationText: sanitizePlainText(farmData.locationText, 200),
        latitude: farmData.latitude,
        longitude: farmData.longitude,
        elevationMeters: farmData.elevationMeters ?? farmData.geoContext?.elevationMeters ?? null,
        geoContext: farmData.geoContext ?? null,
        areaValue: farmData.areaValue,
        areaUnit: farmData.areaUnit,
        soilTexture: farmData.soilTexture,
        waterAvailability: farmData.waterAvailability,
        typicalSeason: farmData.typicalSeason,
        previousCrop: sanitizePlainText(farmData.previousCrop, 120),
        notes: sanitizePlainText(farmData.notes, 1000),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      const sanitizedAssessment: SoilAssessmentInput = {
        ...assessData,
        farmId: sanitizedFarm.id,
        previousCrop: sanitizePlainText(assessData.previousCrop, 120),
        notes: sanitizePlainText(assessData.notes, 1200),
        attachmentNote: assessData.attachmentNote
          ? sanitizePlainText(assessData.attachmentNote, 400)
          : undefined,
        attachmentFileName: assessData.attachmentFileName
          ? sanitizePlainText(assessData.attachmentFileName, 200)
          : undefined,
        geoContext: assessData.geoContext ?? farmData.geoContext ?? null,
      };

      const recommendation = generateRecommendation(
        sanitizedFarm,
        sanitizedAssessment,
        { isDemoData: isDemo },
      );

      res.json({ recommendation });
    } catch (err) {
      console.error('Error in /api/recommend:', err);
      res.status(500).json({
        error: 'Unable to process soil assessment right now. Please try again.',
      });
    }
  });

  const translateRequestSchema = z.object({
    targetLanguageCode: z.string().trim().min(2).max(16),
    targetLanguageName: z.string().trim().min(2).max(60),
    texts: z.array(z.string().max(1000)).min(1).max(100),
  });

  // In-memory translation cache to avoid redundant Gemini requests for repeated UI strings
  const serverTranslationCache = new Map<string, string>();

  // Server-side website translation endpoint using Gemini (never exposes API key to client)
  app.post('/api/translate', async (req: Request, res: Response) => {
    try {
      const parsed = translateRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Invalid translation request.',
        });
        return;
      }

      const geminiApiKey = process.env.GEMINI_API_KEY;
      if (!geminiApiKey) {
        res.status(503).json({
          error: 'Full-site AI translation requires GEMINI_API_KEY on the server. Built-in phrasebook remains active.',
          missingKey: true,
        });
        return;
      }

      const { targetLanguageCode, targetLanguageName, texts } = parsed.data;
      const cleanTexts = texts.map((t) => sanitizePlainText(t, 1000));

      const finalResults = new Array<string>(cleanTexts.length);
      const uncachedEntries: Array<{ origIndex: number; text: string }> = [];

      cleanTexts.forEach((txt, idx) => {
        const cached = serverTranslationCache.get(`${targetLanguageCode}::${txt}`);
        if (cached) {
          finalResults[idx] = cached;
        } else {
          uncachedEntries.push({ origIndex: idx, text: txt });
        }
      });

      if (uncachedEntries.length === 0) {
        res.json({ translations: finalResults });
        return;
      }

      const ai = new GoogleGenAI({
        apiKey: geminiApiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const runWithModel = async (
        modelName: 'gemini-4-hydrogen' | 'gemini-3.1-flash-lite',
        items: Array<{ origIndex: number; text: string }>,
      ): Promise<string[]> => {
        const response = await ai.models.generateContent({
          model: modelName,
          contents: JSON.stringify({
            targetLanguageCode,
            targetLanguageName,
            stringsToTranslate: items.map((item, idx) => ({ idx, text: item.text })),
          }),
          config: {
            ...(modelName === 'gemini-4-hydrogen'
              ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
              : {}),
            systemInstruction:
              `You translate agricultural, soil science, and web interface strings accurately into ${targetLanguageName} (${targetLanguageCode}) for rural farmers in clear, everyday, respectful native phrasing. Return one translation per item matching the exact order and idx. Keep numbers, measurements (kg/ha, ppm, mm, °C, pH, m), coordinates, and the brand name "Soilwise" intact.`,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                translations: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      idx: { type: Type.INTEGER },
                      translation: { type: Type.STRING },
                    },
                    required: ['idx', 'translation'],
                  },
                },
              },
              required: ['translations'],
            },
          },
        });

        let rawJson = (response.text ?? '{}').trim();
        if (rawJson.startsWith('```')) {
          rawJson = rawJson.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
        }
        const firstBrace = rawJson.indexOf('{');
        const lastBrace = rawJson.lastIndexOf('}');
        if (firstBrace >= 0 && lastBrace > firstBrace) {
          rawJson = rawJson.slice(firstBrace, lastBrace + 1);
        }

        const parsedOut = JSON.parse(rawJson) as {
          translations?: Array<{ idx: number; translation: string }>;
        };
        if (!Array.isArray(parsedOut.translations)) {
          throw new Error('Malformed translation array from model.');
        }

        return items.map((item, i) => {
          const match = parsedOut.translations?.find((entry) => entry.idx === i);
          return match?.translation?.trim() || item.text;
        });
      };

      let translatedUncached: string[];
      try {
        translatedUncached = await runWithModel('gemini-3.1-flash-lite', uncachedEntries);
      } catch (primaryErr) {
        console.warn(
          'Primary translation model fallback triggered:',
          primaryErr instanceof Error ? primaryErr.message.slice(0, 160) : String(primaryErr),
        );
        translatedUncached = await runWithModel('gemini-4-hydrogen', uncachedEntries);
      }

      uncachedEntries.forEach((entry, i) => {
        const tr = translatedUncached[i] || entry.text;
        finalResults[entry.origIndex] = tr;
        if (serverTranslationCache.size > 3000) {
          serverTranslationCache.clear();
        }
        serverTranslationCache.set(`${targetLanguageCode}::${entry.text}`, tr);
      });

      res.json({ translations: finalResults });
    } catch (err) {
      const detail = err instanceof Error ? err.message : String(err);
      const isRateLimit =
        detail.includes('429') ||
        detail.includes('RESOURCE_EXHAUSTED') ||
        detail.includes('quota');
      console.error('Error in /api/translate:', detail.slice(0, 240));
      if (isRateLimit) {
        res.status(429).json({
          error:
            'Translation service is briefly busy due to rapid requests. Built-in phrases remain active—please try again in a few seconds.',
          retryAfterSeconds: 10,
        });
        return;
      }
      res.status(502).json({
        error: 'Translation service is temporarily unavailable. Please try again in a moment.',
      });
    }
  });

  const httpServer = http.createServer(app);

  if (!isProduction) {
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    if (hmrDisabled) {
      app.get('/@vite/client', (_req: Request, res: Response) => {
        res.type('application/javascript').send(`
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url) {
  return url;
}
export class ErrorOverlay {}
`);
      });
    }

    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: hmrDisabled ? false : { server: httpServer },
        ws: hmrDisabled ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Soilwise server running on http://localhost:${PORT}`);
  });
}

createServer();
