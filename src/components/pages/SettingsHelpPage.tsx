import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Cloud,
  CloudUpload,
  Download,
  LogOut,
  RefreshCw,
  Shield,
  Sprout,
} from 'lucide-react';
import {
  buildWorkspaceBackupJson,
  getLocalDemoBackupCounts,
  type WorkspaceMode,
} from '../../lib/dataService';
import type {
  AreaUnit,
  FarmProfile,
  NutrientUnit,
  SavedAssessmentBundle,
  UserProfile,
} from '../../lib/types';
import { profileUpdateSchema } from '../../lib/validation';
import {
  Button,
  Card,
  FormField,
  InlineAlert,
  PageHeader,
  inputBaseClasses,
} from '../ui/Primitives';

interface SettingsHelpPageProps {
  mode: WorkspaceMode;
  profile: UserProfile;
  farms: FarmProfile[];
  bundles: SavedAssessmentBundle[];
  onSaveProfile: (updates: Partial<UserProfile>) => Promise<void>;
  onBackupLocalToFirebase: () => Promise<{
    backedUpFarms: number;
    backedUpAssessments: number;
    skippedExisting: number;
  }>;
  onRefreshFromFirebase: () => Promise<void>;
  onSwitchToFirebaseAuth: () => void;
  onResetDemoData: () => void;
  onClearDemoData: () => void;
  onSignOut: () => void;
}

const SOIL_HELP_TOPICS = [
  {
    title: 'Soil pH (2.5 – 10.5)',
    body: 'pH measures whether soil is acidic (below 6.0), neutral (6.0–7.2), or alkaline (above 7.5). Most staple crops absorb phosphorus and micronutrients best between pH 5.8 and 7.2.',
  },
  {
    title: 'Nitrogen (N)',
    body: 'Supports vegetative leaf and stem growth. Because nitrogen moves easily with rain and irrigation, soil test levels change quickly across seasons. Legumes such as chickpea, soybean, and cowpea can fix much of their own nitrogen.',
  },
  {
    title: 'Phosphorus (P)',
    body: 'Essential for early root growth, flowering, and pod/grain set. Laboratories extract P using different methods (such as Olsen P for alkaline soils or Bray/Mehlich for acidic soils), so always review units and methods with a local advisor.',
  },
  {
    title: 'Potassium (K)',
    body: 'Strengthens plant stems, drought tolerance, and grain/tuber quality. Returning crop residues to the field helps retain potassium naturally.',
  },
  {
    title: 'Units: kg/ha vs ppm vs lb/acre',
    body: 'Never mix units silently. As an approximate rule of thumb for a 15 cm topsoil depth: 1 ppm (mg/kg) ≈ 2.24 kg/ha, and 1 lb/acre ≈ 1.12 kg/ha.',
  },
  {
    title: 'Lab report vs. test kit vs. estimate',
    body: 'Laboratory reports provide the most reliable basis for soil decisions. Field kits give helpful directional readings, while estimates carry higher uncertainty.',
  },
];

