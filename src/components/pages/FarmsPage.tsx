import React, { useState } from 'react';
import { ClipboardPlus, Compass, Edit3, MapPin, Plus, Trash2 } from 'lucide-react';
import type {
  AreaUnit,
  FarmProfile,
  GeoClimateContext,
  SeasonOption,
  SoilTexture,
  WaterAvailability,
} from '../../lib/types';
import { farmProfileSchema } from '../../lib/validation';
import { FarmLocationPicker } from '../maps/FarmLocationPicker';
import {
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  FormField,
  InlineAlert,
  PageHeader,
  inputBaseClasses,
} from '../ui/Primitives';

interface FarmsPageProps {
  farms: FarmProfile[];
  defaultRegion: string;
  defaultAreaUnit: AreaUnit;
  onSaveFarm: (
    farm: Omit<FarmProfile, 'id' | 'userId' | 'createdAt' | 'updatedAt'> & { id?: string },
  ) => Promise<FarmProfile>;
  onDeleteFarm: (farmId: string) => Promise<void>;
  onAssessFarm: (farmId: string) => void;
}

interface FarmFormState {
  id?: string;
  name: string;
  countryRegion: string;
  administrativeArea: string;
  locationText: string;
  latitude: string;
  longitude: string;
  elevationMeters: number | null;
  geoContext: GeoClimateContext | null;
  areaValue: string;
  areaUnit: AreaUnit;
  soilTexture: SoilTexture;
  waterAvailability: WaterAvailability;
  typicalSeason: SeasonOption;
  previousCrop: string;
  notes: string;
}

function createEmptyForm(defaultRegion: string, defaultAreaUnit: AreaUnit): FarmFormState {
  return {
    name: '',
    countryRegion: defaultRegion,
    administrativeArea: '',
    locationText: '',
    latitude: '',
    longitude: '',
    elevationMeters: null,
    geoContext: null,
    areaValue: '',
    areaUnit: defaultAreaUnit,
    soilTexture: 'unknown',
    waterAvailability: 'unknown',
    typicalSeason: 'unknown',
    previousCrop: '',
    notes: '',
  };
}

