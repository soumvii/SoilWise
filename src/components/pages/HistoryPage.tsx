import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  ClipboardPlus,
  History as HistoryIcon,
  Search,
  Trash2,
} from 'lucide-react';
import { formatSourceLabel } from '../../lib/recommendationEngine';
import type { FarmProfile, SavedAssessmentBundle } from '../../lib/types';
import {
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  InlineAlert,
  PageHeader,
  SuitabilityTag,
  inputBaseClasses,
} from '../ui/Primitives';

interface HistoryPageProps {
  farms: FarmProfile[];
  bundles: SavedAssessmentBundle[];
  loading: boolean;
  error: string | null;
  onOpenResult: (assessmentId: string) => void;
  onDeleteBundle: (assessmentId: string) => Promise<void>;
  onNewAssessment: () => void;
}

export function HistoryPage({
  farms,
  bundles,
  loading,
  error,
  onOpenResult,
  onDeleteBundle,
  onNewAssessment,
}: HistoryPageProps) {
  const [farmFilter, setFarmFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [bundleToDelete, setBundleToDelete] = useState<SavedAssessmentBundle | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return bundles.filter(({ assessment, recommendation }) => {
      if (farmFilter !== 'all' && assessment.farmId !== farmFilter) return false;
      if (!q) return true;
      const topCrop = recommendation.rankedCrops[0]?.cropName.toLowerCase() ?? '';
      return (
        recommendation.farmName.toLowerCase().includes(q) ||
        topCrop.includes(q) ||
        assessment.notes.toLowerCase().includes(q)
      );
    });
  }, [bundles, farmFilter, searchQuery]);

  const comparedBundles = useMemo(
    () => bundles.filter((b) => compareIds.includes(b.assessment.id)),
    [bundles, compareIds],
  );

  const toggleCompare = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 2) return [prev[1], id];
      return [...prev, id];
    });
  };

  const handleConfirmDelete = async () => {
    if (!bundleToDelete) return;
    setDeleting(true);
    try {
      await onDeleteBundle(bundleToDelete.assessment.id);
      setActionNotice(
        `Removed assessment from ${bundleToDelete.assessment.testDate} for ${bundleToDelete.recommendation.farmName}.`,
      );
      setCompareIds((prev) =>
        prev.filter((id) => id !== bundleToDelete.assessment.id),
      );
      setBundleToDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Assessment archive"
        title="Recommendation history"
        description="Reopen past soil assessments, inspect whether values were measured or estimated, and compare two assessments side by side."
        action={
          <Button onClick={onNewAssessment}>
            <ClipboardPlus className="h-4 w-4" aria-hidden="true" />
            <span>New assessment</span>
          </Button>
        }
      />

      {error && <InlineAlert tone="error">{error}</InlineAlert>}
      {actionNotice && <InlineAlert tone="success">{actionNotice}</InlineAlert>}

      {loading ? (
        <div className="space-y-3" aria-busy="true">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-24 bg-[#EAE5D9] rounded-2xl animate-pulse"
            />
          ))}
        </div>
      ) : bundles.length === 0 ? (
        <EmptyState
          icon={HistoryIcon}
          title="No saved assessments yet"
          description="Once you complete a soil assessment, your soil readings and crop recommendations will be listed here for easy comparison across seasons."
          action={
            <Button onClick={onNewAssessment}>Run your first assessment</Button>
          }
        />
      ) : (
        <>
          {/* Filter Controls */}
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search
                className="h-4 w-4 text-[#646F67] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                aria-label="Search assessments by farm, crop, or notes"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by farm name, top crop, or notes..."
                className={`${inputBaseClasses} pl-10`}
              />
            </div>

            <select
              aria-label="Filter assessments by farm"
              value={farmFilter}
              onChange={(e) => setFarmFilter(e.target.value)}
              className={`${inputBaseClasses} sm:w-64`}
            >
              <option value="all">All farms ({bundles.length})</option>
              {farms.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          </div>

          {/* Inline 2-Assessment Comparison Drawer */}
          {comparedBundles.length === 2 && (
            <Card padding="md" className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-lg font-semibold text-[#1C241E]">
                  Comparing two assessments
                </h2>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setCompareIds([])}
                >
                  Clear comparison
                </Button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-[#1B4332]/12">
                {comparedBundles.map(({ assessment, recommendation }) => (
                  <div
                    key={assessment.id}
                    className="space-y-1.5 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-sm text-[#1C241E]">
                        {recommendation.farmName}
                      </span>
                      <span className="font-mono-tabular text-[#646F67]">
                        {assessment.testDate}
                      </span>
                    </div>
                    <p className="text-[#48534B]">
                      pH: <strong className="font-mono-tabular">{assessment.soilPh ?? 'Unknown'}</strong> ·
                      N: <strong className="font-mono-tabular">{assessment.nitrogenValue !== null ? `${assessment.nitrogenValue} ${assessment.nitrogenUnit}` : 'Unknown'}</strong> ·
                      P: <strong className="font-mono-tabular">{assessment.phosphorusValue !== null ? `${assessment.phosphorusValue} ${assessment.phosphorusUnit}` : 'Unknown'}</strong> ·
                      K: <strong className="font-mono-tabular">{assessment.potassiumValue !== null ? `${assessment.potassiumValue} ${assessment.potassiumUnit}` : 'Unknown'}</strong>
                    </p>
                    <p className="text-[#1B4332] font-medium">
                      Top crop:{' '}
                      {recommendation.rankedCrops[0]?.cropName ??
                        'Insufficient data'}
                    </p>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {filtered.length === 0 ? (
            <Card padding="md" className="text-center text-sm text-[#48534B]">
              No assessments match your current search or farm filter.
            </Card>
          ) : (
            <div className="space-y-3">
              {filtered.map(({ assessment, recommendation }) => {
                const topCrop = recommendation.rankedCrops[0];
                const isSelectedForCompare = compareIds.includes(assessment.id);
                return (
                  <Card key={assessment.id} padding="md" className="space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="font-display text-lg font-semibold text-[#1C241E]">
                            {recommendation.farmName}
                          </h2>
                          <span className="font-mono-tabular text-xs text-[#646F67]">
                            · {assessment.testDate}
                          </span>
                          {recommendation.isDemoData && (
                            <span className="text-[11px] font-medium text-[#854D0E]">
                              · Sample demo record
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#48534B]">
                          {topCrop
                            ? `Top recommendation: ${topCrop.cropName} (${topCrop.suitabilityScore}/100)`
                            : 'Insufficient data for ranking'}
                        </p>
                      </div>

                      {topCrop && <SuitabilityTag tier={topCrop.suitabilityTier} />}
                    </div>

                    {/* Data Source Transparency Row */}
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#646F67] pt-1">
                      {recommendation.dataQualitySummary.details.map((d) => (
                        <span key={d.label} className="font-mono-tabular">
                          {d.label}: <strong className="text-[#1C241E]">{d.valueDisplay}</strong>{' '}
                          ({formatSourceLabel(d.source)})
                        </span>
                      ))}
                    </div>

                    <div className="pt-3 border-t border-[#EAE5D9] flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          onClick={() => onOpenResult(assessment.id)}
                        >
                          <span>Open report</span>
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                        <Button
                          size="sm"
                          variant={isSelectedForCompare ? 'primary' : 'secondary'}
                          onClick={() => toggleCompare(assessment.id)}
                        >
                          {isSelectedForCompare ? 'Selected to compare' : 'Compare'}
                        </Button>
                      </div>

                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setBundleToDelete({ assessment, recommendation })}
                        aria-label={`Delete assessment from ${assessment.testDate} for ${recommendation.farmName}`}
                        className="text-[#991B1B] hover:bg-[#FCECEB]/80"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Delete</span>
                      </Button>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </>
      )}

      <ConfirmDialog
        open={Boolean(bundleToDelete)}
        title="Delete saved assessment?"
        description={`Remove the soil assessment recorded on ${bundleToDelete?.assessment.testDate} for "${bundleToDelete?.recommendation.farmName}"? This cannot be undone.`}
        confirmLabel="Delete assessment"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setBundleToDelete(null)}
      />
    </div>
  );
}
