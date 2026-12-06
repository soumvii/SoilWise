import type { BiomeType, GeoClimateContext, WaterAvailability } from './types';

export interface ParsedMapsInput {
  kind: 'coordinates' | 'short_url' | 'place_query' | 'invalid';
  latitude?: number;
  longitude?: number;
  placeQuery?: string;
  normalizedUrl?: string;
  error?: string;
}

const ALLOWED_MAPS_HOSTS = new Set([
  'maps.app.goo.gl',
  'goo.gl',
  'maps.google.com',
  'www.google.com',
  'google.com',
  'g.co',
]);

function isValidLatLng(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

/**
 * Checks whether an external URL is an approved Google Maps host over HTTPS
 * (prevents SSRF when expanding shortened links server-side).
 */
export function isAllowedGoogleMapsUrl(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return null;
    const host = parsed.hostname.toLowerCase();
    if (!ALLOWED_MAPS_HOSTS.has(host)) return null;
    if (host === 'goo.gl' && !parsed.pathname.startsWith('/maps')) return null;
    if (host === 'g.co' && !parsed.pathname.startsWith('/kgs')) return null;
    if (
      (host === 'www.google.com' || host === 'google.com') &&
      !parsed.pathname.startsWith('/maps') &&
      !parsed.searchParams.has('q')
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Parses a pasted Google Maps link, coordinate pair, or place name safely.
 * Prioritizes exact pin coordinates (!3d...!4d...) over viewport (@lat,lng).
 */
export function parseGoogleMapsInput(rawInput: string): ParsedMapsInput {
  const input = rawInput.trim();
  if (!input) {
    return {
      kind: 'invalid',
      error: 'Paste a Google Maps link, coordinates (lat, lng), or village/town name.',
    };
  }

  // 1. Direct "lat, lng" or "lat lng" text (e.g., "26.9124, 70.9083")
  const directCoords = input.match(
    /^\s*(-?\d{1,2}(?:\.\d+)?)\s*°?\s*([NS])?\s*[,;\s]\s*(-?\d{1,3}(?:\.\d+)?)\s*°?\s*([EW])?\s*$/i,
  );
  if (directCoords) {
    let lat = Number(directCoords[1]);
    let lng = Number(directCoords[3]);
    if (directCoords[2]?.toUpperCase() === 'S') lat = -Math.abs(lat);
    if (directCoords[4]?.toUpperCase() === 'W') lng = -Math.abs(lng);
    if (isValidLatLng(lat, lng)) {
      return { kind: 'coordinates', latitude: lat, longitude: lng };
    }
    return {
      kind: 'invalid',
      error: 'Coordinates must have latitude between -90 and 90 and longitude between -180 and 180.',
    };
  }

  // 2. URL handling
  if (/^https?:\/\//i.test(input)) {
    const allowedUrl = isAllowedGoogleMapsUrl(input);
    if (!allowedUrl) {
      return {
        kind: 'invalid',
        error:
          'Only HTTPS Google Maps links (google.com/maps, maps.google.com, maps.app.goo.gl, goo.gl/maps) are accepted.',
      };
    }

    const fullHref = allowedUrl.toString();

    // Exact marker pin in Google Maps data param: !3dLAT!4dLNG
    const pinMatch = fullHref.match(/!3d(-?\d{1,2}(?:\.\d+)?)!4d(-?\d{1,3}(?:\.\d+)?)/);
    if (pinMatch) {
      const lat = Number(pinMatch[1]);
      const lng = Number(pinMatch[2]);
      if (isValidLatLng(lat, lng)) {
        return { kind: 'coordinates', latitude: lat, longitude: lng, normalizedUrl: fullHref };
      }
    }

    // Query parameters (?q=lat,lng, ?ll=lat,lng, ?query=lat,lng, ?center=lat,lng)
    for (const key of ['q', 'll', 'query', 'center', 'destination']) {
      const paramVal = allowedUrl.searchParams.get(key);
      if (paramVal) {
        const paramCoords = paramVal.match(
          /^\s*(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)\s*$/,
        );
        if (paramCoords) {
          const lat = Number(paramCoords[1]);
          const lng = Number(paramCoords[2]);
          if (isValidLatLng(lat, lng)) {
            return { kind: 'coordinates', latitude: lat, longitude: lng, normalizedUrl: fullHref };
          }
        }
      }
    }

    // Viewport coordinates in path: /@LAT,LNG,ZOOMz
    const atMatch = fullHref.match(/@(-?\d{1,2}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?)/);
    if (atMatch) {
      const lat = Number(atMatch[1]);
      const lng = Number(atMatch[2]);
      if (isValidLatLng(lat, lng)) {
        return { kind: 'coordinates', latitude: lat, longitude: lng, normalizedUrl: fullHref };
      }
    }

    // /search/lat,lng or /place/lat,lng
    const pathCoords = allowedUrl.pathname.match(
      /\/(?:place|search)\/(-?\d{1,2}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?)/,
    );
    if (pathCoords) {
      const lat = Number(pathCoords[1]);
      const lng = Number(pathCoords[2]);
      if (isValidLatLng(lat, lng)) {
        return { kind: 'coordinates', latitude: lat, longitude: lng, normalizedUrl: fullHref };
      }
    }

    // Shortened link needs server-side safe redirect expansion
    const host = allowedUrl.hostname.toLowerCase();
    if (host === 'maps.app.goo.gl' || host === 'goo.gl' || host === 'g.co') {
      return { kind: 'short_url', normalizedUrl: fullHref };
    }

    // Google Maps place URL without inline coords (e.g. /maps/place/Jaisalmer,+Rajasthan)
    const placeMatch = allowedUrl.pathname.match(/\/maps\/(?:place|search)\/([^/]+)/);
    if (placeMatch && placeMatch[1]) {
      const decoded = decodeURIComponent(placeMatch[1].replace(/\+/g, ' ')).trim();
      if (decoded.length >= 2) {
        return { kind: 'place_query', placeQuery: decoded, normalizedUrl: fullHref };
      }
    }

    const qFallback = allowedUrl.searchParams.get('q') || allowedUrl.searchParams.get('query');
    if (qFallback && qFallback.trim().length >= 2) {
      return { kind: 'place_query', placeQuery: qFallback.trim(), normalizedUrl: fullHref };
    }

    return {
      kind: 'invalid',
      error: 'Could not extract coordinates or place name from that Google Maps URL.',
    };
  }

  // 3. Plain address, district, or village query
  if (input.length >= 2 && input.length <= 240) {
    return { kind: 'place_query', placeQuery: input };
  }

  return {
    kind: 'invalid',
    error: 'Please enter a valid Google Maps link, coordinate pair, or place name.',
  };
}

export interface ClimateClassificationInput {
  latitude: number;
  longitude: number;
  elevationMeters: number | null;
  annualRainfallMm: number | null;
  meanAnnualTempC: number | null;
  warmestMonthTempC: number | null;
  coldestMonthTempC: number | null;
  driestMonthRainfallMm: number | null;
  wettestMonthRainfallMm: number | null;
}

export interface BiomeClassificationResult {
  biome: BiomeType;
  biomeLabel: string;
  biomeSummary: string;
  climateZoneNotes: string;
  inferredWaterRegime: WaterAvailability;
}

/**
 * Classifies agricultural biome & water regime from real observed coordinates,
 * elevation (Google Maps Elevation API), and 12-month climate metrics.
 */
export function classifyBiomeAndClimate(
  data: ClimateClassificationInput,
): BiomeClassificationResult {
  const absLat = Math.abs(data.latitude);
  const elev = data.elevationMeters ?? 0;
  const rain = data.annualRainfallMm;
  const meanT = data.meanAnnualTempC;
  const warmT = data.warmestMonthTempC;
  const coldT = data.coldestMonthTempC;
  const driestRain = data.driestMonthRainfallMm;
  const wettestRain = data.wettestMonthRainfallMm;

  // 1. Polar / Alpine Tundra (too cold for standard field crops)
  if ((warmT !== null && warmT < 10) || absLat >= 66.5 || (elev >= 3800 && (meanT ?? 0) < 5)) {
    return {
      biome: 'polar_tundra',
      biomeLabel: 'Polar / Alpine Tundra',
      biomeSummary:
        'Extreme cold and short frost-free period severely restrict open-field cultivation.',
      climateZoneNotes:
        'Mean warmest-month temperatures below 10°C generally permit only protected greenhouse or specialized cold-frame production.',
      inferredWaterRegime: 'unknown',
    };
  }

  // 2. Highland / Montane agriculture (cooler than surrounding lowlands due to altitude)
  if ((elev >= 1500 && absLat < 35) || (elev >= 1200 && meanT !== null && meanT < 17)) {
    const waterRegime: WaterAvailability =
      rain === null
        ? 'unknown'
        : rain < 450
          ? 'rainfed_low'
          : rain <= 1100
            ? 'rainfed_moderate'
            : 'rainfed_high';
    return {
      biome: 'highland_montane',
      biomeLabel: 'Highland / Montane Zone',
      biomeSummary: `Cooler elevated terrain (${Math.round(elev)} m) suited to highland grains, tubers, cool-season pulses, and temperate horticulture.`,
      climateZoneNotes: `Elevation moderates daytime heat and increases night-time cooling${rain !== null ? `, with ~${Math.round(rain)} mm annual precipitation` : ''}.`,
      inferredWaterRegime: waterRegime,
    };
  }

  // Fallback heuristic if meteorological data is unavailable
  if (rain === null || meanT === null) {
    if (absLat < 23.5) {
      return {
        biome: 'tropical_monsoon_savanna',
        biomeLabel: 'Tropical Belt (Latitude Estimate)',
        biomeSummary:
          'Low-latitude warm climate zone. Confirm seasonal rainfall or irrigation availability locally.',
        climateZoneNotes:
          'Live precipitation data could not be loaded; classification is estimated from latitude and elevation.',
        inferredWaterRegime: 'unknown',
      };
    }
    if (absLat < 38) {
      return {
        biome: 'humid_subtropical',
        biomeLabel: 'Subtropical / Warm Temperate Belt',
        biomeSummary:
          'Mid-low latitude zone supporting warm- and cool-season crop rotations depending on local rainfall.',
        climateZoneNotes:
          'Live precipitation data could not be loaded; confirm local rainfall vs. borewell/canal access.',
        inferredWaterRegime: 'unknown',
      };
    }
    return {
      biome: 'temperate',
      biomeLabel: 'Temperate Belt (Latitude Estimate)',
      biomeSummary:
        'Mid-to-high latitude climate with distinct warm and cool seasons.',
      climateZoneNotes:
        'Live precipitation data could not be loaded; verify frost dates and summer rainfall locally.',
      inferredWaterRegime: 'unknown',
    };
  }

  // 3. Arid Desert (evaporation far exceeds rainfall)
  const aridThreshold = meanT >= 22 ? 280 : 230;
  if (rain < aridThreshold) {
    return {
      biome: 'arid_desert',
      biomeLabel: 'Arid / Desert Zone',
      biomeSummary: `Very low annual rainfall (~${Math.round(rain)} mm/yr) and high evaporative demand; rainfed cropping is tightly limited to hardy desert species unless irrigated.`,
      climateZoneNotes:
        'In desert zones, access to drip, canal, or borewell irrigation dramatically expands profitable horticultural and spice options; salinity checks are strongly advised.',
      inferredWaterRegime: 'rainfed_low',
    };
  }

  // 4. Semi-Arid Steppe / Dryland
  const semiAridThreshold = meanT >= 22 ? 620 : 480;
  if (rain < semiAridThreshold) {
    return {
      biome: 'semi_arid_steppe',
      biomeLabel: 'Semi-Arid / Dryland Zone',
      biomeSummary: `Limited seasonal rainfall (~${Math.round(rain)} mm/yr) favoring drought-resilient millets, pulses, oilseeds, and water-efficient cash crops.`,
      climateZoneNotes:
        'Moisture conservation (mulching, bunding, drip irrigation) strongly improves yield stability and reduces crop failure risk.',
      inferredWaterRegime: 'rainfed_low',
    };
  }

  // 5. Tropical Biomes (warm year-round, coldest month >= 18°C or meanT >= 23°C in tropics)
  if ((coldT !== null && coldT >= 17.5) || (absLat < 24 && meanT >= 22)) {
    const isPerenniallyWet =
      rain >= 1700 && (driestRain === null || driestRain >= 45 || rain >= 2200);
    if (isPerenniallyWet) {
      return {
        biome: 'tropical_rainforest',
        biomeLabel: 'Tropical Rainforest / Humid Tropics',
        biomeSummary: `Warm, moisture-abundant tropical zone (~${Math.round(rain)} mm/yr) suited to cassava, spices, plantain/banana, upland/paddy rice, and agroforestry cash crops.`,
        climateZoneNotes:
          'High year-round rainfall leaches soluble nutrients and nitrogen quickly; raised beds, drainage management, and fungal disease resistance are key.',
        inferredWaterRegime: 'rainfed_high',
      };
    }

    return {
      biome: 'tropical_monsoon_savanna',
      biomeLabel: 'Tropical Monsoon / Wet-Dry Zone',
      biomeSummary: `Distinct rainy and dry seasons (~${Math.round(rain)} mm/yr) supporting monsoon cereals/oilseeds followed by residual-moisture or irrigated winter crops.`,
      climateZoneNotes:
        wettestRain !== null && driestRain !== null
          ? `Strong seasonal contrast (~${Math.round(wettestRain)} mm wettest month vs. ~${Math.round(driestRain)} mm driest month).`
          : 'Seasonal sowing timing around monsoon onset drives crop performance.',
      inferredWaterRegime: rain >= 1150 ? 'rainfed_high' : 'rainfed_moderate',
    };
  }

  // 6. Mediterranean (dry warm summers, wetter cool/mild winters in subtropics/mid-latitudes)
  if (
    absLat >= 28 &&
    absLat <= 45 &&
    rain >= 300 &&
    rain <= 950 &&
    driestRain !== null &&
    wettestRain !== null &&
    wettestRain > driestRain * 2.5 &&
    coldT !== null &&
    coldT >= 3
  ) {
    return {
      biome: 'mediterranean',
      biomeLabel: 'Mediterranean / Dry-Summer Zone',
      biomeSummary: `Mild wet winters and dry sunny summers (~${Math.round(rain)} mm/yr) well suited to olives, pomegranates, winter grains, legumes, and irrigated specialty horticulture.`,
      climateZoneNotes:
        'Dry summer harvest weather reduces grain and fruit rot; summer-grown crops depend on stored soil moisture or drip irrigation.',
      inferredWaterRegime: rain >= 600 ? 'rainfed_moderate' : 'rainfed_low',
    };
  }

  // 7. Humid Subtropical
  if (absLat >= 22 && absLat <= 37 && meanT >= 15.5) {
    return {
      biome: 'humid_subtropical',
      biomeLabel: 'Humid Subtropical Zone',
      biomeSummary: `Warm growing season and mild winters (~${Math.round(rain)} mm/yr) allowing double-cropping of warm-season cash crops and cool-season grains/vegetables.`,
      climateZoneNotes:
        'Long frost-free window supports high-value summer horticulture, oilseeds, and winter cereals or pulses.',
      inferredWaterRegime: rain >= 1150 ? 'rainfed_high' : 'rainfed_moderate',
    };
  }

  // 8. Temperate
  return {
    biome: 'temperate',
    biomeLabel: 'Temperate Agricultural Zone',
    biomeSummary: `Distinct warm summers and cold winters (~${Math.round(rain)} mm/yr) suited to wheat, barley, potato, rapeseed, cool-season pulses, and temperate cash crops.`,
    climateZoneNotes:
      'Match cultivar maturity length to local last-spring and first-autumn frost dates.',
    inferredWaterRegime: rain >= 900 ? 'rainfed_high' : 'rainfed_moderate',
  };
}

/**
 * Maps latitude/longitude or country string into Soilwise catalog region tags
 * as an extra safeguard alongside biome matching.
 */
export function inferRegionTagsFromCoordinates(
  lat: number,
  lng: number,
): string[] {
  const tags = new Set<string>();
  if (lat >= 5 && lat <= 37 && lng >= 60 && lng <= 98) {
    tags.add('South Asia');
  }
  if (lat >= -10 && lat <= 42 && lng >= 95 && lng <= 146) {
    tags.add('East Asia');
  }
  if (lat >= -35 && lat <= 20 && lng >= -18 && lng <= 52) {
    tags.add('Sub-Saharan Africa');
  }
  if (lat >= 15 && lat <= 70 && lng >= -168 && lng <= -52) {
    tags.add('North America');
  }
  if (lat >= -56 && lat <= 24 && lng >= -118 && lng <= -34) {
    tags.add('Latin America');
  }
  if (lat >= 35 && lat <= 70 && lng >= -11 && lng <= 45) {
    tags.add('Europe');
  }
  if (lat >= 28 && lat <= 45 && lng >= -10 && lng <= 40) {
    tags.add('Mediterranean');
  }
  if (lat >= 12 && lat <= 35 && lng >= -17 && lng <= 65) {
    tags.add('MENA / Arid Belt');
  }
  return Array.from(tags);
}

export function serializeGeoContextToSummary(geo: GeoClimateContext): string {
  const parts = [geo.biomeLabel];
  if (geo.elevationMeters !== null) parts.push(`${Math.round(geo.elevationMeters)} m elev.`);
  if (geo.annualRainfallMm !== null) parts.push(`~${Math.round(geo.annualRainfallMm)} mm/yr rain`);
  if (geo.meanAnnualTempC !== null) parts.push(`${geo.meanAnnualTempC.toFixed(1)}°C mean`);
  return parts.join(' · ');
}