export function FarmsPage({
  farms,
  defaultRegion,
  defaultAreaUnit,
  onSaveFarm,
  onDeleteFarm,
  onAssessFarm,
}: FarmsPageProps) {
  const [editing, setEditing] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [form, setForm] = useState<FarmFormState>(() =>
    createEmptyForm(defaultRegion, defaultAreaUnit),
  );
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState<string | null>(null);
  const [farmToDelete, setFarmToDelete] = useState<FarmProfile | null>(null);
  const [deleting, setDeleting] = useState(false);

  const openCreate = () => {
    setForm(createEmptyForm(defaultRegion, defaultAreaUnit));
    setFieldErrors({});
    setSubmitError(null);
    setSavedBanner(null);
    setIsDirty(false);
    setEditing(true);
  };

  const openEdit = (farm: FarmProfile) => {
    setForm({
      id: farm.id,
      name: farm.name,
      countryRegion: farm.countryRegion,
      administrativeArea: farm.administrativeArea,
      locationText: farm.locationText,
      latitude: farm.latitude !== null ? String(farm.latitude) : '',
      longitude: farm.longitude !== null ? String(farm.longitude) : '',
      elevationMeters: farm.elevationMeters ?? farm.geoContext?.elevationMeters ?? null,
      geoContext: farm.geoContext ?? null,
      areaValue: farm.areaValue !== null ? String(farm.areaValue) : '',
      areaUnit: farm.areaUnit,
      soilTexture: farm.soilTexture,
      waterAvailability: farm.waterAvailability,
      typicalSeason: farm.typicalSeason,
      previousCrop: farm.previousCrop,
      notes: farm.notes,
    });
    setFieldErrors({});
    setSubmitError(null);
    setSavedBanner(null);
    setIsDirty(false);
    setEditing(true);
  };

  const updateField = <K extends keyof FarmFormState>(key: K, val: FarmFormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: val }));
    setIsDirty(true);
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const handleLocationResolved = (geo: GeoClimateContext) => {
    const resolvedRegion =
      [geo.administrativeArea, geo.country].filter(Boolean).join(', ') ||
      geo.formattedAddress;
    setForm((prev) => ({
      ...prev,
      latitude: geo.latitude.toFixed(5),
      longitude: geo.longitude.toFixed(5),
      elevationMeters: geo.elevationMeters,
      geoContext: geo,
      locationText: geo.formattedAddress,
      administrativeArea: geo.administrativeArea || prev.administrativeArea,
      countryRegion: resolvedRegion || prev.countryRegion,
    }));
    setIsDirty(true);
    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next.countryRegion;
      delete next.latitude;
      delete next.longitude;
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setFieldErrors({});

    const parsedPayload = {
      name: form.name,
      countryRegion: form.countryRegion,
      administrativeArea: form.administrativeArea,
      locationText: form.locationText,
      latitude: form.latitude.trim() === '' ? null : Number(form.latitude),
      longitude: form.longitude.trim() === '' ? null : Number(form.longitude),
      elevationMeters: form.elevationMeters,
      geoContext: form.geoContext,
      areaValue: form.areaValue.trim() === '' ? null : Number(form.areaValue),
      areaUnit: form.areaUnit,
      soilTexture: form.soilTexture,
      waterAvailability: form.waterAvailability,
      typicalSeason: form.typicalSeason,
      previousCrop: form.previousCrop,
      notes: form.notes,
    };

    const result = farmProfileSchema.safeParse(parsedPayload);
    if (!result.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of result.error.issues) {
        const key = String(issue.path[0] || 'form');
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      }
      setFieldErrors(nextErrors);
      setSubmitError('Please fix the highlighted fields before saving.');
      return;
    }

    setSaving(true);
    try {
      const saved = await onSaveFarm({
        id: form.id,
        ...result.data,
      });
      setEditing(false);
      setIsDirty(false);
      setSavedBanner(`Saved farm profile "${saved.name}".`);
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Unable to save farm profile.',
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!farmToDelete) return;
    setDeleting(true);
    try {
      await onDeleteFarm(farmToDelete.id);
      setSavedBanner(`Deleted farm "${farmToDelete.name}".`);
      setFarmToDelete(null);
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Unable to delete farm profile.',
      );
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Farm profiles"
        title="Manage your farms &amp; plots"
        description="Store basic plot details once so you can run soil assessments faster across seasons."
        action={
          !editing ? (
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add farm</span>
            </Button>
          ) : undefined
        }
      />

      {savedBanner && (
        <InlineAlert tone="success">{savedBanner}</InlineAlert>
      )}

      {editing ? (
        <Card padding="lg">
          <form onSubmit={handleSubmit} className="space-y-8" noValidate>
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#DED8CB]">
              <div>
                <h2 className="font-display text-xl font-semibold text-[#1C241E]">
                  {form.id ? 'Edit farm profile' : 'New farm profile'}
                </h2>
                <p className="text-xs text-[#646F67] mt-0.5">
                  {isDirty ? 'Unsaved changes' : 'Ready to edit'}
                </p>
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setEditing(false)}
              >
                Cancel
              </Button>
            </div>

            {submitError && <InlineAlert tone="error">{submitError}</InlineAlert>}

            {/* Section 1: Farm details */}
            <fieldset className="space-y-4">
              <legend className="font-display text-base font-semibold text-[#1C241E] pb-1">
                1. Farm details
              </legend>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField
                  id="farm-name"
                  label="Farm or plot name"
                  required
                  error={fieldErrors.name}
                  helper="Give each distinct soil zone or field its own name."
                >
                  <input
                    id="farm-name"
                    type="text"
                    value={form.name}
                    onChange={(e) => updateField('name', e.target.value)}
                    className={inputBaseClasses}
                    placeholder="e.g. North Ridge Plot"
                  />
                </FormField>

                <div className="grid grid-cols-2 gap-3">
                  <FormField
                    id="farm-area"
                    label="Field size (optional)"
                    error={fieldErrors.areaValue}
                  >
                    <input
                      id="farm-area"
                      type="number"
                      step="0.01"
                      min="0"
                      value={form.areaValue}
                      onChange={(e) => updateField('areaValue', e.target.value)}
                      className={`${inputBaseClasses} font-mono-tabular`}
                      placeholder="e.g. 2.5"
                    />
                  </FormField>
                  <FormField id="farm-area-unit" label="Area unit">
                    <select
                      id="farm-area-unit"
                      value={form.areaUnit}
                      onChange={(e) =>
                        updateField('areaUnit', e.target.value as AreaUnit)
                      }
                      className={inputBaseClasses}
                    >
                      <option value="acres">Acres</option>
                      <option value="hectares">Hectares</option>
                    </select>
                  </FormField>
                </div>
              </div>
            </fieldset>

            {/* Section 2: Location */}
            <fieldset className="space-y-4 pt-4 border-t border-[#EAE5D9]">
              <legend className="font-display text-base font-semibold text-[#1C241E] pb-1">
                2. Region, Google Maps link &amp; climate detection
              </legend>
              <InlineAlert tone="info">
                Paste a Google Maps link, enter coordinates, search your village/town, or pin your plot on the map to automatically detect biome, elevation, and 12-month rainfall. Or simply fill in your region below.
              </InlineAlert>

              <FarmLocationPicker
                initialLat={form.latitude.trim() !== '' ? Number(form.latitude) : null}
                initialLng={form.longitude.trim() !== '' ? Number(form.longitude) : null}
                initialGeoContext={form.geoContext}
                onLocationResolved={handleLocationResolved}
                compact
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <FormField
                  id="farm-region"
                  label="Country or agricultural region"
                  required
                  error={fieldErrors.countryRegion}
                  helper="Example: Karnataka, India · Kenya · Iowa, USA"
                >
                  <input
                    id="farm-region"
                    type="text"
                    value={form.countryRegion}
                    onChange={(e) => updateField('countryRegion', e.target.value)}
                    className={inputBaseClasses}
                    placeholder="e.g. Karnataka, India"
                  />
                </FormField>

                <FormField
                  id="farm-admin-area"
                  label="District, county, or state (optional)"
                >
                  <input
                    id="farm-admin-area"
                    type="text"
                    value={form.administrativeArea}
                    onChange={(e) =>
                      updateField('administrativeArea', e.target.value)
                    }
                    className={inputBaseClasses}
                    placeholder="e.g. Dharwad District"
                  />
                </FormField>

                <FormField
                  id="farm-location-text"
                  label="Local landmark or field description (optional)"
                >
                  <input
                    id="farm-location-text"
                    type="text"
                    value={form.locationText}
                    onChange={(e) => updateField('locationText', e.target.value)}
                    className={inputBaseClasses}
                    placeholder="e.g. Upland terrace near canal"
                  />
                </FormField>

                <div className="grid grid-cols-2 gap-3">
                  <FormField
                    id="farm-lat"
                    label="Latitude (optional)"
                    error={fieldErrors.latitude}
                  >
                    <input
                      id="farm-lat"
                      type="number"
                      step="0.0001"
                      value={form.latitude}
                      onChange={(e) => updateField('latitude', e.target.value)}
                      className={`${inputBaseClasses} font-mono-tabular`}
                      placeholder="e.g. 15.4589"
                    />
                  </FormField>
                  <FormField
                    id="farm-lng"
                    label="Longitude (optional)"
                    error={fieldErrors.longitude}
                  >
                    <input
                      id="farm-lng"
                      type="number"
                      step="0.0001"
                      value={form.longitude}
                      onChange={(e) => updateField('longitude', e.target.value)}
                      className={`${inputBaseClasses} font-mono-tabular`}
                      placeholder="e.g. 75.0078"
                    />
                  </FormField>
                </div>
              </div>
            </fieldset>

            {/* Section 3: Soil & Water */}
            <fieldset className="space-y-4 pt-4 border-t border-[#EAE5D9]">
              <legend className="font-display text-base font-semibold text-[#1C241E] pb-1">
                3. Soil, water &amp; growing season
              </legend>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <FormField id="farm-texture" label="Soil texture">
                  <select
                    id="farm-texture"
                    value={form.soilTexture}
                    onChange={(e) =>
                      updateField('soilTexture', e.target.value as SoilTexture)
                    }
                    className={inputBaseClasses}
                  >
                    <option value="unknown">I don&apos;t know</option>
                    <option value="loamy">Loamy (balanced)</option>
                    <option value="sandy">Sandy (fast-draining)</option>
                    <option value="clay">Clay (heavy, moisture-holding)</option>
                    <option value="silty">Silty (fine, smooth)</option>
                    <option value="peaty">Peaty / high organic</option>
                  </select>
                </FormField>

                <FormField id="farm-water" label="Water / irrigation">
                  <select
                    id="farm-water"
                    value={form.waterAvailability}
                    onChange={(e) =>
                      updateField(
                        'waterAvailability',
                        e.target.value as WaterAvailability,
                      )
                    }
                    className={inputBaseClasses}
                  >
                    <option value="unknown">I don&apos;t know</option>
                    <option value="rainfed_low">Rainfed (low / erratic)</option>
                    <option value="rainfed_moderate">Rainfed (moderate)</option>
                    <option value="rainfed_high">Rainfed (heavy rainfall)</option>
                    <option value="irrigated">Irrigated (borewell / canal / drip)</option>
                  </select>
                </FormField>

                <FormField id="farm-season" label="Typical growing season">
                  <select
                    id="farm-season"
                    value={form.typicalSeason}
                    onChange={(e) =>
                      updateField('typicalSeason', e.target.value as SeasonOption)
                    }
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
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField
                  id="farm-prev-crop"
                  label="Previous crop or rotation history (optional)"
                >
                  <input
                    id="farm-prev-crop"
                    type="text"
                    value={form.previousCrop}
                    onChange={(e) => updateField('previousCrop', e.target.value)}
                    className={inputBaseClasses}
                    placeholder="e.g. Maize, followed by fallow"
                  />
                </FormField>

                <FormField id="farm-notes" label="Optional field notes">
                  <textarea
                    id="farm-notes"
                    rows={2}
                    value={form.notes}
                    onChange={(e) => updateField('notes', e.target.value)}
                    className={inputBaseClasses}
                    placeholder="Drainage observations, slope, or compost history..."
                  />
                </FormField>
              </div>
            </fieldset>

            <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-3 pt-4 border-t border-[#DED8CB]">
              <Button
                variant="secondary"
                onClick={() => setEditing(false)}
                disabled={saving}
              >
                Cancel
              </Button>
              <Button type="submit" loading={saving}>
                {form.id ? 'Save farm changes' : 'Save farm profile'}
              </Button>
            </div>
          </form>
        </Card>
      ) : farms.length === 0 ? (
        <EmptyState
          icon={MapPin}
          title="No farms added yet"
          description="Create your first farm profile so you can run soil assessments and compare crop options."
          action={
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add your first farm</span>
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {farms.map((farm) => (
            <Card key={farm.id} padding="md" className="flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="font-display text-lg font-semibold text-[#1C241E]">
                      {farm.name}
                    </h2>
                    <p className="text-xs text-[#646F67]">
                      {farm.countryRegion}
                      {farm.administrativeArea ? ` · ${farm.administrativeArea}` : ''}
                    </p>
                  </div>
                  {farm.areaValue !== null && (
                    <span className="font-mono-tabular text-xs font-medium text-[#1C241E] bg-[#F5F2EA] border border-[#DED8CB] px-2.5 py-1 rounded-lg whitespace-nowrap">
                      {farm.areaValue} {farm.areaUnit}
                    </span>
                  )}
                </div>

                {farm.locationText && (
                  <p className="text-xs text-[#48534B]">{farm.locationText}</p>
                )}

                {farm.geoContext && (
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#1B4332] pt-1">
                    <span className="inline-flex items-center gap-1 font-semibold">
                      <Compass className="h-3.5 w-3.5 text-[#4A7C59] shrink-0" aria-hidden="true" />
                      {farm.geoContext.biomeLabel}
                    </span>
                    {farm.geoContext.elevationMeters !== null && (
                      <span className="font-mono-tabular text-[#48534B]">
                        · {Math.round(farm.geoContext.elevationMeters)} m elev.
                      </span>
                    )}
                    {farm.geoContext.annualRainfallMm !== null && (
                      <span className="font-mono-tabular text-[#48534B]">
                        · ~{Math.round(farm.geoContext.annualRainfallMm)} mm/yr rain
                      </span>
                    )}
                  </div>
                )}

                <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs pt-2 border-t border-[#EAE5D9]">
                  <div>
                    <dt className="text-[#646F67]">Soil texture</dt>
                    <dd className="font-medium text-[#1C241E] capitalize">
                      {farm.soilTexture === 'unknown' ? 'Unknown' : farm.soilTexture}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#646F67]">Water access</dt>
                    <dd className="font-medium text-[#1C241E]">
                      {{
                        unknown: 'Unknown',
                        rainfed_low: 'Rainfed (low)',
                        rainfed_moderate: 'Rainfed (moderate)',
                        rainfed_high: 'Rainfed (high)',
                        irrigated: 'Irrigated',
                      }[farm.waterAvailability]}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#646F67]">Typical season</dt>
                    <dd className="font-medium text-[#1C241E]">
                      {{
                        unknown: 'Unknown',
                        kharif_monsoon: 'Kharif / Monsoon',
                        rabi_cool: 'Rabi / Cool Dry',
                        zaid_summer: 'Zaid / Summer',
                        spring: 'Spring',
                        summer: 'Summer',
                        autumn: 'Autumn',
                        year_round: 'Year-round',
                      }[farm.typicalSeason]}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#646F67]">Previous crop</dt>
                    <dd className="font-medium text-[#1C241E]">
                      {farm.previousCrop || 'Not recorded'}
                    </dd>
                  </div>
                </dl>

                {farm.notes && (
                  <p className="text-xs text-[#48534B] pt-2 border-t border-[#EAE5D9]">
                    {farm.notes}
                  </p>
                )}
              </div>

              <div className="pt-3 border-t border-[#EAE5D9] flex flex-wrap items-center justify-between gap-2">
                <Button size="sm" onClick={() => onAssessFarm(farm.id)}>
                  <ClipboardPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Assess soil</span>
                </Button>

                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => openEdit(farm)}
                    aria-label={`Edit ${farm.name}`}
                  >
                    <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Edit</span>
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setFarmToDelete(farm)}
                    aria-label={`Delete ${farm.name}`}
                    className="text-[#991B1B] hover:bg-[#FCECEB]/80"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(farmToDelete)}
        title={`Delete "${farmToDelete?.name}"?`}
        description="Deleting this farm profile will also remove its saved soil assessments and recommendation reports. This action cannot be undone."
        confirmLabel="Delete farm"
        loading={deleting}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setFarmToDelete(null)}
      />
    </div>
  );
}
