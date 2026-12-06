import React, { useState } from 'react';
import { CloudRain, Mountain, Sprout, Thermometer } from 'lucide-react';
import type {
  BiomeType,
  FarmProfile,
  GeoClimateContext,
  RankedCropItem,
  SavedAssessmentBundle,
} from '../../lib/types';
import { SoilHorizonIllustration } from './BotanicalArtwork';

/**
 * Tailored botanical & terrain banner illustration matched to each BiomeType
 * for farm assessment results inside the workspace.
 */
export function BiomeIllustrationBanner({ biome }: { biome: BiomeType }) {
  if (biome === 'arid_desert' || biome === 'semi_arid_steppe') {
    return (
      <svg
        viewBox="0 0 560 150"
        fill="none"
        className="w-full h-auto block rounded-lg border border-white/65"
        role="img"
        aria-label="Illustration of arid dune terrain and deep drought-tolerant roots"
      >
        <defs>
          <linearGradient id="bvAridSky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FAF6EC" />
            <stop offset="100%" stopColor="#F1E4C8" />
          </linearGradient>
        </defs>
        <rect width="560" height="150" fill="url(#bvAridSky)" />
        <circle cx="468" cy="40" r="24" fill="#E8B95A" fillOpacity="0.45" />
        <circle cx="468" cy="40" r="40" stroke="#D9A243" strokeOpacity="0.22" strokeWidth="1" />
        <path d="M0 94C110 74 220 110 346 86C426 70 498 84 560 94V150H0V94Z" fill="#E6D2AE" />
        <path d="M0 116C136 100 282 126 426 108C482 102 526 105 560 112V150H0V116Z" fill="#D5BA8C" />
        <g stroke="#1B4332" strokeWidth="1.5" strokeLinecap="round">
          <path d="M132 112V78" />
          <path d="M132 95C122 91 118 84 120 77C127 80 131 87 132 95Z" fill="#7CA07E" fillOpacity="0.88" />
          <path d="M132 89C142 85 147 78 146 71C138 74 134 81 132 89Z" fill="#A5C2A6" fillOpacity="0.9" />
          <path d="M268 117V74" />
          <ellipse cx="268" cy="70" rx="3.4" ry="7.5" fill="#C9A255" />
          <path d="M268 94C257 90 253 83 255 76C262 79 267 86 268 94Z" fill="#7CA07E" fillOpacity="0.88" />
          <path d="M396 109V80" />
          <path d="M396 95C387 91 383 84 385 78C391 80 395 87 396 95Z" fill="#8FB390" fillOpacity="0.88" />
        </g>
        <g stroke="#6E563B" strokeOpacity="0.34" strokeWidth="1" strokeLinecap="round">
          <path d="M132 112C130 126 125 137 118 145" />
          <path d="M268 117C266 131 260 141 251 147" />
          <path d="M268 128C275 136 280 142 286 147" />
          <path d="M396 109C395 124 390 136 384 145" />
        </g>
      </svg>
    );
  }

  if (biome === 'tropical_rainforest') {
    return (
      <svg
        viewBox="0 0 560 150"
        fill="none"
        className="w-full h-auto block rounded-lg border border-white/65"
        role="img"
        aria-label="Illustration of humid rainforest canopy and heavy seasonal rainfall"
      >
        <defs>
          <linearGradient id="bvRainSky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#EEF3EE" />
            <stop offset="100%" stopColor="#D7E5D7" />
          </linearGradient>
        </defs>
        <rect width="560" height="150" fill="url(#bvRainSky)" />
        <g stroke="#1B4332" strokeOpacity="0.22" strokeWidth="1" strokeLinecap="round">
          <path d="M64 16L56 38" />
          <path d="M134 22L126 44" />
          <path d="M226 14L218 36" />
          <path d="M318 20L310 42" />
          <path d="M404 16L396 38" />
          <path d="M492 24L484 46" />
        </g>
        <path d="M0 78C112 56 232 82 366 62C446 50 510 60 560 70V150H0V78Z" fill="#95B89A" />
        <path d="M0 98C142 82 288 108 442 90C492 84 532 88 560 94V150H0V98Z" fill="#3B6E4C" />
        <path d="M0 124C186 118 372 128 560 122V150H0V124Z" fill="#5E4D3C" fillOpacity="0.32" />
        <g stroke="#133124" strokeWidth="1.45" strokeLinecap="round">
          <path d="M142 100V62" />
          <path d="M142 86C125 80 117 68 119 55C131 59 139 71 142 86Z" fill="#5D8C6A" />
          <path d="M142 78C159 72 167 60 165 47C153 51 145 63 142 78Z" fill="#84AD8D" />
          <path d="M388 96V58" />
          <path d="M388 82C371 76 363 64 365 51C377 55 385 67 388 82Z" fill="#5D8C6A" />
          <path d="M388 74C405 68 413 56 411 43C399 47 391 59 388 74Z" fill="#84AD8D" />
        </g>
      </svg>
    );
  }

  if (biome === 'highland_montane' || biome === 'polar_tundra') {
    return (
      <svg
        viewBox="0 0 560 150"
        fill="none"
        className="w-full h-auto block rounded-lg border border-white/65"
        role="img"
        aria-label="Illustration of cool highland elevation ridges and misted terraces"
      >
        <defs>
          <linearGradient id="bvMontSky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#F5F7F8" />
            <stop offset="100%" stopColor="#E3E9EC" />
          </linearGradient>
        </defs>
        <rect width="560" height="150" fill="url(#bvMontSky)" />
        <path d="M0 96L120 46L230 88L356 38L470 84L560 56V150H0V96Z" fill="#D4DFE4" />
        <path d="M0 108C128 84 268 116 418 92C482 82 526 88 560 98V150H0V108Z" fill="#8DA997" />
        <path d="M0 124C170 114 360 128 560 118V150H0V124Z" fill="#4A7C59" />
      </svg>
    );
  }

  // Tropical monsoon savanna, humid subtropical, temperate, mediterranean
  return (
    <svg
      viewBox="0 0 560 150"
      fill="none"
      className="w-full h-auto block rounded-lg border border-white/65"
      role="img"
      aria-label="Illustration of cultivated farm terraces above layered mineral topsoil"
    >
      <defs>
        <linearGradient id="bvTropSky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#F6F7F2" />
          <stop offset="100%" stopColor="#E5EDE3" />
        </linearGradient>
      </defs>
      <rect width="560" height="150" fill="url(#bvTropSky)" />
      <circle cx="464" cy="38" r="20" fill="#E9CC82" fillOpacity="0.45" />
      <path d="M0 84C120 66 244 90 382 72C456 62 516 70 560 78V150H0V84Z" fill="#C9DBC7" />
      <path d="M0 104C144 90 294 114 448 98C496 94 532 96 560 101V150H0V104Z" fill="#5D8C6A" />
      <path d="M0 124C186 116 374 128 560 120V150H0V124Z" fill="#DFD5C2" />
      <g stroke="#1B4332" strokeWidth="1.45" strokeLinecap="round">
        <path d="M168 103V73" />
        <path d="M168 89C156 85 151 77 152 69C161 70 166 78 168 89Z" fill="#8FB896" />
        <path d="M168 82C180 78 185 70 186 62C177 63 171 71 168 82Z" fill="#B6D3BA" />
        <path d="M352 105V70" />
        <path d="M352 88C340 84 335 76 336 68C345 69 350 77 352 88Z" fill="#8FB896" />
        <path d="M352 81C364 77 369 69 370 61C361 62 355 70 352 81Z" fill="#B6D3BA" />
        <circle cx="352" cy="67" r="2.6" fill="#E8C97A" />
      </g>
      <g stroke="#1B4332" strokeOpacity="0.24" strokeWidth="1" strokeLinecap="round">
        <path d="M168 124C166 134 162 141 156 146" />
        <path d="M352 123C350 134 345 142 338 147" />
      </g>
    </svg>
  );
}