export function SettingsHelpPage({
  mode,
  profile,
  farms,
  bundles,
  onSaveProfile,
  onBackupLocalToFirebase,
  onRefreshFromFirebase,
  onSwitchToFirebaseAuth,
  onResetDemoData,
  onClearDemoData,
  onSignOut,
}: SettingsHelpPageProps) {
  const [fullName, setFullName] = useState(profile.fullName);
  const [preferredAreaUnit, setPreferredAreaUnit] = useState<AreaUnit>(
    profile.preferredAreaUnit,
  );
  const [preferredNutrientUnit, setPreferredNutrientUnit] = useState<NutrientUnit>(
    profile.preferredNutrientUnit,
  );
  const [defaultRegion, setDefaultRegion] = useState(profile.defaultRegion);
  const [saving, setSaving] = useState(false);
  const [backingUp, setBackingUp] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [backupMsg, setBackupMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const localCounts = useMemo(() => getLocalDemoBackupCounts(), [farms.length, bundles.length]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavedMsg(null);
    setErrorMsg(null);

    const parsed = profileUpdateSchema.safeParse({
      fullName,
      preferredAreaUnit,
      preferredNutrientUnit,
      defaultRegion,
    });
    if (!parsed.success) {
      setErrorMsg(parsed.error.issues[0]?.message || 'Please check your settings.');
      return;
    }

    setSaving(true);
    try {
      await onSaveProfile(parsed.data);
      setSavedMsg(
        mode === 'demo'
          ? 'Demo preferences updated in this browser.'
          : 'Account preferences saved to Firebase.',
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save preferences.');
    } finally {
      setSaving(false);
    }
  };

  const handleBackupLocal = async () => {
    setBackupMsg(null);
    setErrorMsg(null);
    setBackingUp(true);
    try {
      const result = await onBackupLocalToFirebase();
      if (result.backedUpFarms === 0 && result.backedUpAssessments === 0) {
        setBackupMsg('All local browser farms and assessments are already backed up in Firebase.');
      } else {
        setBackupMsg(
          `Backed up ${result.backedUpFarms} farm plot(s) and ${result.backedUpAssessments} assessment(s) to Firebase Cloud Firestore.`,
        );
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to back up local records to Firebase.',
      );
    } finally {
      setBackingUp(false);
    }
  };

  const handleRefreshCloud = async () => {
    setBackupMsg(null);
    setErrorMsg(null);
    setRefreshing(true);
    try {
      await onRefreshFromFirebase();
      setBackupMsg('Workspace synced with Firebase Cloud Firestore.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to refresh from Firebase.');
    } finally {
      setRefreshing(false);
    }
  };

  const handleDownloadBackup = () => {
    const jsonText = buildWorkspaceBackupJson(profile, farms, bundles, mode);
    const blob = new Blob([jsonText], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `soilwise-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-8 max-w-4xl">
      <PageHeader
        kicker="Account & guidance"
        title="Settings, backup &amp; soil guide"
        description="Adjust your preferred units, manage Firebase cloud database backup, and read plain-language definitions of soil measurements."
      />

      {/* Account & Preferences */}
      <Card padding="lg" className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#DED8CB]">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#1C241E]">
              Profile &amp; default units
            </h2>
            <p className="text-xs text-[#646F67]">
              {mode === 'demo'
                ? 'Local Demo Mode — settings are saved only in this browser.'
                : `Signed in via Google (${profile.email || 'authenticated user'})`}
            </p>
          </div>
          <Button variant="secondary" size="sm" onClick={onSignOut}>
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{mode === 'demo' ? 'Exit demo mode' : 'Sign out'}</span>
          </Button>
        </div>

        {savedMsg && <InlineAlert tone="success">{savedMsg}</InlineAlert>}
        {errorMsg && <InlineAlert tone="error">{errorMsg}</InlineAlert>}

        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField id="pref-name" label="Display name" required>
              <input
                id="pref-name"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className={inputBaseClasses}
              />
            </FormField>

            <FormField
              id="pref-region"
              label="Default country or region"
              helper="Pre-fills new farm profiles."
            >
              <input
                id="pref-region"
                type="text"
                value={defaultRegion}
                onChange={(e) => setDefaultRegion(e.target.value)}
                className={inputBaseClasses}
                placeholder="e.g. Karnataka, India"
              />
            </FormField>

            <FormField id="pref-area-unit" label="Default field area unit">
              <select
                id="pref-area-unit"
                value={preferredAreaUnit}
                onChange={(e) =>
                  setPreferredAreaUnit(e.target.value as AreaUnit)
                }
                className={inputBaseClasses}
              >
                <option value="acres">Acres</option>
                <option value="hectares">Hectares</option>
              </select>
            </FormField>

            <FormField id="pref-nutrient-unit" label="Default soil nutrient unit">
              <select
                id="pref-nutrient-unit"
                value={preferredNutrientUnit}
                onChange={(e) =>
                  setPreferredNutrientUnit(e.target.value as NutrientUnit)
                }
                className={inputBaseClasses}
              >
                <option value="kg/ha">kg/ha</option>
                <option value="ppm">ppm (mg/kg)</option>
                <option value="lb/acre">lb/acre</option>
              </select>
            </FormField>
          </div>

          <div className="pt-2 flex justify-end">
            <Button type="submit" loading={saving}>
              Save preferences
            </Button>
          </div>
        </form>

        {mode === 'demo' && (
          <div className="pt-4 border-t border-[#DED8CB] flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-[#48534B]">
              Demo workspace controls: restore sample plots or clear data to view empty states.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  onResetDemoData();
                  setSavedMsg('Sample demo farms and assessments restored.');
                }}
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Restore sample data</span>
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  onClearDemoData();
                  setSavedMsg('Demo workspace cleared.');
                }}
                className="text-[#991B1B] hover:bg-[#FCECEB]"
              >
                Clear demo workspace
              </Button>
            </div>
          </div>
        )}
      </Card>

      {/* Firebase Cloud Database & Backup */}
      <Card padding="lg" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#DED8CB]">
          <div className="flex items-center gap-2.5">
            <Cloud className="h-5 w-5 text-[#1B4332] shrink-0" aria-hidden="true" />
            <div>
              <h2 className="font-display text-xl font-semibold text-[#1C241E]">
                Firebase database &amp; backup
              </h2>
              <p className="text-xs text-[#646F67]">
                {mode === 'firebase'
                  ? `${farms.length} farm plot(s) and ${bundles.length} soil assessment(s) stored in Firebase Cloud Firestore.`
                  : 'Currently in Local Demo Mode — sign in with Google to back up your farms to Firebase.'}
              </p>
            </div>
          </div>
        </div>

        {backupMsg && <InlineAlert tone="success">{backupMsg}</InlineAlert>}

        <div className="flex flex-wrap items-center gap-3">
          {mode === 'firebase' ? (
            <>
              {(localCounts.farmsCount > 0 || localCounts.bundlesCount > 0) && (
                <Button
                  type="button"
                  size="sm"
                  loading={backingUp}
                  onClick={() => void handleBackupLocal()}
                >
                  <CloudUpload className="h-4 w-4" aria-hidden="true" />
                  <span>
                    Back up {localCounts.farmsCount} local plot(s) to Firebase
                  </span>
                </Button>
              )}
              <Button
                type="button"
                variant="secondary"
                size="sm"
                loading={refreshing}
                onClick={() => void handleRefreshCloud()}
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sync from Firebase</span>
              </Button>
            </>
          ) : (
            <Button type="button" size="sm" onClick={onSwitchToFirebaseAuth}>
              <CloudUpload className="h-4 w-4" aria-hidden="true" />
              <span>Sign in with Google for Firebase backup</span>
            </Button>
          )}

          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={handleDownloadBackup}
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Download JSON backup</span>
          </Button>
        </div>
      </Card>

      {/* Soil Parameters & Units Glossary */}
      <section aria-labelledby="soil-guide-heading" className="space-y-4">
        <div className="flex items-center gap-2 text-[#1B4332]">
          <BookOpen className="h-5 w-5 shrink-0" aria-hidden="true" />
          <h2
            id="soil-guide-heading"
            className="font-display text-xl font-semibold text-[#1C241E]"
          >
            Soil parameters &amp; units guide
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {SOIL_HELP_TOPICS.map((topic) => (
            <Card key={topic.title} padding="sm" className="space-y-1.5">
              <h3 className="font-semibold text-sm text-[#1C241E]">
                {topic.title}
              </h3>
              <p className="text-xs text-[#48534B] leading-relaxed">
                {topic.body}
              </p>
            </Card>
          ))}
        </div>
      </section>

      {/* Privacy & Disclaimer */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <Card padding="md" className="space-y-2.5">
          <div className="flex items-center gap-2 text-[#1B4332]">
            <Shield className="h-4 w-4 shrink-0" aria-hidden="true" />
            <h2 className="font-display text-lg font-semibold text-[#1C241E]">
              Data &amp; privacy
            </h2>
          </div>
          <p className="text-xs text-[#48534B] leading-relaxed">
            Soilwise collects only the plot and soil information needed to evaluate crop suitability. Precise GPS coordinates are never required. When signed in via Firebase Authentication, strict Firestore security rules ensure each farmer can read, edit, and delete only their own verified records.
          </p>
        </Card>

        <Card padding="md" className="space-y-2.5">
          <div className="flex items-center gap-2 text-[#1B4332]">
            <Sprout className="h-4 w-4 shrink-0" aria-hidden="true" />
            <h2 className="font-display text-lg font-semibold text-[#1C241E]">
              Limitations &amp; local resources
            </h2>
          </div>
          <p className="text-xs text-[#48534B] leading-relaxed">
            The built-in crop catalog uses illustrative agronomic ranges for planning and education. Before purchasing seed or fertilizer, consult your regional agricultural university extension bulletin, certified soil testing laboratory, or district agronomy officer.
          </p>
        </Card>
      </section>
    </div>
  );
}
