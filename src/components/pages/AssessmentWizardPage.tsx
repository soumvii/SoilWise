import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Compass,
  Edit3,
  FileText,
  FlaskConical,
  MapPin,
  Save,
} from 'lucide-react';
import { formatSourceLabel } from '../../lib/recommendationEngine';
import type {
  AreaUnit,
  AssessmentMode,
  FarmProfile,
  GeoClimateContext,
  MeasurementSource,
  NutrientUnit,
  SeasonOption,
  SoilAssessmentInput,
  SoilTexture,
  WaterAvailability,
} from '../../lib/types';
import { farmProfileSchema, soilAssessmentSchema } from '../../lib/validation';
import { FarmLocationPicker } from '../maps/FarmLocationPicker';
import {
  Button,
  Card,
  FormField,
  InlineAlert,
  PageHeader,
  inputBaseClasses,
} from '../ui/Primitives';

interface AssessmentWizardPageProps {
  farms: FarmProfile[];
  initialFarmId?: string;
  defaultNutrientUnit: NutrientUnit;
  defaultRegion: string;
  defaultAreaUnit: AreaUnit;
  draft: SoilAssessmentInput | null;
  onSaveDraft: (draft: SoilAssessmentInput) => void;
  onClearDraft: () => void;
  onSaveFarm: (
    farm: Omit<FarmProfile, 'id' | 'userId' | 'createdAt' | 'updatedAt'> & {
      id?: string;
    },
  ) => Promise<FarmProfile>;
  onCreateFarmFirst: () => void;
  onSubmitAssessment: (
    farm: FarmProfile,
    input: SoilAssessmentInput,
    attachmentFile?: File | null,
  ) => Promise<void>;
}

interface NutrientFieldState {
  unknown: boolean;
  value: string;
  unit: NutrientUnit;
  source: MeasurementSource;
}

const LAB_STEPS = [
  { num: 1, title: 'Farm & date' },
  { num: 2, title: 'Soil readings' },
  { num: 3, title: 'Water & season' },
  { num: 4, title: 'Review' },
];

