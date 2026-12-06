import React from 'react';
import {
  ArrowRight,
  ClipboardPlus,
  History,
  MapPin,
  Plus,
  Sprout,
} from 'lucide-react';
import type { FarmProfile, SavedAssessmentBundle, UserProfile } from '../../lib/types';
import { WorkspaceVisualSummary } from '../ui/BiomeVisuals';
import { Button, Card, EmptyState, PageHeader, SuitabilityTag } from '../ui/Primitives';

interface DashboardPageProps {
  profile: UserProfile;
  farms: FarmProfile[];
  bundles: SavedAssessmentBundle[];
  hasDraftAssessment: boolean;
  onStartAssessment: (farmId?: string) => void;
  onResumeDraft: () => void;
  onOpenFarms: () => void;
  onOpenResult: (assessmentId: string) => void;
  onOpenHistory: () => void;
}

export function DashboardPage({
  profile,
  farms,
  bundles,
  hasDraftAssessment,
  onStartAssessment,
  onResumeDraft,
  onOpenFarms,
  onOpenResult,
  onOpenHistory,
}: DashboardPageProps) {
  const firstName = profile.fullName?.split(' ')[0] || 'Farmer';
  const recentBundles = bundles.slice(0, 4);
  const mappedClimatesCount = farms.filter((f) => Boolean(f.geoContext)).length;

  return (
    <div className="space-y-8">
      <PageHeader
        kicker="Workspace"
        title={`Welcome back, ${firstName}`}
        description="Pin a farm location for biome-matched crops or log lab readings to compare recommendations across seasons."
        action={
          <Button size="lg" onClick={() => onStartAssessment(farms[0]?.id)}>
            <ClipboardPlus className="h-4 w-4" aria-hidden="true" />
            <span>Start a soil assessment</span>
          </Button>
        }
      />

      {/* Continue where you left off (only shown if a real draft exists) */}
      {hasDraftAssessment && (
        <Card padding="sm" className="bg-[#EBF3EC] border border-[#B7D7BD]">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="space-y-0.5">
              <p className="text-xs font-semibold text-[#1B4332]">
                Saved assessment draft
              </p>
              <p className="text-sm text-[#48534B]">
                You have an unfinished soil assessment ready to review and submit.
              </p>
            </div>
            <Button size="sm" variant="secondary" onClick={onResumeDraft}>
              <span>Continue draft</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          </div>
        </Card>
      )}

      {/* Workspace Summary Row */}
      {(farms.length > 0 || bundles.length > 0) && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card padding="sm" className="flex items-baseline justify-between gap-4">
            <span className="text-xs font-medium text-[#646F67]">Saved plots</span>
            <span className="font-mono-tabular text-2xl font-semibold text-[#1C241E]">
              {farms.length}
            </span>
          </Card>
          <Card padding="sm" className="flex items-baseline justify-between gap-4">
            <span className="text-xs font-medium text-[#646F67]">Assessments run</span>
            <span className="font-mono-tabular text-2xl font-semibold text-[#1C241E]">
              {bundles.length}
            </span>
          </Card>
          <Card padding="sm" className="flex items-baseline justify-between gap-4">
            <span className="text-xs font-medium text-[#646F67]">Climates mapped</span>
            <span className="font-mono-tabular text-2xl font-semibold text-[#1B4332]">
              {mappedClimatesCount}
            </span>
          </Card>
        </div>
      )}

      {/* Visual Farm & Crop Analytics */}
      {(farms.length > 0 || bundles.length > 0) && (
        <WorkspaceVisualSummary
          farms={farms}
          bundles={bundles}
          onOpenResult={onOpenResult}
        />
      )}

      {/* Brand New User Empty State */}
      {farms.length === 0 && bundles.length === 0 ? (
        <EmptyState
          icon={Sprout}
          title="Pin a farm or start a location check"
          description="Paste a Google Maps link or save a plot profile to detect your climate and get 5–10 crop options—even with zero lab soil readings."
          action={
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Button onClick={() => onStartAssessment()}>
                <ClipboardPlus className="h-4 w-4" aria-hidden="true" />
                <span>Quick location assessment</span>
              </Button>
              <Button variant="secondary" onClick={onOpenFarms}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Create farm profile</span>
              </Button>
            </div>
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Saved Farms Section */}
          <section aria-labelledby="saved-farms-heading" className="lg:col-span-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2
                id="saved-farms-heading"
                className="font-display text-xl font-semibold text-[#1C241E]"
              >
                Your farms ({farms.length})
              </h2>
              <Button variant="ghost" size="sm" onClick={onOpenFarms}>
                Manage farms
              </Button>
            </div>

            {farms.length === 0 ? (
              <Card padding="md" className="space-y-3">
                <p className="text-sm text-[#48534B]">
                  No farm profiles saved yet.
                </p>
                <Button size="sm" onClick={onOpenFarms}>
                  Add a farm
                </Button>
              </Card>
            ) : (
              <div className="space-y-3">
                {farms.slice(0, 4).map((farm) => (
                  <Card key={farm.id} padding="sm" className="space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="font-semibold text-[#1C241E] truncate">
                          {farm.name}
                        </h3>
                        <p className="text-xs text-[#646F67] truncate">
                          {farm.countryRegion}
                          {farm.administrativeArea ? ` · ${farm.administrativeArea}` : ''}
                        </p>
                      </div>
                      {farm.areaValue !== null && (
                        <span className="font-mono-tabular text-xs text-[#48534B] whitespace-nowrap shrink-0">
                          {farm.areaValue} {farm.areaUnit}
                        </span>
                      )}
                    </div>

                    <div className="text-xs text-[#48534B] flex flex-wrap gap-x-2.5 gap-y-1">
                      {farm.geoContext && (
                        <>
                          <span className="font-medium text-[#1B4332]">
                            {farm.geoContext.biomeLabel}
                          </span>
                          <span aria-hidden="true">·</span>
                        </>
                      )}
                      <span>Texture: {farm.soilTexture === 'unknown' ? 'Not set' : farm.soilTexture}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        Water:{' '}
                        {farm.waterAvailability === 'unknown'
                          ? 'Not set'
                          : farm.waterAvailability.replace('_', ' ')}
                      </span>
                    </div>

                    <div className="pt-1 flex items-center justify-between gap-2 border-t border-[#1B4332]/10">
                      <button
                        type="button"
                        onClick={() => onStartAssessment(farm.id)}
                        className="text-xs font-semibold text-[#1B4332] hover:underline inline-flex items-center gap-1 cursor-pointer py-1"
                      >
                        <ClipboardPlus className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>New assessment</span>
                      </button>
                      <button
                        type="button"
                        onClick={onOpenFarms}
                        className="text-xs text-[#48534B] hover:text-[#1C241E] cursor-pointer py-1"
                      >
                        Edit plot
                      </button>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </section>

          {/* Recent Recommendations Section */}
          <section
            aria-labelledby="recent-recs-heading"
            className="lg:col-span-7 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2
                id="recent-recs-heading"
                className="font-display text-xl font-semibold text-[#1C241E]"
              >
                Recent recommendations ({bundles.length})
              </h2>
              {bundles.length > 0 && (
                <Button variant="ghost" size="sm" onClick={onOpenHistory}>
                  <History className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>View all history</span>
                </Button>
              )}
            </div>

            {recentBundles.length === 0 ? (
              <Card padding="md" className="space-y-3">
                <div className="flex items-center gap-2 text-[#1B4332] font-medium text-sm">
                  <MapPin className="h-4 w-4" aria-hidden="true" />
                  <span>Ready for your first assessment</span>
                </div>
                <p className="text-sm text-[#48534B] leading-relaxed">
                  Your farms are set up. Enter a recent soil test or field observations to generate a ranked crop comparison.
                </p>
                <Button size="sm" onClick={() => onStartAssessment(farms[0]?.id)}>
                  Start soil assessment
                </Button>
              </Card>
            ) : (
              <div className="space-y-3">
                {recentBundles.map(({ assessment, recommendation }) => {
                  const top = recommendation.rankedCrops[0];
                  return (
                    <Card key={assessment.id} padding="sm" className="space-y-2.5">
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-semibold text-[#1C241E]">
                              {recommendation.farmName}
                            </h3>
                            <span className="font-mono-tabular text-xs text-[#646F67]">
                              · {assessment.testDate}
                            </span>
                          </div>
                          <p className="text-xs text-[#646F67]">
                            {recommendation.dataQualitySummary.measuredCount} measured ·{' '}
                            {recommendation.dataQualitySummary.estimatedCount} estimated ·{' '}
                            {recommendation.dataQualitySummary.unknownCount} unknown
                          </p>
                        </div>

                        {top ? (
                          <SuitabilityTag tier={top.suitabilityTier} />
                        ) : (
                          <span className="text-xs font-medium text-[#854D0E] bg-[#FEF5E6] border border-[#EED299] px-2.5 py-1 rounded-lg whitespace-nowrap">
                            More data needed
                          </span>
                        )}
                      </div>

                      <p className="text-sm text-[#48534B] leading-relaxed">
                        {top
                          ? `Top ranked: ${top.cropName} (score ${top.suitabilityScore}/100) — ${recommendation.summary}`
                          : recommendation.summary}
                      </p>

                      <div className="pt-1 border-t border-[#1B4332]/10 flex items-center justify-between">
                        <button
                          type="button"
                          onClick={() => onOpenResult(assessment.id)}
                          className="text-xs font-semibold text-[#1B4332] hover:underline inline-flex items-center gap-1 cursor-pointer py-1"
                        >
                          <span>Open recommendation report</span>
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </Card>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
