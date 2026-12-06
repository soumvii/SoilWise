import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  ClipboardPlus,
  Compass,
  Copy,
  Download,
  Droplets,
  HelpCircle,
  MapPin,
  Printer,
  Sprout,
  TrendingUp,
} from 'lucide-react';
import { formatSourceLabel } from '../../lib/recommendationEngine';
import type {
  ProfitabilityTier,
  RankedCropItem,
  SavedAssessmentBundle,
  WaterAvailability,
} from '../../lib/types';
import {
  BiomeIllustrationBanner,
  CropFitComparisonChart,
  SeasonalClimateProfileChart,
} from '../ui/BiomeVisuals';
import {
  Button,
  Card,
  InlineAlert,
  PageHeader,
  SuitabilityTag,
} from '../ui/Primitives';

interface ResultsPageProps {
  bundle: SavedAssessmentBundle | null;
  onBackToHistory: () => void;
  onNewAssessment: (farmId?: string) => void;
}

export function ResultsPage({
  bundle,
  onBackToHistory,
  onNewAssessment,
}: ResultsPageProps) {
  const [showAllCrops, setShowAllCrops] = useState(false);
  const [compareSlugs, setCompareSlugs] = useState<string[]>(() =>
    bundle?.recommendation.rankedCrops.slice(0, 3).map((c) => c.cropSlug) ?? [],
  );
  const [copiedNotice, setCopiedNotice] = useState(false);

  useEffect(() => {
    setShowAllCrops(false);
    setCompareSlugs(
      bundle?.recommendation.rankedCrops.slice(0, 3).map((c) => c.cropSlug) ?? [],
    );
  }, [bundle?.assessment.id]);

  const cropsToCompare = useMemo(() => {
    if (!bundle) return [];
    const selected = bundle.recommendation.rankedCrops.filter((c) =>
      compareSlugs.includes(c.cropSlug),
    );
    return selected.length >= 2
      ? selected
      : bundle.recommendation.rankedCrops.slice(0, 3);
  }, [bundle, compareSlugs]);

  if (!bundle) {
    return (
      <div className="space-y-4">
        <PageHeader
          title="Recommendation not found"
          description="Select a saved soil assessment from your history or run a new assessment."
        />
        <Button onClick={() => onNewAssessment()}>Start a soil assessment</Button>
      </div>
    );
  }

  const { assessment, recommendation } = bundle;
  const visibleCrops = showAllCrops
    ? recommendation.rankedCrops
    : recommendation.rankedCrops.slice(0, 10);

  const toggleCompareSlug = (slug: string) => {
    setCompareSlugs((prev) => {
      if (prev.includes(slug)) {
        return prev.length > 2 ? prev.filter((s) => s !== slug) : prev;
      }
      if (prev.length >= 3) {
        return [...prev.slice(1), slug];
      }
      return [...prev, slug];
    });
  };

  const buildPlainTextSummary = () => {
    const geoLines = recommendation.geoContext
      ? [
          '',
          'GEOGRAPHIC & CLIMATE CONTEXT:',
          `Location: ${recommendation.geoContext.formattedAddress} (${recommendation.geoContext.latitude.toFixed(4)}, ${recommendation.geoContext.longitude.toFixed(4)})`,
          `Detected Biome: ${recommendation.geoContext.biomeLabel}`,
          `Elevation: ${recommendation.geoContext.elevationMeters !== null ? `${Math.round(recommendation.geoContext.elevationMeters)} m` : 'Unavailable'}`,
          `Annual Rainfall: ${recommendation.geoContext.annualRainfallMm !== null ? `~${Math.round(recommendation.geoContext.annualRainfallMm)} mm/yr` : 'Unavailable'}`,
          `Mean Annual Temp: ${recommendation.geoContext.meanAnnualTempC !== null ? `${recommendation.geoContext.meanAnnualTempC.toFixed(1)}°C` : 'Unavailable'}`,
        ]
      : [];

    const lines = [
      `SOILWISE ASSESSMENT SUMMARY${recommendation.isDemoData ? ' (DEMO DATA)' : ''}`,
      `Farm: ${recommendation.farmName} (${recommendation.farmRegion})`,
      `Test Date: ${assessment.testDate}`,
      `Status: ${recommendation.status}`,
      `Summary: ${recommendation.summary}`,
      ...geoLines,
      '',
      'SOIL READINGS:',
      ...recommendation.dataQualitySummary.details.map(
        (d) => `- ${d.label}: ${d.valueDisplay} (${formatSourceLabel(d.source)})`,
      ),
      '',
      'RANKED CROP OPTIONS:',
      ...recommendation.rankedCrops.slice(0, 10).map((c) => {
        const marketLine = c.profitProfile
          ? `\n   Market: ${c.profitProfile.marketOrientation} — ${c.profitProfile.valueDrivers}\n   Risk caveat: ${c.profitProfile.costAndRiskNote}`
          : '';
        return `${c.rankOrder}. ${c.cropName} — ${c.suitabilityTier.replace('_', ' ')} (${c.suitabilityScore}/100)\n   Helped: ${c.positiveFactors.join('; ')}\n   Constraints: ${c.constrainingFactors.join('; ') || 'None noted'}${marketLine}`;
      }),
      '',
      'SOIL & FERTILIZER GUIDANCE:',
      recommendation.fertilizerGuidance.rateDisclaimer,
      ...recommendation.fertilizerGuidance.whatResultSuggests.map(
        (g) => `- ${g.nutrientOrTopic} (${g.statusLabel}): ${g.practicalNextStep}`,
      ),
      '',
      'NOTE: Informational planning guidance only. Confirm with a local agronomist or extension office.',
    ];
    return lines.join('\n');
  };

  const handleCopySummary = async () => {
    try {
      await navigator.clipboard.writeText(buildPlainTextSummary());
      setCopiedNotice(true);
      setTimeout(() => setCopiedNotice(false), 3000);
    } catch {
      // Fallback ignored cleanly
    }
  };

  const handleDownloadTxt = () => {
    const content = buildPlainTextSummary();
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `soilwise-${recommendation.farmName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${assessment.testDate}.txt`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-8">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBackToHistory}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#48534B] hover:text-[#1B4332] cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to history</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={handleCopySummary}>
            {copiedNotice ? (
              <Check className="h-3.5 w-3.5 text-[#184E32]" aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{copiedNotice ? 'Copied summary' : 'Copy share text'}</span>
          </Button>
          <Button variant="secondary" size="sm" onClick={handleDownloadTxt}>
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Export report</span>
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => window.print()}
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Print</span>
          </Button>
        </div>
      </div>

      <PageHeader
        kicker={
          recommendation.isDemoData
            ? `Illustrative Demo Report · ${recommendation.farmRegion}`
            : `Assessment Report · ${recommendation.farmRegion}`
        }
        title={recommendation.farmName}
        description={recommendation.summary}
        action={
          <Button
            variant="secondary"
            size="sm"
            onClick={() => onNewAssessment(assessment.farmId)}
            className="no-print"
          >
            <ClipboardPlus className="h-4 w-4" aria-hidden="true" />
            <span>New test for this farm</span>
          </Button>
        }
      />

      {recommendation.isDemoData && (
        <InlineAlert tone="warning" title="Illustrative sample assessment">
          This report comes from Local Demo Mode sample data. Do not use sample fertilizer or crop notes as advice for a real field.
        </InlineAlert>
      )}

      {/* Geographic & Climate Profile + Recorded Soil Inputs */}
      <div
        className={
          recommendation.geoContext
            ? 'grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch'
            : ''
        }
      >
        {recommendation.geoContext && (
          <Card padding="md" className="lg:col-span-7 flex flex-col justify-between space-y-4">
            <div className="space-y-4">
              <BiomeIllustrationBanner biome={recommendation.geoContext.biome} />
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#1B4332]">
                    <Compass className="h-4 w-4 text-[#4A7C59] shrink-0" aria-hidden="true" />
                    <span>Geographic &amp; Climate Profile</span>
                  </div>
                  <h2 className="font-display text-xl font-semibold text-[#1C241E] mt-0.5">
                    {recommendation.geoContext.biomeLabel}
                  </h2>
                  <p className="text-xs text-[#48534B] flex items-center gap-1.5 mt-1">
                    <MapPin className="h-3.5 w-3.5 text-[#4A7C59] shrink-0" aria-hidden="true" />
                    <span>{recommendation.geoContext.formattedAddress}</span>
                  </p>
                </div>
                <div className="font-mono-tabular text-xs text-[#646F67] shrink-0">
                  {recommendation.geoContext.latitude.toFixed(4)},{' '}
                  {recommendation.geoContext.longitude.toFixed(4)}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-[#DED8CB]">
                <div>
                  <p className="text-xs text-[#646F67]">Elevation</p>
                  <p className="font-mono-tabular text-sm font-semibold text-[#1C241E] mt-0.5">
                    {recommendation.geoContext.elevationMeters !== null
                      ? `${Math.round(recommendation.geoContext.elevationMeters)} m`
                      : 'Unavailable'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#646F67]">Annual rainfall</p>
                  <p className="font-mono-tabular text-sm font-semibold text-[#1C241E] mt-0.5">
                    {recommendation.geoContext.annualRainfallMm !== null
                      ? `~${Math.round(recommendation.geoContext.annualRainfallMm)} mm/yr`
                      : 'Unavailable'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#646F67]">Mean / range temp</p>
                  <p className="font-mono-tabular text-sm font-semibold text-[#1C241E] mt-0.5">
                    {recommendation.geoContext.meanAnnualTempC !== null
                      ? `${recommendation.geoContext.meanAnnualTempC.toFixed(1)}°C`
                      : 'Unavailable'}
                    {recommendation.geoContext.coldestMonthTempC !== null &&
                      recommendation.geoContext.warmestMonthTempC !== null && (
                        <span className="text-xs font-normal text-[#646F67]">
                          {' '}
                          ({Math.round(recommendation.geoContext.coldestMonthTempC)}–
                          {Math.round(recommendation.geoContext.warmestMonthTempC)}°C)
                        </span>
                      )}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#646F67]">Natural moisture</p>
                  <p className="text-sm font-semibold text-[#1C241E] mt-0.5">
                    {formatWaterRegimeLabel(recommendation.geoContext.inferredWaterRegime)}
                  </p>
                </div>
              </div>
              <SeasonalClimateProfileChart geo={recommendation.geoContext} />
            </div>

            <div className="text-xs text-[#48534B] leading-relaxed space-y-1 pt-2 border-t border-[#DED8CB]">
              <p>{recommendation.geoContext.biomeSummary}</p>
              <p className="text-[#646F67]">
                {recommendation.geoContext.climateZoneNotes} Source:{' '}
                {recommendation.geoContext.climateDataSource}.
              </p>
            </div>
          </Card>
        )}

        {/* Recorded Soil Inputs & Data Quality Summary */}
        <Card
          padding="md"
          className={`${recommendation.geoContext ? 'lg:col-span-5' : ''} flex flex-col justify-between space-y-4`}
        >
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-semibold text-[#1C241E]">
                Soil inputs &amp; quality
              </h2>
              <p className="text-xs text-[#48534B] font-mono-tabular">
                {assessment.testDate} · {recommendation.dataQualitySummary.measuredCount} measured
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3.5 pt-2 border-t border-[#EAE5D9]">
              {recommendation.dataQualitySummary.details.map((item) => (
                <div key={item.label} className="space-y-0.5">
                  <p className="text-xs text-[#646F67]">{item.label}</p>
                  <p className="font-mono-tabular text-sm font-semibold text-[#1C241E]">
                    {item.valueDisplay}
                  </p>
                  <p className="text-[11px] text-[#4A7C59] font-medium">
                    {formatSourceLabel(item.source)}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <p className="text-xs text-[#48534B] pt-2 border-t border-[#EAE5D9]">
            <strong>Confidence note:</strong> {recommendation.confidenceExplanation}
          </p>
        </Card>
      </div>

      {/* Insufficient Data State */}
      {recommendation.status === 'insufficient_data' ? (
        <Card padding="lg" className="space-y-4 bg-[#FEF5E6] border border-[#EED299]">
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-[#B45309] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-2">
              <h2 className="font-display text-xl font-semibold text-[#1C241E]">
                Not enough information to rank crops safely
              </h2>
              <p className="text-sm text-[#48534B] leading-relaxed">
                {recommendation.whySummary}
              </p>
            </div>
          </div>

          {recommendation.missingDataNotes.length > 0 && (
            <div className="pt-2 space-y-1.5">
              <p className="text-xs font-semibold text-[#6B3D08]">
                What would unlock a comparison:
              </p>
              <ul className="list-disc pl-5 text-sm text-[#48534B] space-y-1">
                {recommendation.missingDataNotes.map((note) => (
                  <li key={note}>{note}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="pt-2">
            <Button onClick={() => onNewAssessment(assessment.farmId)}>
              Update inputs in a new assessment
            </Button>
          </div>
        </Card>
      ) : (
        <>
          {/* Ranked Crop Options */}
          <section aria-labelledby="ranked-crops-heading" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2
                  id="ranked-crops-heading"
                  className="font-display text-2xl font-semibold text-[#1C241E]"
                >
                  Ranked crop options
                </h2>
                <p className="text-xs text-[#646F67] mt-0.5">
                  Scores (0–100) compare your provided readings against illustrative catalog ranges and are not guaranteed yield predictions.
                </p>
              </div>
              {recommendation.rankedCrops.length > 10 && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowAllCrops((v) => !v)}
                  className="no-print"
                >
                  {showAllCrops
                    ? 'Show top 10 only'
                    : `Show all ${recommendation.rankedCrops.length} evaluated crops`}
                </Button>
              )}
            </div>

            <CropFitComparisonChart crops={recommendation.rankedCrops} />

            <div className="space-y-4">
              {visibleCrops.map((crop) => (
                <CropResultCard
                  key={crop.cropSlug}
                  crop={crop}
                  isCompared={compareSlugs.includes(crop.cropSlug)}
                  onToggleCompare={() => toggleCompareSlug(crop.cropSlug)}
                />
              ))}
            </div>
          </section>

          {/* Side-by-Side Comparison (Responsive Table -> Mobile Stacked Cards) */}
          {cropsToCompare.length >= 2 && (
            <section aria-labelledby="compare-heading" className="space-y-4">
              <div>
                <h2
                  id="compare-heading"
                  className="font-display text-2xl font-semibold text-[#1C241E]"
                >
                  Side-by-side crop comparison
                </h2>
                <p className="text-xs text-[#646F67] mt-0.5">
                  Select 2 to 3 crops above using &ldquo;Compare&rdquo; to inspect trade-offs directly.
                </p>
              </div>

              {/* Desktop Comparison Table */}
              <div className="hidden md:block overflow-x-auto bg-white border border-[#DED8CB] shadow-xs rounded-2xl">
                <table className="w-full text-left text-sm border-collapse">
                  <thead>
                    <tr className="border-b border-[#DED8CB] bg-[#F5F2EA]">
                      <th className="py-3 px-4 font-semibold text-xs text-[#3D4A40] w-44">
                        Criteria
                      </th>
                      {cropsToCompare.map((c) => (
                        <th key={c.cropSlug} className="py-3 px-4 font-semibold text-[#1C241E]">
                          #{c.rankOrder} {c.cropName}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1B4332]/10">
                    <tr>
                      <td className="py-3 px-4 text-xs font-medium text-[#646F67]">
                        Suitability
                      </td>
                      {cropsToCompare.map((c) => (
                        <td key={c.cropSlug} className="py-3 px-4">
                          <div className="flex items-center gap-2">
                            <SuitabilityTag tier={c.suitabilityTier} />
                            <span className="font-mono-tabular text-xs text-[#48534B]">
                              {c.suitabilityScore}/100
                            </span>
                          </div>
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-3 px-4 text-xs font-medium text-[#646F67]">
                        Key positives
                      </td>
                      {cropsToCompare.map((c) => (
                        <td key={c.cropSlug} className="py-3 px-4 text-xs text-[#1C241E] align-top">
                          {c.positiveFactors.slice(0, 2).join(' ')}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-3 px-4 text-xs font-medium text-[#646F67]">
                        Constraints
                      </td>
                      {cropsToCompare.map((c) => (
                        <td key={c.cropSlug} className="py-3 px-4 text-xs text-[#48534B] align-top">
                          {c.constrainingFactors.length > 0
                            ? c.constrainingFactors.join(' ')
                            : 'No major constraints flagged from available data.'}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-3 px-4 text-xs font-medium text-[#646F67]">
                        Water &amp; timing
                      </td>
                      {cropsToCompare.map((c) => (
                        <td key={c.cropSlug} className="py-3 px-4 text-xs text-[#48534B] align-top">
                          {c.waterConsideration} {c.typicalDurationDays && `(${c.typicalDurationDays})`}
                        </td>
                      ))}
                    </tr>
                    {cropsToCompare.some((c) => Boolean(c.profitProfile)) && (
                      <tr>
                        <td className="py-3 px-4 text-xs font-medium text-[#646F67]">
                          Market &amp; cost focus
                        </td>
                        {cropsToCompare.map((c) => (
                          <td key={c.cropSlug} className="py-3 px-4 text-xs text-[#48534B] align-top">
                            {c.profitProfile ? (
                              <>
                                <span className="font-medium text-[#1C241E]">
                                  {c.profitProfile.marketOrientation}
                                </span>
                                {' — '}
                                {c.profitProfile.costAndRiskNote}
                              </>
                            ) : (
                              'Confirm regional buyer demand locally.'
                            )}
                          </td>
                        ))}
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Mobile Stacked Comparison Cards */}
              <div className="md:hidden space-y-3">
                {cropsToCompare.map((c) => (
                  <Card key={c.cropSlug} padding="sm" className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#1C241E]">
                        #{c.rankOrder} {c.cropName}
                      </span>
                      <SuitabilityTag tier={c.suitabilityTier} />
                    </div>
                    <div className="text-xs space-y-1.5 text-[#48534B]">
                      <p>
                        <strong className="text-[#1C241E]">Positives:</strong>{' '}
                        {c.positiveFactors[0]}
                      </p>
                      <p>
                        <strong className="text-[#1C241E]">Constraints:</strong>{' '}
                        {c.constrainingFactors[0] || 'None flagged from current inputs.'}
                      </p>
                      <p>
                        <strong className="text-[#1C241E]">Duration:</strong>{' '}
                        {c.typicalDurationDays}
                      </p>
                    </div>
                  </Card>
                ))}
              </div>
            </section>
          )}
        </>
      )}

      {/* Why This Recommendation + Missing Data */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card padding="md" className="space-y-3">
          <div className="flex items-center gap-2 text-[#1B4332]">
            <HelpCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <h2 className="font-display text-lg font-semibold text-[#1C241E]">
              Why this recommendation?
            </h2>
          </div>
          <p className="text-sm text-[#48534B] leading-relaxed">
            {recommendation.whySummary}
          </p>
          <div className="pt-2 border-t border-[#EAE5D9] space-y-1.5">
            <p className="text-xs font-semibold text-[#1C241E]">
              Missing data that could change rankings:
            </p>
            {recommendation.missingDataNotes.length === 0 ? (
              <p className="text-xs text-[#184E32]">
                All primary soil and field signals were provided for this assessment.
              </p>
            ) : (
              <ul className="list-disc pl-4 text-xs text-[#48534B] space-y-1">
                {recommendation.missingDataNotes.map((note) => (
                  <li key={note}>{note}</li>
                ))}
              </ul>
            )}
          </div>
        </Card>

        <Card padding="md" className="space-y-3">
          <div className="flex items-center gap-2 text-[#1B4332]">
            <Sprout className="h-4 w-4 shrink-0" aria-hidden="true" />
            <h2 className="font-display text-lg font-semibold text-[#1C241E]">
              What to verify locally
            </h2>
          </div>
          <ul className="list-disc pl-4 text-sm text-[#48534B] space-y-1.5 leading-relaxed">
            {recommendation.verifyLocally.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <div className="pt-2 border-t border-[#EAE5D9] space-y-1 text-xs text-[#646F67]">
            <p className="font-semibold text-[#48534B]">Catalog &amp; scoring assumptions:</p>
            {recommendation.assumptions.map((a) => (
              <p key={a}>· {a}</p>
            ))}
          </div>
        </Card>
      </section>

      {/* Fertilizer & Soil Improvement Guidance */}
      <section aria-labelledby="fertilizer-guidance-heading" className="space-y-4">
        <div className="space-y-1">
          <h2
            id="fertilizer-guidance-heading"
            className="font-display text-2xl font-semibold text-[#1C241E]"
          >
            Soil &amp; fertilizer guidance
          </h2>
          <p className="text-sm text-[#48534B]">
            Practical soil-health next steps based strictly on your recorded readings.
          </p>
        </div>

        <InlineAlert
          tone={recommendation.fertilizerGuidance.isIllustrative ? 'warning' : 'info'}
          title={
            recommendation.fertilizerGuidance.isIllustrative
              ? 'Illustrative Demo Guidance — Not a Real Prescription'
              : 'No Exact Dosages Invented'
          }
        >
          {recommendation.fertilizerGuidance.rateDisclaimer}
        </InlineAlert>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <Card padding="md" className="lg:col-span-2 space-y-4">
            <h3 className="font-display text-base font-semibold text-[#1C241E]">
              What the result suggests
            </h3>
            {recommendation.fertilizerGuidance.whatResultSuggests.length === 0 ? (
              <p className="text-sm text-[#48534B]">
                No measured or estimated soil chemistry readings were provided, so nutrient-specific guidance is withheld. Obtain a basic lab or test-kit reading for pH and N/P/K before applying amendments.
              </p>
            ) : (
              <div className="divide-y divide-[#EAE5D9]">
                {recommendation.fertilizerGuidance.whatResultSuggests.map((item) => (
                  <div key={item.nutrientOrTopic} className="py-3 first:pt-0 last:pb-0 space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-sm text-[#1C241E]">
                        {item.nutrientOrTopic}
                      </span>
                      <span className="font-mono-tabular text-xs text-[#4A7C59] font-medium">
                        {item.statusLabel}
                      </span>
                    </div>
                    <p className="text-xs text-[#48534B] leading-relaxed">
                      {item.plainExplanation}
                    </p>
                    <p className="text-xs text-[#1C241E] leading-relaxed pt-0.5">
                      <strong>Next step:</strong> {item.practicalNextStep}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card padding="md" className="space-y-4 bg-[#F5F2EA] border border-[#DED8CB]">
            <div className="space-y-2">
              <h3 className="font-display text-base font-semibold text-[#1C241E]">
                What is still unknown
              </h3>
              <ul className="list-disc pl-4 text-xs text-[#48534B] space-y-1.5 leading-relaxed">
                {recommendation.fertilizerGuidance.whatIsStillUnknown.map((u) => (
                  <li key={u}>{u}</li>
                ))}
              </ul>
            </div>

            <div className="pt-3 border-t border-[#DED8CB] space-y-2">
              <h3 className="font-display text-base font-semibold text-[#1C241E]">
                What to check locally
              </h3>
              <ul className="list-disc pl-4 text-xs text-[#48534B] space-y-1.5 leading-relaxed">
                {recommendation.fertilizerGuidance.whatToCheckLocally.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
            </div>
          </Card>
        </div>
      </section>
    </div>
  );
}

function CropResultCard({
  crop,
  isCompared,
  onToggleCompare,
}: {
  crop: RankedCropItem;
  isCompared: boolean;
  onToggleCompare: () => void;
}) {
  return (
    <Card
      padding="md"
      className={crop.rankOrder === 1 ? 'border-[#4A7C59]' : ''}
    >
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 pb-3 border-b border-[#EAE5D9]">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono-tabular text-xs font-semibold text-[#4A7C59]">
                Rank #{crop.rankOrder}
              </span>
              <h3 className="font-display text-xl font-semibold text-[#1C241E]">
                {crop.cropName}
              </h3>
              <span className="text-xs italic text-[#646F67]">
                {crop.botanicalName}
              </span>
            </div>
            <p className="text-xs text-[#646F67]">
              {crop.category} · {crop.sourceName}
              {crop.isIllustrative ? ' (Illustrative profile)' : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <SuitabilityTag tier={crop.suitabilityTier} />
            <span className="font-mono-tabular text-xs font-semibold text-[#1C241E]">
              {crop.suitabilityScore}/100
            </span>
            <button
              type="button"
              onClick={onToggleCompare}
              aria-pressed={isCompared}
              className={`no-print text-xs font-medium px-2.5 py-1.5 rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                isCompared
                  ? 'bg-[#1B4332] text-[#FAF8F3] border border-[#1B4332]'
                  : 'bg-[#F5F2EA] border border-[#DED8CB] text-[#1C241E] hover:bg-white'
              }`}
            >
              {isCompared ? 'In comparison' : 'Compare'}
            </button>
          </div>
        </div>

        <p className="text-sm text-[#48534B]">{crop.tierExplanation}</p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="space-y-1.5">
            <p className="font-semibold text-[#184E32] flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Factors helping this crop</span>
            </p>
            <ul className="space-y-1 text-[#39453C] pl-5 list-disc leading-relaxed">
              {crop.positiveFactors.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
          </div>

          <div className="space-y-1.5">
            <p className="font-semibold text-[#854D0E] flex items-center gap-1.5">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Constraints &amp; cautions</span>
            </p>
            {crop.constrainingFactors.length === 0 ? (
              <p className="text-[#48534B] pl-5">
                No major constraints flagged from the inputs provided.
              </p>
            ) : (
              <ul className="space-y-1 text-[#48534B] pl-5 list-disc leading-relaxed">
                {crop.constrainingFactors.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="pt-3 border-t border-[#EAE5D9] grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-[#48534B]">
          <div className="flex items-start gap-2">
            <Droplets className="h-3.5 w-3.5 text-[#4A7C59] mt-0.5 shrink-0" aria-hidden="true" />
            <span>{crop.waterConsideration}</span>
          </div>
          <div>
            <span>{crop.seasonConsideration}</span>
          </div>
        </div>

        {crop.profitProfile && (
          <div className="pt-3 border-t border-[#EAE5D9] space-y-2 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-semibold text-[#1B4332]">
                <TrendingUp className="h-3.5 w-3.5 text-[#4A7C59] shrink-0" aria-hidden="true" />
                <span>Market outlook: {crop.profitProfile.marketOrientation}</span>
              </div>
              <ProfitTierLabel tier={crop.profitProfile.profitabilityTier} />
            </div>
            <p className="text-[#39453C] leading-relaxed">
              <strong className="text-[#1C241E]">Value drivers:</strong>{' '}
              {crop.profitProfile.valueDrivers}
            </p>
            <p className="text-[#48534B] leading-relaxed">
              <strong className="text-[#1C241E]">Cost &amp; risk caveat:</strong>{' '}
              {crop.profitProfile.costAndRiskNote}
            </p>
          </div>
        )}

        <p className="text-xs text-[#646F67] pt-2 border-t border-[#EAE5D9]">
          <strong className="text-[#48534B]">Field note &amp; limits:</strong> {crop.guidanceSummary} {crop.limitations}
        </p>
      </div>
    </Card>
  );
}

function ProfitTierLabel({ tier }: { tier: ProfitabilityTier }) {
  const config: Record<ProfitabilityTier, { label: string; classes: string }> = {
    high_margin_intensive: {
      label: 'High-margin intensive',
      classes: 'bg-[#EBF3EC] text-[#184E32] border-[#B7D7BD]',
    },
    steady_market_demand: {
      label: 'Steady market demand',
      classes: 'bg-[#F2EFE6] text-[#1C241E] border-[#C6BFAE]',
    },
    low_input_resilient: {
      label: 'Low-input resilient',
      classes: 'bg-[#FEF5E6] text-[#854D0E] border-[#EED299]',
    },
  };
  const { label, classes } = config[tier];
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 text-[11px] font-semibold rounded-lg border whitespace-nowrap shrink-0 ${classes}`}
    >
      {label}
    </span>
  );
}

function formatWaterRegimeLabel(w: WaterAvailability): string {
  switch (w) {
    case 'rainfed_low':
      return 'Dry / low natural rain';
    case 'rainfed_moderate':
      return 'Moderate seasonal rain';
    case 'rainfed_high':
      return 'Abundant / humid rain';
    case 'irrigated':
      return 'Irrigated';
    default:
      return 'Confirm locally';
  }
}
