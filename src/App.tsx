import React, { useCallback, useEffect, useState } from 'react';
import { AppShell, type AppRoute } from './components/layout/AppShell';
import { AssessmentWizardPage } from './components/pages/AssessmentWizardPage';
import { AuthPage } from './components/pages/AuthPage';
import { DashboardPage } from './components/pages/DashboardPage';
import { FarmsPage } from './components/pages/FarmsPage';
import { HistoryPage } from './components/pages/HistoryPage';
import { LandingPage } from './components/pages/LandingPage';
import { ResultsPage } from './components/pages/ResultsPage';
import { SettingsHelpPage } from './components/pages/SettingsHelpPage';
import { InlineAlert } from './components/ui/Primitives';
import {
  backupLocalWorkspaceToFirebase,
  clearDemoWorkspaceData,
  deleteAssessmentBundle,
  deleteFarmProfile,
  fetchWorkspaceData,
  resetDemoWorkspace,
  runAndSaveAssessment,
  saveFarmProfile,
  saveUserProfile,
  type WorkspaceMode,
} from './lib/dataService';
import { DEMO_USER } from './lib/demoSeed';
import {
  auth,
  isDemoModeAllowed,
  onAuthStateChanged,
  signOutFirebase,
} from './lib/firebase';
import type {
  FarmProfile,
  SavedAssessmentBundle,
  SoilAssessmentInput,
  UserProfile,
} from './lib/types';

const DRAFT_STORAGE_KEY = 'soilwise_assessment_draft_v1';

const EMPTY_PROFILE: UserProfile = {
  id: '',
  fullName: '',
  preferredAreaUnit: 'acres',
  preferredNutrientUnit: 'kg/ha',
  defaultRegion: '',
};