const QUICK_STEPS = [
  { num: 1, title: 'Location & basics' },
  { num: 2, title: 'Review & recommend' },
];

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function AssessmentWizardPage({
  farms,
  initialFarmId,
  defaultNutrientUnit,
  defaultRegion,
  defaultAreaUnit,
  draft,
  onSaveDraft,
  onClearDraft,
  onSaveFarm,
  onCreateFarmFirst,
  onSubmitAssessment,
}: AssessmentWizardPageProps) {
  const [assessmentMode, setAssessmentMode] = useState<AssessmentMode>(
    draft?.assessmentMode || 'location_quick',
  );
  const [step, setStep] = useState(1);

  const startingFarmId =
    draft?.farmId && farms.some((f) => f.id === draft.farmId)
      ? draft.farmId
      : initialFarmId && farms.some((f) => f.id === initialFarmId)
        ? initialFarmId
        : farms[0]?.id || '';

  const initialFarm = farms.find((f) => f.id === startingFarmId);

  const [farmId, setFarmId] = useState(startingFarmId);
  const [useNewInlinePlot, setUseNewInlinePlot] = useState<boolean>(
    farms.length === 0,
  );
  const [newPlotName, setNewPlotName] = useState('');
  const [resolvedGeo, setResolvedGeo] = useState<GeoClimateContext | null>(
    draft?.geoContext ?? initialFarm?.geoContext ?? null,
  );
  const [geoChangedOnExistingFarm, setGeoChangedOnExistingFarm] = useState(false);

  const [testDate, setTestDate] = useState(draft?.testDate || todayIso());

  const [nitrogen, setNitrogen] = useState<NutrientFieldState>(() => ({
    unknown: draft ? draft.nitrogenValue === null : false,
    value:
      draft?.nitrogenValue !== null && draft?.nitrogenValue !== undefined
        ? String(draft.nitrogenValue)
        : '',
    unit: draft?.nitrogenUnit || defaultNutrientUnit,
    source: draft?.nitrogenSource || 'lab_report',
  }));

  const [phosphorus, setPhosphorus] = useState<NutrientFieldState>(() => ({
    unknown: draft ? draft.phosphorusValue === null : false,
    value:
      draft?.phosphorusValue !== null && draft?.phosphorusValue !== undefined
        ? String(draft.phosphorusValue)
        : '',
    unit: draft?.phosphorusUnit || defaultNutrientUnit,
    source: draft?.phosphorusSource || 'lab_report',
  }));

  const [potassium, setPotassium] = useState<NutrientFieldState>(() => ({
    unknown: draft ? draft.potassiumValue === null : false,
    value:
      draft?.potassiumValue !== null && draft?.potassiumValue !== undefined
        ? String(draft.potassiumValue)
        : '',
    unit: draft?.potassiumUnit || defaultNutrientUnit,
    source: draft?.potassiumSource || 'lab_report',
  }));

  const [phUnknown, setPhUnknown] = useState(draft ? draft.soilPh === null : false);
  const [phValue, setPhValue] = useState(
    draft?.soilPh !== null && draft?.soilPh !== undefined
      ? String(draft.soilPh)
      : '',
  );
  const [phSource, setPhSource] = useState<MeasurementSource>(
    draft?.phSource || 'lab_report',
  );

  const [soilTexture, setSoilTexture] = useState<SoilTexture>(
    draft?.soilTexture || initialFarm?.soilTexture || 'unknown',
  );
  const [waterAvailability, setWaterAvailability] = useState<WaterAvailability>(
    draft?.waterAvailability || initialFarm?.waterAvailability || 'unknown',
  );
  const [season, setSeason] = useState<SeasonOption>(
    draft?.season || initialFarm?.typicalSeason || 'unknown',
  );
  const [previousCrop, setPreviousCrop] = useState(
    draft?.previousCrop ?? initialFarm?.previousCrop ?? '',
  );
  const [notes, setNotes] = useState(draft?.notes || '');
  const [attachmentNote, setAttachmentNote] = useState(draft?.attachmentNote || '');
  const [attachmentFile, setAttachmentFile] = useState<File | null>(null);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [errorSummary, setErrorSummary] = useState<string | null>(null);
  const [draftSavedNotice, setDraftSavedNotice] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!farmId && farms[0]?.id) {
      setFarmId(farms[0].id);
      if (farms[0].geoContext && !resolvedGeo) {
        setResolvedGeo(farms[0].geoContext);
      }
    }
  }, [farms, farmId, resolvedGeo]);

  useEffect(() => {
    if (farms.length === 0) {
      setUseNewInlinePlot(true);
    }
  }, [farms.length]);

  const handleModeSwitch = (nextMode: AssessmentMode) => {
    if (nextMode === assessmentMode) return;
    setAssessmentMode(nextMode);
    setStep(1);
    setErrors({});
    setErrorSummary(null);
  };

  const handleFarmChange = (newFarmId: string) => {
    setFarmId(newFarmId);
    const chosen = farms.find((f) => f.id === newFarmId);
    if (chosen) {
      setSoilTexture(chosen.soilTexture);
      setWaterAvailability(chosen.waterAvailability);
      setSeason(chosen.typicalSeason);
      setPreviousCrop(chosen.previousCrop);
      setResolvedGeo(chosen.geoContext ?? null);
      setGeoChangedOnExistingFarm(false);
    }
  };

  const handleLocationResolved = (geo: GeoClimateContext) => {
    setResolvedGeo(geo);
    setErrors((prev) => {
      const next = { ...prev };
      delete next.location;
      return next;
    });
    if (useNewInlinePlot) {
      if (!newPlotName.trim()) {
        const area = geo.administrativeArea || geo.country || 'Field';
        setNewPlotName(`${area} Plot`);
      }
    } else {
      setGeoChangedOnExistingFarm(true);
    }
  };

  const buildPayload = (targetFarmId = farmId): SoilAssessmentInput => {
    const parseNum = (raw: string, isUnknown: boolean): number | null => {
      if (isUnknown || raw.trim() === '') return null;
      const n = Number(raw);
      return Number.isNaN(n) ? -9999 : n;
    };

    if (assessmentMode === 'location_quick') {
      return {
        farmId: targetFarmId || 'pending-inline-plot',
        assessmentMode: 'location_quick',
        testDate,
        nitrogenValue: null,
        nitrogenUnit: defaultNutrientUnit,
        nitrogenSource: 'unknown',
        phosphorusValue: null,
        phosphorusUnit: defaultNutrientUnit,
        phosphorusSource: 'unknown',
        potassiumValue: null,
        potassiumUnit: defaultNutrientUnit,
        potassiumSource: 'unknown',
        soilPh: null,
        phSource: 'unknown',
        soilTexture,
        waterAvailability,
        season,
        previousCrop,
        notes,
        geoContext: resolvedGeo,
      };
    }

    return {
      farmId: targetFarmId,
      assessmentMode: 'full_lab',
      testDate,
      nitrogenValue: parseNum(nitrogen.value, nitrogen.unknown),
      nitrogenUnit: nitrogen.unit,
      nitrogenSource: nitrogen.unknown ? 'unknown' : nitrogen.source,
      phosphorusValue: parseNum(phosphorus.value, phosphorus.unknown),
      phosphorusUnit: phosphorus.unit,
      phosphorusSource: phosphorus.unknown ? 'unknown' : phosphorus.source,
      potassiumValue: parseNum(potassium.value, potassium.unknown),
      potassiumUnit: potassium.unit,
      potassiumSource: potassium.unknown ? 'unknown' : potassium.source,
      soilPh: parseNum(phValue, phUnknown),
      phSource: phUnknown ? 'unknown' : phSource,
      soilTexture,
      waterAvailability,
      season,
      previousCrop,
      notes,
      attachmentNote: attachmentNote || undefined,
      attachmentFileName: attachmentFile?.name || draft?.attachmentFileName,
      geoContext: resolvedGeo,
    };
  };

  const validateStep = (currentStep: number): boolean => {
    const nextErrors: Record<string, string> = {};
    setErrorSummary(null);

    if (assessmentMode === 'location_quick') {
      if (currentStep === 1) {
        if (useNewInlinePlot) {
          if (newPlotName.trim().length < 2) {
            nextErrors.newPlotName =
              'Please enter a plot name (at least 2 characters).';
          }
          if (!resolvedGeo) {
            nextErrors.location =
              'Paste a Google Maps link, enter coordinates, search your town, or click on the map so Soilwise can detect your climate.';
          }
        } else {
          const chosen = farms.find((f) => f.id === farmId);
          if (!chosen) {
            nextErrors.farmId = 'Please select a farm profile or pin a new farm location.';
          } else if (!resolvedGeo && !chosen.countryRegion.trim()) {
            nextErrors.location =
              'Resolve a Google Maps location above so Soilwise can detect your biome and rainfall.';
          }
        }
      }
    } else {
      if (currentStep === 1) {
        if (!farmId) nextErrors.farmId = 'Please select a farm profile.';
        if (!/^\d{4}-\d{2}-\d{2}$/.test(testDate)) {
          nextErrors.testDate = 'Please choose a valid soil-test date.';
        }
      }

      if (currentStep === 2) {
        if (!nitrogen.unknown && nitrogen.value.trim() !== '') {
          const val = Number(nitrogen.value);
          if (Number.isNaN(val) || val < 0 || val > 2000) {
            nextErrors.nitrogen = 'Nitrogen must be between 0 and 2000.';
          }
        }
        if (!phosphorus.unknown && phosphorus.value.trim() !== '') {
          const val = Number(phosphorus.value);
          if (Number.isNaN(val) || val < 0 || val > 2000) {
            nextErrors.phosphorus = 'Phosphorus must be between 0 and 2000.';
          }
        }
        if (!potassium.unknown && potassium.value.trim() !== '') {
          const val = Number(potassium.value);
          if (Number.isNaN(val) || val < 0 || val > 4000) {
            nextErrors.potassium = 'Potassium must be between 0 and 4000.';
          }
        }
        if (!phUnknown && phValue.trim() !== '') {
          const val = Number(phValue);
          if (Number.isNaN(val) || val < 2.5 || val > 10.5) {
            nextErrors.soilPh = 'Soil pH must be between 2.5 and 10.5.';
          }
        }
      }
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      setErrorSummary('Please review the highlighted fields before continuing.');
      return false;
    }

    setErrors({});
    return true;
  };

  const steps = assessmentMode === 'location_quick' ? QUICK_STEPS : LAB_STEPS;
  const maxStep = steps.length;

  const handleNext = () => {
    if (!validateStep(step)) return;
    onSaveDraft(buildPayload());
    setStep((s) => Math.min(maxStep, s + 1));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBack = () => {
    setErrors({});
    setErrorSummary(null);
    setStep((s) => Math.max(1, s - 1));
  };

  const handleSaveDraftClick = () => {
    onSaveDraft(buildPayload());
    setDraftSavedNotice(true);
    setTimeout(() => setDraftSavedNotice(false), 3000);
  };

  const handleFinalSubmit = async () => {
    setErrorSummary(null);
    setSubmitting(true);

    try {
      let targetFarm: FarmProfile | undefined;

      if (assessmentMode === 'location_quick' && useNewInlinePlot) {
        if (!resolvedGeo) {
          throw new Error(
            'Please detect your farm location on Google Maps before generating recommendations.',
          );
        }
        const countryRegion =
          [resolvedGeo.administrativeArea, resolvedGeo.country]
            .filter(Boolean)
            .join(', ') ||
          resolvedGeo.formattedAddress ||
          defaultRegion ||
          'Global';

        const validatedFarm = farmProfileSchema.safeParse({
          name: newPlotName.trim(),
          countryRegion,
          administrativeArea: resolvedGeo.administrativeArea || '',
          locationText: resolvedGeo.formattedAddress || '',
          latitude: resolvedGeo.latitude,
          longitude: resolvedGeo.longitude,
          elevationMeters: resolvedGeo.elevationMeters,
          geoContext: resolvedGeo,
          areaValue: null,
          areaUnit: defaultAreaUnit,
          soilTexture,
          waterAvailability,
          typicalSeason: season,
          previousCrop,
          notes,
        });

        if (!validatedFarm.success) {
          throw new Error(
            validatedFarm.error.issues[0]?.message ||
              'Please check your plot name and location.',
          );
        }

        targetFarm = await onSaveFarm(validatedFarm.data);
        setFarmId(targetFarm.id);
        setUseNewInlinePlot(false);
      } else {
        targetFarm = farms.find((f) => f.id === farmId);
        if (!targetFarm) {
          throw new Error('Selected farm profile could not be found.');
        }

        if (geoChangedOnExistingFarm && resolvedGeo) {
          const updatedRegion =
            [resolvedGeo.administrativeArea, resolvedGeo.country]
              .filter(Boolean)
              .join(', ') || targetFarm.countryRegion;
          targetFarm = await onSaveFarm({
            id: targetFarm.id,
            name: targetFarm.name,
            countryRegion: updatedRegion,
            administrativeArea:
              resolvedGeo.administrativeArea || targetFarm.administrativeArea,
            locationText: resolvedGeo.formattedAddress || targetFarm.locationText,
            latitude: resolvedGeo.latitude,
            longitude: resolvedGeo.longitude,
            elevationMeters: resolvedGeo.elevationMeters,
            geoContext: resolvedGeo,
            areaValue: targetFarm.areaValue,
            areaUnit: targetFarm.areaUnit,
            soilTexture: soilTexture !== 'unknown' ? soilTexture : targetFarm.soilTexture,
            waterAvailability:
              waterAvailability !== 'unknown'
                ? waterAvailability
                : targetFarm.waterAvailability,
            typicalSeason: season !== 'unknown' ? season : targetFarm.typicalSeason,
            previousCrop: previousCrop || targetFarm.previousCrop,
            notes: targetFarm.notes,
          });
          setGeoChangedOnExistingFarm(false);
        }
      }

      const payload = buildPayload(targetFarm.id);
      const parsed = soilAssessmentSchema.safeParse(payload);
      if (!parsed.success) {
        const nextErrors: Record<string, string> = {};
        for (const issue of parsed.error.issues) {
          const key = String(issue.path[0] || 'form');
          if (!nextErrors[key]) nextErrors[key] = issue.message;
        }
        setErrors(nextErrors);
        throw new Error(
          parsed.error.issues[0]?.message ||
            'Please review your entries before submitting.',
        );
      }

      await onSubmitAssessment(
        targetFarm,
        parsed.data,
        assessmentMode === 'full_lab' ? attachmentFile : null,
      );
      onClearDraft();
    } catch (err) {
      setErrorSummary(
        err instanceof Error
          ? err.message
          : 'Unable to save assessment right now.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const selectedFarm = farms.find((f) => f.id === farmId) ?? farms[0];

  return (
    <div className="space-y-6 max-w-4xl">
      <PageHeader
        kicker={`Step ${step} of ${maxStep}`}
        title="Crop &amp; soil assessment"
        description="No soil lab test? Start with your Google Maps location and basic water source to see 5–10 regional crops—or switch to Full lab report if you have N, P, K, and pH."
        action={
          <Button variant="secondary" size="sm" onClick={handleSaveDraftClick}>
            <Save className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Save draft</span>
          </Button>
        }
      />

      {/* Mode Switch */}
      <div
        role="tablist"
        aria-label="Assessment input mode"
        className="bg-[#F5F2EA] border border-[#DED8CB] grid grid-cols-1 sm:grid-cols-2 gap-2 p-1.5 rounded-2xl"
      >
        <button
          type="button"
          role="tab"
          aria-selected={assessmentMode === 'location_quick'}
          onClick={() => handleModeSwitch('location_quick')}
          className={`flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all cursor-pointer whitespace-nowrap ${
            assessmentMode === 'location_quick'
              ? 'bg-white text-[#1B4332] shadow-xs'
              : 'text-[#3D4A40] hover:text-[#1C241E] hover:bg-white/50'
          }`}
        >
          <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Location &amp; basics (no soil test)</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={assessmentMode === 'full_lab'}
          onClick={() => handleModeSwitch('full_lab')}
          className={`flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all cursor-pointer whitespace-nowrap ${
            assessmentMode === 'full_lab'
              ? 'bg-white text-[#1B4332] shadow-xs'
              : 'text-[#3D4A40] hover:text-[#1C241E] hover:bg-white/50'
          }`}
        >
          <FlaskConical className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Full soil lab report</span>
        </button>
      </div>

      {draftSavedNotice && (
        <InlineAlert tone="success">
          Draft saved in this browser. You can resume it from your dashboard anytime.
        </InlineAlert>
      )}

      {/* Progress Stepper */}
      <nav
        aria-label="Assessment steps"
        className={`grid gap-2 ${maxStep === 2 ? 'grid-cols-2' : 'grid-cols-4'}`}
      >
        {steps.map((item) => {
          const isCurrent = item.num === step;
          const isDone = item.num < step;
          return (
            <button
              key={item.num}
              type="button"
              onClick={() => {
                if (item.num < step || validateStep(step)) {
                  setStep(item.num);
                }
              }}
              className={`text-left p-2.5 rounded-xl transition-all cursor-pointer ${
                isCurrent
                  ? 'bg-[#1B4332] text-[#FAF8F3] shadow-xs'
                  : isDone
                    ? 'bg-[#EBF3EC] text-[#184E32] border border-[#B7D7BD]'
                    : 'bg-[#F5F2EA] border border-[#E5DFD3] text-[#5A665E] hover:bg-white'
              }`}
            >
              <div className="flex items-center justify-between text-[11px] font-mono-tabular">
                <span>0{item.num}</span>
                {isDone && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
              </div>
              <p className="text-xs font-semibold truncate mt-0.5">{item.title}</p>
            </button>
          );
        })}
      </nav>

      {errorSummary && <InlineAlert tone="error">{errorSummary}</InlineAlert>}

      {/* ================================================================ */}
      {/* MODE 1: LOCATION & BASICS (NO SOIL TEST NEEDED)                  */}
      {/* ================================================================ */}
      {assessmentMode === 'location_quick' && (
        <Card padding="lg" className="space-y-6">
          {step === 1 && (
            <div className="space-y-6">
              <div>
                <h2 className="font-display text-xl font-semibold text-[#1C241E]">
                  1. Pin your farm location &amp; basic conditions
                </h2>
                <p className="text-sm text-[#48534B] mt-1">
                  Paste any Google Maps link, enter coordinates, or click on the map. Soilwise automatically detects whether your farm is arid desert, tropical rainforest, highland, temperate, or monsoon savanna and ranks 5–10 regional crops.
                </p>
              </div>

              {farms.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setUseNewInlinePlot(false);
                      const chosen = farms.find((f) => f.id === farmId) ?? farms[0];
                      if (chosen) {
                        setFarmId(chosen.id);
                        setResolvedGeo(chosen.geoContext ?? null);
                      }
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-all ${
                      !useNewInlinePlot
                        ? 'bg-[#1B4332] text-[#FAF8F3]'
                        : 'bg-[#F5F2EA] border border-[#DED8CB] text-[#3D4A40] hover:bg-white'
                    }`}
                  >
                    Use saved farm plot
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setUseNewInlinePlot(true);
                      setResolvedGeo(null);
                      setGeoChangedOnExistingFarm(false);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-all ${
                      useNewInlinePlot
                        ? 'bg-[#1B4332] text-[#FAF8F3]'
                        : 'bg-[#F5F2EA] border border-[#DED8CB] text-[#3D4A40] hover:bg-white'
                    }`}
                  >
                    Pin a new Google Maps location
                  </button>
                </div>
              )}

              {useNewInlinePlot ? (
                <FormField
                  id="quick-plot-name"
                  label="Farm or plot name"
                  required
                  error={errors.newPlotName}
                  helper="We'll auto-fill a name from your address if you resolve a location first."
                >
                  <input
                    id="quick-plot-name"
                    type="text"
                    value={newPlotName}
                    onChange={(e) => {
                      setNewPlotName(e.target.value);
                      if (errors.newPlotName) {
                        setErrors((prev) => ({ ...prev, newPlotName: '' }));
                      }
                    }}
                    className={inputBaseClasses}
                    placeholder="e.g. West Desert Well Plot"
                  />
                </FormField>
              ) : (
                <FormField
                  id="quick-farm-select"
                  label="Saved farm plot"
                  error={errors.farmId}
                >
                  <select
                    id="quick-farm-select"
                    value={farmId}
                    onChange={(e) => handleFarmChange(e.target.value)}
                    className={inputBaseClasses}
                  >
                    {farms.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name} — {f.countryRegion}
                      </option>
                    ))}
                  </select>
                </FormField>
              )}

              <div className="pt-2 border-t border-[#EAE5D9] space-y-2">
                <FarmLocationPicker
                  initialLat={
                    useNewInlinePlot
                      ? resolvedGeo?.latitude ?? null
                      : resolvedGeo?.latitude ?? selectedFarm?.latitude ?? null
                  }
                  initialLng={
                    useNewInlinePlot
                      ? resolvedGeo?.longitude ?? null
                      : resolvedGeo?.longitude ?? selectedFarm?.longitude ?? null
                  }
                  initialGeoContext={resolvedGeo}
                  onLocationResolved={handleLocationResolved}
                />
                {errors.location && (
                  <p className="text-xs font-medium text-[#991B1B]" role="alert">
                    {errors.location}
                  </p>
                )}
              </div>

              <div className="pt-4 border-t border-[#EAE5D9] space-y-4">
                <div>
                  <h3 className="font-display text-base font-semibold text-[#1C241E]">
                    Basic field knowledge (optional)
                  </h3>
                  <p className="text-xs text-[#48534B] mt-0.5">
                    Share what you observe on your land. Any &ldquo;I don&apos;t know&rdquo; item will safely rely on the detected climate instead.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <FormField id="quick-soil-type" label="Basic soil type">
                    <select
                      id="quick-soil-type"
                      value={soilTexture}
                      onChange={(e) => setSoilTexture(e.target.value as SoilTexture)}
                      className={inputBaseClasses}
                    >
                      <option value="unknown">I don&apos;t know</option>
                      <option value="sandy">Sandy / light &amp; fast-draining</option>
                      <option value="loamy">Loamy / dark &amp; balanced</option>
                      <option value="clay">Clay / black or heavy</option>
                      <option value="silty">Silty / river-basin fine</option>
                      <option value="peaty">Peaty / high organic</option>
                    </select>
                  </FormField>

                  <FormField id="quick-water-source" label="Water source">
                    <select
                      id="quick-water-source"
                      value={waterAvailability}
                      onChange={(e) =>
                        setWaterAvailability(e.target.value as WaterAvailability)
                      }
                      className={inputBaseClasses}
                    >
                      <option value="unknown">Use climate rainfall estimate</option>
                      <option value="irrigated">Irrigated (borewell, canal, drip)</option>
                      <option value="rainfed_low">Rainfed — dry / low rain</option>
                      <option value="rainfed_moderate">Rainfed — seasonal rain</option>
                      <option value="rainfed_high">Rainfed — heavy / humid rain</option>
                    </select>
                  </FormField>

                  <FormField id="quick-season" label="Target season">
                    <select
                      id="quick-season"
                      value={season}
                      onChange={(e) => setSeason(e.target.value as SeasonOption)}
                      className={inputBaseClasses}
                    >
                      <option value="unknown">Any / flexible season</option>
                      <option value="kharif_monsoon">Kharif / Monsoon</option>
                      <option value="rabi_cool">Rabi / Cool Dry</option>
                      <option value="zaid_summer">Zaid / Summer</option>
                      <option value="spring">Spring</option>
                      <option value="summer">Summer</option>
                      <option value="autumn">Autumn</option>
                      <option value="year_round">Year-round</option>
                    </select>
                  </FormField>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField
                    id="quick-prev-crop"
                    label="Previous crop on this plot (optional)"
                  >
                    <input
                      id="quick-prev-crop"
                      type="text"
                      value={previousCrop}
                      onChange={(e) => setPreviousCrop(e.target.value)}
                      className={inputBaseClasses}
                      placeholder="e.g. Pearl Millet, Rice, or Fallow"
                    />
                  </FormField>
                  <FormField id="quick-notes" label="Field observations (optional)">
                    <input
                      id="quick-notes"
                      type="text"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      className={inputBaseClasses}
                      placeholder="e.g. Slight slope, well-drained near canal"
                    />
                  </FormField>
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-6">
              <div>
                <h2 className="font-display text-xl font-semibold text-[#1C241E]">
                  2. Review location &amp; field inputs
                </h2>
                <p className="text-sm text-[#48534B] mt-1">
                  Soilwise will evaluate your detected climate and field inputs to shortlist 5–10 profit-oriented crops suited to your region.
                </p>
              </div>

              <div className="bg-[#F5F2EA] border border-[#DED8CB] divide-y divide-[#DED8CB] rounded-2xl">
                <div className="p-4 flex items-start justify-between gap-4">
                  <div className="space-y-1 text-sm">
                    <p className="font-semibold text-[#1C241E]">
                      Farm Plot &amp; Geographic Location
                    </p>
                    <p className="text-[#48534B]">
                      {useNewInlinePlot ? newPlotName : selectedFarm?.name} ·{' '}
                      {resolvedGeo?.formattedAddress || selectedFarm?.countryRegion}
                    </p>
                    {resolvedGeo && (
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#1B4332] pt-1">
                        <span className="inline-flex items-center gap-1 font-semibold">
                          <Compass className="h-3.5 w-3.5 text-[#4A7C59]" aria-hidden="true" />
                          {resolvedGeo.biomeLabel}
                        </span>
                        {resolvedGeo.elevationMeters !== null && (
                          <span className="font-mono-tabular text-[#48534B]">
                            · {Math.round(resolvedGeo.elevationMeters)} m elevation
                          </span>
                        )}
                        {resolvedGeo.annualRainfallMm !== null && (
                          <span className="font-mono-tabular text-[#48534B]">
                            · ~{Math.round(resolvedGeo.annualRainfallMm)} mm/yr rainfall
                          </span>
                        )}
                        {resolvedGeo.meanAnnualTempC !== null && (
                          <span className="font-mono-tabular text-[#48534B]">
                            · {resolvedGeo.meanAnnualTempC.toFixed(1)}°C mean temp
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="text-xs font-semibold text-[#1B4332] hover:underline inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Edit</span>
                  </button>
                </div>

                <div className="p-4 flex items-start justify-between gap-4">
                  <div className="space-y-1 text-sm">
                    <p className="font-semibold text-[#1C241E]">
                      Basic Soil, Water &amp; Season
                    </p>
                    <p className="text-xs text-[#48534B]">
                      Soil type: {soilTexture === 'unknown' ? 'Unknown' : soilTexture} ·
                      Water:{' '}
                      {waterAvailability === 'unknown'
                        ? 'Inferred from climate rainfall'
                        : waterAvailability.replace('_', ' ')}{' '}
                      · Season: {season === 'unknown' ? 'Flexible / any' : season.replace('_', ' ')}
                      {previousCrop ? ` · Previous crop: ${previousCrop}` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="text-xs font-semibold text-[#1B4332] hover:underline inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Edit</span>
                  </button>
                </div>
              </div>

              <InlineAlert tone="info" title="Honest zero-lab mode">
                N, P, K, and soil pH are marked as untested, so Soilwise will focus on climate, rainfall, elevation, water access, and soil type—and remind you what to confirm locally before buying inputs.
              </InlineAlert>
            </div>
          )}

          {/* Navigation Actions */}
          <div className="flex items-center justify-between gap-3 pt-4 border-t border-[#DED8CB]">
            {step > 1 ? (
              <Button variant="secondary" onClick={handleBack} disabled={submitting}>
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>Back</span>
              </Button>
            ) : (
              <span />
            )}

            {step < 2 ? (
              <Button onClick={handleNext}>
                <span>Review &amp; continue</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            ) : (
              <Button onClick={handleFinalSubmit} loading={submitting} size="lg">
                <span>Find 5–10 profitable crops</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            )}
          </div>
        </Card>
      )}

      {/* ================================================================ */}
      {/* MODE 2: FULL SOIL LAB REPORT (4-STEP WORKFLOW)                   */}
      {/* ================================================================ */}
      {assessmentMode === 'full_lab' && farms.length === 0 && (
        <Card padding="lg" className="space-y-4">
          <h2 className="font-display text-xl font-semibold text-[#1C241E]">
            Create a farm profile or use Quick Location Mode
          </h2>
          <p className="text-sm text-[#48534B]">
            Full soil lab assessments link to a saved farm plot. Switch to{' '}
            <strong>Location &amp; basics (no soil test)</strong> above to pin a plot inline, or add a farm profile first.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button onClick={() => handleModeSwitch('location_quick')}>
              Switch to Location &amp; basics
            </Button>
            <Button variant="secondary" onClick={onCreateFarmFirst}>
              Add a farm profile
            </Button>
          </div>
        </Card>
      )}

      {assessmentMode === 'full_lab' && farms.length > 0 && selectedFarm && (
        <Card padding="lg" className="space-y-6">
          {/* STEP 1: Farm & Date */}
          {step === 1 && (
            <div className="space-y-5">
              <div>
                <h2 className="font-display text-xl font-semibold text-[#1C241E]">
                  1. Choose farm &amp; test date
                </h2>
                <p className="text-sm text-[#48534B] mt-1">
                  Confirm which plot this soil sample or field check belongs to.
                </p>
              </div>

              <FormField
                id="assess-farm"
                label="Farm or plot"
                required
                error={errors.farmId}
              >
                <select
                  id="assess-farm"
                  value={farmId}
                  onChange={(e) => handleFarmChange(e.target.value)}
                  className={inputBaseClasses}
                >
                  {farms.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name} — {f.countryRegion}
                    </option>
                  ))}
                </select>
              </FormField>

              {selectedFarm && (
                <div className="bg-[#F5F2EA] border border-[#DED8CB] p-3.5 rounded-xl text-xs text-[#3D4A40] space-y-1">
                  <p className="font-semibold text-[#1C241E]">
                    Plot defaults loaded from {selectedFarm.name}
                  </p>
                  <p>
                    Region: {selectedFarm.countryRegion} · Texture:{' '}
                    {selectedFarm.soilTexture} · Water:{' '}
                    {selectedFarm.waterAvailability.replace('_', ' ')}
                    {selectedFarm.geoContext
                      ? ` · Biome: ${selectedFarm.geoContext.biomeLabel}`
                      : ''}
                  </p>
                </div>
              )}

              <FormField
                id="assess-date"
                label="Soil test or observation date"
                required
                error={errors.testDate}
                helper="If you are entering an older lab report, enter the sample collection date."
              >
                <input
                  id="assess-date"
                  type="date"
                  value={testDate}
                  onChange={(e) => setTestDate(e.target.value)}
                  className={`${inputBaseClasses} font-mono-tabular max-w-xs`}
                />
              </FormField>
            </div>
          )}

          {/* STEP 2: Soil Readings */}
          {step === 2 && (
            <div className="space-y-6">
              <div>
                <h2 className="font-display text-xl font-semibold text-[#1C241E]">
                  2. Soil test readings (N, P, K &amp; pH)
                </h2>
                <p className="text-sm text-[#48534B] mt-1">
                  Choose the exact unit printed on your report and note whether each value comes from a lab, test kit, or estimate. Check &ldquo;I don&apos;t know&rdquo; for any untested value.
                </p>
              </div>

              {/* Soil pH */}
              <div className="pt-4 border-t border-[#EAE5D9] space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="font-semibold text-sm text-[#1C241E]">
                      Soil pH (acidity or alkalinity)
                    </h3>
                    <p className="text-xs text-[#48534B] mt-0.5">
                      Measures how acidic (below 6.0) or alkaline (above 7.5) your soil is. Strongly affects which crops thrive and whether nutrients stay available.
                    </p>
                  </div>
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-[#1C241E] cursor-pointer shrink-0">
                    <input
                      type="checkbox"
                      checked={phUnknown}
                      onChange={(e) => {
                        setPhUnknown(e.target.checked);
                        setErrors((prev) => ({ ...prev, soilPh: '' }));
                      }}
                      className="h-4 w-4 accent-[#1B4332]"
                    />
                    <span>I don&apos;t know</span>
                  </label>
                </div>

                {!phUnknown && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <FormField
                      id="soil-ph-input"
                      label="pH value (2.5 – 10.5)"
                      error={errors.soilPh || undefined}
                    >
                      <input
                        id="soil-ph-input"
                        type="number"
                        step="0.1"
                        min="2.5"
                        max="10.5"
                        value={phValue}
                        onChange={(e) => {
                          setPhValue(e.target.value);
                          if (errors.soilPh) {
                            setErrors((prev) => ({ ...prev, soilPh: '' }));
                          }
                        }}
                        className={`${inputBaseClasses} font-mono-tabular`}
                        placeholder="e.g. 6.4"
                      />
                    </FormField>

                    <FormField id="soil-ph-source" label="How was pH measured?">
                      <select
                        id="soil-ph-source"
                        value={phSource}
                        onChange={(e) =>
                          setPhSource(e.target.value as MeasurementSource)
                        }
                        className={inputBaseClasses}
                      >
                        <option value="lab_report">Laboratory report</option>
                        <option value="test_kit">Field test kit / meter</option>
                        <option value="farmer_estimate">Farmer estimate</option>
                      </select>
                    </FormField>
                  </div>
                )}
              </div>

              {/* Nitrogen (N) */}
              <NutrientInputBlock
                idPrefix="nitrogen"
                title="Nitrogen (N)"
                explanation="Drives leafy green growth and stem vigor. Yellowing older leaves can signal low nitrogen, while excess nitrogen causes lush leaves with weak stems."
                state={nitrogen}
                error={errors.nitrogen || undefined}
                placeholder="e.g. 145"
                onChange={(next) => {
                  setNitrogen(next);
                  if (errors.nitrogen) {
                    setErrors((prev) => ({ ...prev, nitrogen: '' }));
                  }
                }}
              />

              {/* Phosphorus (P) */}
              <NutrientInputBlock
                idPrefix="phosphorus"
                title="Phosphorus (P)"
                explanation="Supports early root branching, flowering, and seed or pod formation. Moves very slowly in soil."
                state={phosphorus}
                error={errors.phosphorus || undefined}
                placeholder="e.g. 22"
                onChange={(next) => {
                  setPhosphorus(next);
                  if (errors.phosphorus) {
                    setErrors((prev) => ({ ...prev, phosphorus: '' }));
                  }
                }}
              />

              {/* Potassium (K) */}
              <NutrientInputBlock
                idPrefix="potassium"
                title="Potassium (K)"
                explanation="Helps plants regulate water during dry spells, resist disease, and fill grains or tubers."
                state={potassium}
                error={errors.potassium || undefined}
                placeholder="e.g. 185"
                onChange={(next) => {
                  setPotassium(next);
                  if (errors.potassium) {
                    setErrors((prev) => ({ ...prev, potassium: '' }));
                  }
                }}
              />

              {/* Optional Lab Report Attachment for Reference Only */}
              <div className="pt-5 border-t border-[#EAE5D9] space-y-3">
                <div className="flex items-start gap-2.5">
                  <FileText className="h-4 w-4 text-[#1B4332] mt-0.5 shrink-0" aria-hidden="true" />
                  <div>
                    <h3 className="text-sm font-semibold text-[#1C241E]">
                      Attach soil lab report for reference (optional)
                    </h3>
                    <p className="text-xs text-[#48534B] mt-0.5 leading-relaxed">
                      Record your soil report filename or lab reference ID to keep with your assessment. Soilwise does not automatically extract values via OCR—please enter any numbers manually above.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="report-file"
                      className="block text-xs font-medium text-[#1C241E] mb-1"
                    >
                      Report file (PDF, JPG, PNG)
                    </label>
                    <input
                      id="report-file"
                      type="file"
                      accept=".pdf,image/png,image/jpeg"
                      onChange={(e) => {
                        const file = e.target.files?.[0] || null;
                        setAttachmentFile(file);
                      }}
                      className="block w-full text-xs text-[#3D4A40] file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border file:border-[#DED8CB] file:text-xs file:font-medium file:bg-[#F5F2EA] file:text-[#1C241E] hover:file:bg-white"
                    />
                    {attachmentFile && (
                      <p className="text-xs text-[#184E32] mt-1">
                        Attached: {attachmentFile.name}
                      </p>
                    )}
                  </div>

                  <FormField id="report-ref-note" label="Lab reference ID or note (optional)">
                    <input
                      id="report-ref-note"
                      type="text"
                      value={attachmentNote}
                      onChange={(e) => setAttachmentNote(e.target.value)}
                      className={inputBaseClasses}
                      placeholder="e.g. District Soil Lab #402"
                    />
                  </FormField>
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: Water, Texture, Season */}
          {step === 3 && (
            <div className="space-y-5">
              <div>
                <h2 className="font-display text-xl font-semibold text-[#1C241E]">
                  3. Water, soil texture &amp; planting window
                </h2>
                <p className="text-sm text-[#48534B] mt-1">
                  Field conditions often matter just as much as lab chemistry when choosing a crop.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField
                  id="assess-water"
                  label="Water / irrigation availability"
                  helper="How reliably can this plot receive moisture during the season?"
                >
                  <select
                    id="assess-water"
                    value={waterAvailability}
                    onChange={(e) =>
                      setWaterAvailability(e.target.value as WaterAvailability)
                    }
                    className={inputBaseClasses}
                  >
                    <option value="unknown">I don&apos;t know</option>
                    <option value="rainfed_low">Rainfed — low or erratic rainfall</option>
                    <option value="rainfed_moderate">Rainfed — moderate seasonal rainfall</option>
                    <option value="rainfed_high">Rainfed — heavy / abundant rainfall</option>
                    <option value="irrigated">Irrigated (reliable well, canal, or drip)</option>
                  </select>
                </FormField>

                <FormField
                  id="assess-texture"
                  label="Soil texture"
                  helper="Sandy drains fast; clay holds water; loamy sits in between."
                >
                  <select
                    id="assess-texture"
                    value={soilTexture}
                    onChange={(e) => setSoilTexture(e.target.value as SoilTexture)}
                    className={inputBaseClasses}
                  >
                    <option value="unknown">I don&apos;t know</option>
                    <option value="loamy">Loamy</option>
                    <option value="sandy">Sandy</option>
                    <option value="clay">Clay</option>
                    <option value="silty">Silty</option>
                    <option value="peaty">Peaty / high organic</option>
                  </select>
                </FormField>

                <FormField
                  id="assess-season"
                  label="Target growing season / planting window"
                >
                  <select
                    id="assess-season"
                    value={season}
                    onChange={(e) => setSeason(e.target.value as SeasonOption)}
                    className={inputBaseClasses}
                  >
                    <option value="unknown">I don&apos;t know</option>
                    <option value="kharif_monsoon">Kharif / Monsoon</option>
                    <option value="rabi_cool">Rabi / Cool Dry</option>
                    <option value="zaid_summer">Zaid / Short Summer</option>
                    <option value="spring">Spring</option>
                    <option value="summer">Summer</option>
                    <option value="autumn">Autumn</option>
                    <option value="year_round">Year-round</option>
                  </select>
                </FormField>

                <FormField
                  id="assess-prev-crop"
                  label="Previous crop on this plot (optional)"
                  helper="Helps flag rotation benefits or continuous-cropping disease risks."
                >
                  <input
                    id="assess-prev-crop"
                    type="text"
                    value={previousCrop}
                    onChange={(e) => setPreviousCrop(e.target.value)}
                    className={inputBaseClasses}
                    placeholder="e.g. Maize, Soybean, Wheat"
                  />
                </FormField>
              </div>

              <FormField id="assess-notes" label="Additional field notes (optional)">
                <textarea
                  id="assess-notes"
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className={inputBaseClasses}
                  placeholder="Any recent manure/compost applied, salinity observations, or slope notes..."
                />
              </FormField>
            </div>
          )}

          {/* STEP 4: Review & Edit */}
          {step === 4 && (
            <div className="space-y-6">
              <div>
                <h2 className="font-display text-xl font-semibold text-[#1C241E]">
                  4. Review your assessment before submitting
                </h2>
                <p className="text-sm text-[#48534B] mt-1">
                  Verify units and data sources below. Use any Edit button to adjust an entry.
                </p>
              </div>

              <div className="bg-[#F5F2EA] border border-[#DED8CB] divide-y divide-[#DED8CB] rounded-2xl">
                {/* Group 1 */}
                <div className="p-4 flex items-start justify-between gap-4">
                  <div className="space-y-1 text-sm">
                    <p className="font-semibold text-[#1C241E]">Farm &amp; Test Date</p>
                    <p className="text-[#48534B]">
                      {selectedFarm.name} ({selectedFarm.countryRegion}) ·{' '}
                      <span className="font-mono-tabular">{testDate}</span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="text-xs font-semibold text-[#1B4332] hover:underline inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Edit</span>
                  </button>
                </div>

                {/* Group 2 */}
                <div className="p-4 flex items-start justify-between gap-4">
                  <div className="space-y-2 text-sm flex-1">
                    <p className="font-semibold text-[#1C241E]">Soil Readings</p>
                    <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-xs">
                      <div>
                        <dt className="text-[#646F67]">Soil pH</dt>
                        <dd className="font-medium text-[#1C241E] font-mono-tabular">
                          {phUnknown || phValue.trim() === ''
                            ? 'Unknown / Not tested'
                            : `${phValue} (${formatSourceLabel(phSource)})`}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[#646F67]">Nitrogen (N)</dt>
                        <dd className="font-medium text-[#1C241E] font-mono-tabular">
                          {nitrogen.unknown || nitrogen.value.trim() === ''
                            ? 'Unknown / Not tested'
                            : `${nitrogen.value} ${nitrogen.unit} (${formatSourceLabel(nitrogen.source)})`}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[#646F67]">Phosphorus (P)</dt>
                        <dd className="font-medium text-[#1C241E] font-mono-tabular">
                          {phosphorus.unknown || phosphorus.value.trim() === ''
                            ? 'Unknown / Not tested'
                            : `${phosphorus.value} ${phosphorus.unit} (${formatSourceLabel(phosphorus.source)})`}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[#646F67]">Potassium (K)</dt>
                        <dd className="font-medium text-[#1C241E] font-mono-tabular">
                          {potassium.unknown || potassium.value.trim() === ''
                            ? 'Unknown / Not tested'
                            : `${potassium.value} ${potassium.unit} (${formatSourceLabel(potassium.source)})`}
                        </dd>
                      </div>
                    </dl>
                  </div>
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="text-xs font-semibold text-[#1B4332] hover:underline inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Edit</span>
                  </button>
                </div>

                {/* Group 3 */}
                <div className="p-4 flex items-start justify-between gap-4">
                  <div className="space-y-1 text-sm">
                    <p className="font-semibold text-[#1C241E]">Field Conditions</p>
                    <p className="text-xs text-[#48534B]">
                      Texture: {soilTexture} · Water: {waterAvailability.replace('_', ' ')} ·
                      Season: {season.replace('_', ' ')}
                      {previousCrop ? ` · Previous crop: ${previousCrop}` : ''}
                    </p>
                    {notes && (
                      <p className="text-xs text-[#646F67] pt-1">Notes: {notes}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setStep(3)}
                    className="text-xs font-semibold text-[#1B4332] hover:underline inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Edit</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Navigation Actions */}
          <div className="flex items-center justify-between gap-3 pt-4 border-t border-[#DED8CB]">
            {step > 1 ? (
              <Button variant="secondary" onClick={handleBack} disabled={submitting}>
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>Back</span>
              </Button>
            ) : (
              <span />
            )}

            {step < 4 ? (
              <Button onClick={handleNext}>
                <span>Continue</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            ) : (
              <Button onClick={handleFinalSubmit} loading={submitting} size="lg">
                <span>Generate recommendation</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            )}
          </div>
        </Card>
      )}
    </div>
  );
}

function NutrientInputBlock({
  idPrefix,
  title,
  explanation,
  state,
  error,
  placeholder,
  onChange,
}: {
  idPrefix: string;
  title: string;
  explanation: string;
  state: NutrientFieldState;
  error?: string;
  placeholder: string;
  onChange: (next: NutrientFieldState) => void;
}) {
  return (
    <div className="pt-5 border-t border-[#EAE5D9] space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="max-w-lg">
          <h3 className="font-semibold text-sm text-[#1C241E]">{title}</h3>
          <p className="text-xs text-[#48534B] mt-0.5 leading-relaxed">
            {explanation}
          </p>
        </div>
        <label className="inline-flex items-center gap-2 text-xs font-medium text-[#1C241E] cursor-pointer shrink-0">
          <input
            type="checkbox"
            checked={state.unknown}
            onChange={(e) => onChange({ ...state, unknown: e.target.checked })}
            className="h-4 w-4 accent-[#1B4332]"
          />
          <span>I don&apos;t know</span>
        </label>
      </div>

      {!state.unknown && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
          <FormField id={`${idPrefix}-val`} label="Reading" error={error}>
            <input
              id={`${idPrefix}-val`}
              type="number"
              step="0.1"
              min="0"
              value={state.value}
              onChange={(e) => onChange({ ...state, value: e.target.value })}
              className={`${inputBaseClasses} font-mono-tabular`}
              placeholder={placeholder}
            />
          </FormField>

          <FormField id={`${idPrefix}-unit`} label="Unit">
            <select
              id={`${idPrefix}-unit`}
              value={state.unit}
              onChange={(e) =>
                onChange({ ...state, unit: e.target.value as NutrientUnit })
              }
              className={inputBaseClasses}
            >
              <option value="kg/ha">kg/ha</option>
              <option value="ppm">ppm (mg/kg)</option>
              <option value="lb/acre">lb/acre</option>
            </select>
          </FormField>

          <FormField id={`${idPrefix}-source`} label="Data source">
            <select
              id={`${idPrefix}-source`}
              value={state.source}
              onChange={(e) =>
                onChange({ ...state, source: e.target.value as MeasurementSource })
              }
              className={inputBaseClasses}
            >
              <option value="lab_report">Laboratory report</option>
              <option value="test_kit">Field test kit</option>
              <option value="farmer_estimate">Farmer estimate</option>
            </select>
          </FormField>
        </div>
      )}
    </div>
  );
}