/**
 * Displays real resolved seasonal rainfall spread and temperature range visually
 * inside the Geographic & Climate Profile card on ResultsPage.
 */
export function SeasonalClimateProfileChart({ geo }: { geo: GeoClimateContext }) {
  const driest = geo.driestMonthRainfallMm ?? 0;
  const wettest = geo.wettestMonthRainfallMm ?? 0;
  const hasRainRange =
    geo.driestMonthRainfallMm !== null && geo.wettestMonthRainfallMm !== null;
  const maxMonthScale = Math.max(wettest, 100);

  const cold = geo.coldestMonthTempC;
  const mean = geo.meanAnnualTempC;
  const warm = geo.warmestMonthTempC;
  const hasTempRange = cold !== null && warm !== null;

  if (!hasRainRange && !hasTempRange) {
    return null;
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-[#1B4332]/12">
      {hasRainRange && (
        <div className="bg-[#F5F2EA] border border-[#DED8CB] rounded-xl p-3 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-[#1C241E] inline-flex items-center gap-1.5">
              <CloudRain className="h-3.5 w-3.5 text-[#4A7C59]" aria-hidden="true" />
              <span>Monthly rain range</span>
            </span>
            <span className="font-mono-tabular text-[11px] text-[#3D4A40]">
              {driest}–{wettest} mm
            </span>
          </div>
          <div className="space-y-1.5 text-[11px]">
            <div className="flex items-center gap-2">
              <span className="w-14 text-[#5A665E] shrink-0">Driest</span>
              <div className="flex-1 h-2 bg-[#1B4332]/10 rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#B45309]/75 rounded-full"
                  style={{ width: `${Math.max(4, (driest / maxMonthScale) * 100)}%` }}
                />
              </div>
              <span className="font-mono-tabular w-12 text-right text-[#1C241E]">
                {driest} mm
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-14 text-[#5A665E] shrink-0">Wettest</span>
              <div className="flex-1 h-2 bg-[#1B4332]/10 rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#1B4332] rounded-full"
                  style={{ width: `${Math.max(6, (wettest / maxMonthScale) * 100)}%` }}
                />
              </div>
              <span className="font-mono-tabular w-12 text-right text-[#1C241E]">
                {wettest} mm
              </span>
            </div>
          </div>
        </div>
      )}

      {hasTempRange && cold !== null && warm !== null && (
        <div className="bg-[#F5F2EA] border border-[#DED8CB] rounded-xl p-3 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-[#1C241E] inline-flex items-center gap-1.5">
              <Thermometer className="h-3.5 w-3.5 text-[#B45309]" aria-hidden="true" />
              <span>Annual temp band</span>
            </span>
            <span className="font-mono-tabular text-[11px] text-[#3D4A40]">
              {Math.round(cold)}°C – {Math.round(warm)}°C
            </span>
          </div>
          <div className="space-y-1.5">
            {/* Scale mapped across 0°C to 45°C */}
            <div className="relative h-2.5 bg-[#1B4332]/10 rounded-full overflow-hidden">
              <div
                className="absolute top-0 bottom-0 rounded-full bg-gradient-to-r from-[#4A7C59] to-[#B45309]"
                style={{
                  left: `${Math.max(0, Math.min(90, (cold / 45) * 100))}%`,
                  width: `${Math.max(8, ((warm - cold) / 45) * 100)}%`,
                }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] font-mono-tabular text-[#5A665E]">
              <span>Min {cold.toFixed(1)}°C</span>
              {mean !== null && (
                <span className="text-[#1C241E] font-semibold">
                  Avg {mean.toFixed(1)}°C
                </span>
              )}
              <span>Max {warm.toFixed(1)}°C</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Interactive crop suitability comparison bar graph for ResultsPage.
 */
export function CropFitComparisonChart({ crops }: { crops: RankedCropItem[] }) {
  const topCrops = crops.slice(0, 6);
  const [selectedSlug, setSelectedSlug] = useState<string>(topCrops[0]?.cropSlug || '');

  if (topCrops.length === 0) return null;

  const active = topCrops.find((c) => c.cropSlug === selectedSlug) ?? topCrops[0];

  const barColorForTier = (tier: RankedCropItem['suitabilityTier']) => {
    if (tier === 'strong_match') return 'bg-[#1B4332]';
    if (tier === 'moderate_fit') return 'bg-[#4A7C59]';
    return 'bg-[#B45309]';
  };

  return (
    <div className="bg-white border border-[#DED8CB] shadow-xs rounded-2xl p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-base font-semibold text-[#1C241E]">
            Crop Suitability Score Graph
          </h3>
          <p className="text-xs text-[#5A665E]">
            Tap any crop bar to compare how well your climate, water, and soil align.
          </p>
        </div>
        <span className="font-mono-tabular text-xs text-[#4A7C59] font-semibold">
          Top {topCrops.length} options
        </span>
      </div>

      <div className="space-y-2">
        {topCrops.map((crop) => {
          const isSelected = crop.cropSlug === active.cropSlug;
          return (
            <button
              key={crop.cropSlug}
              type="button"
              onClick={() => setSelectedSlug(crop.cropSlug)}
              className={`w-full text-left rounded-xl px-3 py-2 transition-all cursor-pointer ${
                isSelected
                  ? 'bg-white border border-[#4A7C59] shadow-xs'
                  : 'bg-[#F5F2EA] border border-[#E5DFD3] hover:bg-white'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs mb-1">
                <span className="font-semibold text-[#1C241E] truncate">
                  #{crop.rankOrder} {crop.cropName}
                  <span className="font-normal text-[#5A665E]"> · {crop.category}</span>
                </span>
                <span className="font-mono-tabular font-semibold text-[#1B4332] shrink-0">
                  {crop.suitabilityScore}/100
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-[#1B4332]/10 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${barColorForTier(
                    crop.suitabilityTier,
                  )}`}
                  style={{ width: `${Math.max(4, Math.min(100, crop.suitabilityScore))}%` }}
                />
              </div>
            </button>
          );
        })}
      </div>

      {active && (
        <div className="bg-[#F5F2EA] border border-[#DED8CB] rounded-xl p-3 text-xs flex items-start gap-2.5">
          <Sprout className="h-4 w-4 text-[#1B4332] shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-0.5">
            <p className="font-semibold text-[#1C241E]">
              {active.cropName}
              {active.profitProfile ? ` — ${active.profitProfile.marketOrientation}` : ''}
            </p>
            <p className="text-[#3D4A40] leading-relaxed">
              {active.positiveFactors[0] || active.waterConsideration}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Clean visual analytics & terrain illustration card for DashboardPage.
 */
export function WorkspaceVisualSummary({
  farms,
  bundles,
  onOpenResult,
}: {
  farms: FarmProfile[];
  bundles: SavedAssessmentBundle[];
  onOpenResult: (assessmentId: string) => void;
}) {
  const latest = bundles[0];
  const latestTopCrops = latest?.recommendation.rankedCrops.slice(0, 4) ?? [];
  const latestGeo = latest?.recommendation.geoContext ?? farms.find((f) => f.geoContext)?.geoContext;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
      <div className="lg:col-span-5 bg-white border border-[#DED8CB] shadow-xs rounded-2xl overflow-hidden flex flex-col justify-between">
        <div>
          <div className="border-b border-[#1B4332]/10">
            {latestGeo ? (
              <BiomeIllustrationBanner biome={latestGeo.biome} />
            ) : (
              <SoilHorizonIllustration className="w-full h-auto block" />
            )}
          </div>
          <div className="p-4 space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#4A7C59]">
              <Mountain className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{latestGeo ? latestGeo.biomeLabel : 'Field Horizon Overview'}</span>
            </div>
            <p className="text-xs text-[#3D4A40] leading-relaxed">
              {latestGeo
                ? `${latestGeo.formattedAddress} · ${
                    latestGeo.annualRainfallMm !== null
                      ? `~${Math.round(latestGeo.annualRainfallMm)} mm/yr`
                      : 'Climate mapped'
                  }`
                : 'Pin a farm on Google Maps to unlock automatic biome detection and climate charts.'}
            </p>
          </div>
        </div>
      </div>

      <div className="lg:col-span-7 bg-white border border-[#DED8CB] shadow-xs rounded-2xl p-4 sm:p-5 flex flex-col justify-between space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#1C241E]">
              {latest
                ? `Latest Crop Fit Graph · ${latest.recommendation.farmName}`
                : 'Crop Suitability Overview'}
            </h2>
            <p className="text-xs text-[#5A665E]">
              {latest
                ? `Scored from ${latest.recommendation.dataQualitySummary.measuredCount} measured and ${latest.recommendation.dataQualitySummary.estimatedCount} climate/estimated signals.`
                : 'Run your first location or lab assessment to visualize ranked regional crops.'}
            </p>
          </div>
          {latest && (
            <button
              type="button"
              onClick={() => onOpenResult(latest.assessment.id)}
              className="text-xs font-semibold text-[#1B4332] hover:underline cursor-pointer"
            >
              Open full report
            </button>
          )}
        </div>

        {latestTopCrops.length > 0 ? (
          <div className="space-y-2.5">
            {latestTopCrops.map((crop) => (
              <div key={crop.cropSlug} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[#1C241E]">
                    #{crop.rankOrder} {crop.cropName}
                  </span>
                  <span className="font-mono-tabular font-semibold text-[#1B4332]">
                    {crop.suitabilityScore}/100
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-[#1B4332]/10 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#1B4332]"
                    style={{ width: `${crop.suitabilityScore}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="bg-[#F5F2EA] border border-[#DED8CB] rounded-xl p-4 text-xs text-[#3D4A40]">
            Your crop score bars and climate charts will appear here after your first plot check.
          </div>
        )}
      </div>
    </div>
  );
}