export default function App() {
  const [route, setRoute] = useState<AppRoute>('landing');
  const [mode, setMode] = useState<WorkspaceMode | null>(null);
  const [userId, setUserId] = useState<string>('');
  const [userEmail, setUserEmail] = useState<string>('');
  const [profile, setProfile] = useState<UserProfile>(EMPTY_PROFILE);
  const [farms, setFarms] = useState<FarmProfile[]>([]);
  const [bundles, setBundles] = useState<SavedAssessmentBundle[]>([]);
  const [activeAssessmentId, setActiveAssessmentId] = useState<string | null>(null);
  const [preselectedFarmId, setPreselectedFarmId] = useState<string | undefined>(
    undefined,
  );
  const [loadingWorkspace, setLoadingWorkspace] = useState(false);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);
  const [draft, setDraft] = useState<SoilAssessmentInput | null>(() => {
    try {
      const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as SoilAssessmentInput) : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    const handleQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', handleQuotaExceeded);
  }, []);

  const quotaBanner = mapsQuotaExceeded ? (
    <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
      <span>
        Google Maps Platform quota reached. If you are the app owner, visit{' '}
        <a
          href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
          target="_blank"
          rel="noopener noreferrer"
          className="underline font-semibold text-amber-950 hover:text-amber-800"
        >
          maps developer site
        </a>{' '}
        for instructions to update your account.
      </span>
    </div>
  ) : null;

  const loadWorkspace = useCallback(
    async (
      targetMode: WorkspaceMode,
      targetUserId: string,
      email?: string,
      displayName?: string,
    ) => {
      setLoadingWorkspace(true);
      setWorkspaceError(null);
      try {
        const data = await fetchWorkspaceData(
          targetMode,
          targetUserId,
          email,
          displayName,
        );
        setProfile({ ...data.profile, email: email || data.profile.email });
        setFarms(data.farms);
        setBundles(data.bundles);
      } catch (err) {
        setWorkspaceError(
          err instanceof Error
            ? err.message
            : 'Unable to load your workspace data.',
        );
      } finally {
        setLoadingWorkspace(false);
      }
    },
    [],
  );

  // Listen for Firebase Auth state or handle ?autostart=1 demo mode
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const autoDemo = params.get('autostart') === '1';
    let initialResolved = false;

    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      if (firebaseUser) {
        initialResolved = true;
        setMode('firebase');
        setUserId(firebaseUser.uid);
        setUserEmail(firebaseUser.email || '');
        setRoute((prev) => (prev === 'auth' ? 'dashboard' : prev));
        void loadWorkspace(
          'firebase',
          firebaseUser.uid,
          firebaseUser.email || undefined,
          firebaseUser.displayName || undefined,
        );
      } else {
        if (!initialResolved && autoDemo && isDemoModeAllowed) {
          initialResolved = true;
          setMode('demo');
          setUserId(DEMO_USER.id);
          setUserEmail(DEMO_USER.email);
          setRoute('dashboard');
          void loadWorkspace('demo', DEMO_USER.id, DEMO_USER.email);
        } else {
          initialResolved = true;
          setMode((prev) => (prev === 'firebase' ? null : prev));
        }
      }
    });

    return () => unsubscribe();
  }, [loadWorkspace]);

  const enterDemoMode = useCallback(
    async (targetRoute: AppRoute = 'dashboard', openSampleResultId?: string) => {
      setMode('demo');
      setUserId(DEMO_USER.id);
      setUserEmail(DEMO_USER.email);
      await loadWorkspace('demo', DEMO_USER.id, DEMO_USER.email);
      if (openSampleResultId) {
        setActiveAssessmentId(openSampleResultId);
        setRoute('results');
      } else {
        setRoute(targetRoute);
      }
      window.scrollTo({ top: 0 });
    },
    [loadWorkspace],
  );

  const handleStartAssessmentFromLanding = () => {
    if (mode) {
      setRoute('assess');
      return;
    }
    setRoute('auth');
  };

  const handleExploreSample = () => {
    void enterDemoMode('results', 'demo-assess-1');
  };

  const handleSignOut = async () => {
    if (mode === 'firebase') {
      await signOutFirebase();
    }
    setMode(null);
    setUserId('');
    setUserEmail('');
    setProfile(EMPTY_PROFILE);
    setFarms([]);
    setBundles([]);
    setActiveAssessmentId(null);
    setRoute('landing');
  };

  const handleSaveDraft = (nextDraft: SoilAssessmentInput) => {
    setDraft(nextDraft);
    try {
      window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(nextDraft));
    } catch {
      // Ignore storage quota issues
    }
  };

  const handleClearDraft = () => {
    setDraft(null);
    try {
      window.localStorage.removeItem(DRAFT_STORAGE_KEY);
    } catch {
      // Ignore
    }
  };

  const handleSaveFarm = async (
    farmInput: Omit<FarmProfile, 'id' | 'userId' | 'createdAt' | 'updatedAt'> & {
      id?: string;
    },
  ) => {
    if (!mode) throw new Error('Not signed in.');
    const saved = await saveFarmProfile(mode, userId, farmInput);
    setFarms((prev) => {
      const exists = prev.some((f) => f.id === saved.id);
      if (exists) return prev.map((f) => (f.id === saved.id ? saved : f));
      return [saved, ...prev];
    });
    return saved;
  };

  const handleDeleteFarm = async (farmId: string) => {
    if (!mode) return;
    await deleteFarmProfile(mode, userId, farmId);
    setFarms((prev) => prev.filter((f) => f.id !== farmId));
    setBundles((prev) => prev.filter((b) => b.assessment.farmId !== farmId));
  };

  const handleSubmitAssessment = async (
    farm: FarmProfile,
    input: SoilAssessmentInput,
    attachmentFile?: File | null,
  ) => {
    if (!mode) throw new Error('Not signed in.');
    const bundle = await runAndSaveAssessment(
      mode,
      userId,
      farm,
      input,
      attachmentFile,
    );
    setBundles((prev) => [bundle, ...prev]);
    setActiveAssessmentId(bundle.assessment.id);
    setRoute('results');
    window.scrollTo({ top: 0 });
  };

  const handleDeleteBundle = async (assessmentId: string) => {
    if (!mode) return;
    await deleteAssessmentBundle(mode, userId, assessmentId);
    setBundles((prev) => prev.filter((b) => b.assessment.id !== assessmentId));
    if (activeAssessmentId === assessmentId) {
      setActiveAssessmentId(null);
    }
  };

  const handleSaveProfile = async (updates: Partial<UserProfile>) => {
    if (!mode) return;
    const saved = await saveUserProfile(mode, userId, updates);
    setProfile({ ...saved, email: userEmail || saved.email });
  };

  const handleBackupLocalToFirebase = async () => {
    if (mode !== 'firebase' || !userId) {
      throw new Error('Sign in with Google to back up to Firebase.');
    }
    const result = await backupLocalWorkspaceToFirebase(
      userId,
      userEmail,
      profile.fullName,
    );
    await loadWorkspace('firebase', userId, userEmail, profile.fullName);
    return result;
  };

  const handleRefreshFromFirebase = async () => {
    if (mode !== 'firebase' || !userId) return;
    await loadWorkspace('firebase', userId, userEmail, profile.fullName);
  };

  const handleResetDemo = () => {
    const fresh = resetDemoWorkspace();
    setProfile(fresh.profile);
    setFarms(fresh.farms);
    setBundles(fresh.bundles);
  };

  const handleClearDemo = () => {
    const empty = clearDemoWorkspaceData();
    setProfile(empty.profile);
    setFarms(empty.farms);
    setBundles(empty.bundles);
  };

  // Public routes when not in workspace
  if (route === 'landing') {
    return (
      <>
        {quotaBanner}
        <LandingPage
          isAuthenticated={Boolean(mode)}
          onStartAssessment={handleStartAssessmentFromLanding}
          onExploreSample={handleExploreSample}
          onOpenAuth={() => setRoute('auth')}
          onOpenHelp={() => {
            if (mode) {
              setRoute('settings');
            } else {
              void enterDemoMode('settings');
            }
          }}
        />
      </>
    );
  }

  if (route === 'auth' || !mode) {
    return (
      <>
        {quotaBanner}
        <AuthPage
          onBackToLanding={() => setRoute('landing')}
          onEnterDemoMode={() => void enterDemoMode('dashboard')}
          onAuthSuccess={(user) => {
            setMode('firebase');
            setUserId(user.uid);
            setUserEmail(user.email);
            setRoute('dashboard');
            void loadWorkspace('firebase', user.uid, user.email, user.displayName);
          }}
        />
      </>
    );
  }

  const activeBundle =
    bundles.find((b) => b.assessment.id === activeAssessmentId) ??
    bundles[0] ??
    null;

  return (
    <>
      {quotaBanner}
      <AppShell
        currentRoute={route}
        onNavigate={(nextRoute) => {
          setRoute(nextRoute);
          window.scrollTo({ top: 0 });
        }}
        mode={mode}
        userName={profile.fullName || userEmail}
        onSignOut={() => void handleSignOut()}
        onSwitchToRealAuth={() => setRoute('auth')}
      >
        {workspaceError && (
          <div className="mb-6">
            <InlineAlert tone="error" title="Workspace error">
              {workspaceError}
            </InlineAlert>
          </div>
        )}

        {route === 'dashboard' && (
          <DashboardPage
            profile={profile}
            farms={farms}
            bundles={bundles}
            hasDraftAssessment={Boolean(draft)}
            onStartAssessment={(farmId) => {
              setPreselectedFarmId(farmId);
              setRoute('assess');
            }}
            onResumeDraft={() => setRoute('assess')}
            onOpenFarms={() => setRoute('farms')}
            onOpenResult={(id) => {
              setActiveAssessmentId(id);
              setRoute('results');
            }}
            onOpenHistory={() => setRoute('history')}
          />
        )}

        {route === 'farms' && (
          <FarmsPage
            farms={farms}
            defaultRegion={profile.defaultRegion}
            defaultAreaUnit={profile.preferredAreaUnit}
            onSaveFarm={handleSaveFarm}
            onDeleteFarm={handleDeleteFarm}
            onAssessFarm={(farmId) => {
              setPreselectedFarmId(farmId);
              setRoute('assess');
            }}
          />
        )}

        {route === 'assess' && (
          <AssessmentWizardPage
            farms={farms}
            initialFarmId={preselectedFarmId}
            defaultNutrientUnit={profile.preferredNutrientUnit}
            defaultRegion={profile.defaultRegion}
            defaultAreaUnit={profile.preferredAreaUnit}
            draft={draft}
            onSaveDraft={handleSaveDraft}
            onClearDraft={handleClearDraft}
            onSaveFarm={handleSaveFarm}
            onCreateFarmFirst={() => setRoute('farms')}
            onSubmitAssessment={handleSubmitAssessment}
          />
        )}

        {route === 'results' && (
          <ResultsPage
            bundle={activeBundle}
            onBackToHistory={() => setRoute('history')}
            onNewAssessment={(farmId) => {
              setPreselectedFarmId(farmId);
              setRoute('assess');
            }}
          />
        )}

        {route === 'history' && (
          <HistoryPage
            farms={farms}
            bundles={bundles}
            loading={loadingWorkspace}
            error={workspaceError}
            onOpenResult={(id) => {
              setActiveAssessmentId(id);
              setRoute('results');
            }}
            onDeleteBundle={handleDeleteBundle}
            onNewAssessment={() => setRoute('assess')}
          />
        )}

        {route === 'settings' && (
          <SettingsHelpPage
            mode={mode}
            profile={profile}
            farms={farms}
            bundles={bundles}
            onSaveProfile={handleSaveProfile}
            onBackupLocalToFirebase={handleBackupLocalToFirebase}
            onRefreshFromFirebase={handleRefreshFromFirebase}
            onSwitchToFirebaseAuth={() => setRoute('auth')}
            onResetDemoData={handleResetDemo}
            onClearDemoData={handleClearDemo}
            onSignOut={() => void handleSignOut()}
          />
        )}
      </AppShell>
    </>
  );
}
