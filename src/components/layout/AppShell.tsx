import React, { useState } from 'react';
import {
  ClipboardPlus,
  Globe,
  HelpCircle,
  History,
  LayoutDashboard,
  Loader2,
  LogOut,
  MapPin,
  Menu,
  Sprout,
  X,
} from 'lucide-react';
import type { WorkspaceMode } from '../../lib/dataService';
import { useSiteTranslation } from '../../lib/TranslationContext';
import { SoilwiseMark } from '../ui/BotanicalArtwork';

export type AppRoute =
  | 'landing'
  | 'auth'
  | 'dashboard'
  | 'farms'
  | 'assess'
  | 'results'
  | 'history'
  | 'settings';

interface AppShellProps {
  currentRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  mode: WorkspaceMode;
  userName: string;
  onSignOut: () => void;
  onSwitchToRealAuth?: () => void;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{
  route: AppRoute;
  label: string;
  mobileLabel: string;
  Icon: typeof LayoutDashboard;
}> = [
  { route: 'dashboard', label: 'Dashboard', mobileLabel: 'Home', Icon: LayoutDashboard },
  { route: 'farms', label: 'Farms', mobileLabel: 'Farms', Icon: MapPin },
  { route: 'assess', label: 'New assessment', mobileLabel: 'Assess', Icon: ClipboardPlus },
  { route: 'history', label: 'History', mobileLabel: 'History', Icon: History },
  { route: 'settings', label: 'Help & settings', mobileLabel: 'Help', Icon: HelpCircle },
];

export function AppShell({
  currentRoute,
  onNavigate,
  mode,
  userName,
  onSignOut,
  onSwitchToRealAuth,
  children,
}: AppShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { language, setLanguage, allLanguages, isTranslating } = useSiteTranslation();

  const handleNav = (route: AppRoute) => {
    setMobileMenuOpen(false);
    onNavigate(route);
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#FAF8F3] text-[#1C241E]">
      {/* Desktop Solid Botanical Sidebar */}
      <aside
        aria-label="Primary navigation"
        className="no-print hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-[#FAF8F3] border-r border-[#DED8CB] lg:sticky lg:top-0 lg:h-screen"
      >
        <div className="px-5 py-5 border-b border-[#DED8CB]">
          <button
            type="button"
            onClick={() => handleNav('landing')}
            className="flex items-center gap-2.5 text-left cursor-pointer group"
          >
            <SoilwiseMark className="h-7 w-7 shrink-0" />
            <span className="font-display text-xl font-semibold tracking-tight text-[#1B4332]">
              Soilwise
            </span>
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map(({ route, label, Icon }) => {
            const active =
              currentRoute === route ||
              (currentRoute === 'results' && route === 'history');
            return (
              <button
                key={route}
                type="button"
                onClick={() => handleNav(route)}
                aria-current={active ? 'page' : undefined}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium cursor-pointer whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-[#1B4332] text-[#FAF8F3] shadow-xs'
                    : 'text-[#39453C] hover:bg-[#EAE5D9]/70 hover:text-[#1C241E]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        <div className="px-4 py-3 border-t border-[#DED8CB] space-y-2" data-no-translate="true">
          <div className="flex items-center justify-between text-[11px] font-medium text-[#3D4A40]">
            <span className="inline-flex items-center gap-1.5">
              <Globe className="h-3.5 w-3.5 text-[#4A7C59]" aria-hidden="true" />
              <span>Language</span>
            </span>
            {isTranslating && (
              <Loader2 className="h-3 w-3 animate-spin text-[#1B4332]" aria-hidden="true" />
            )}
          </div>
          <select
            aria-label="Workspace language"
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            className="w-full bg-white border border-[#DED8CB] rounded-xl px-2.5 py-1.5 text-xs font-medium text-[#1C241E] cursor-pointer focus:outline-none focus:border-[#1B4332]"
          >
            {allLanguages.map((lang) => (
              <option key={lang.code} value={lang.code}>
                {lang.nativeName} ({lang.englishName})
              </option>
            ))}
          </select>
        </div>

        <div className="p-4 border-t border-[#DED8CB]">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-medium text-[#1C241E] truncate">
                {userName || 'Farmer Account'}
              </p>
              <p className="text-xs text-[#5A665E]">
                {mode === 'demo' ? 'Local demo workspace' : 'Backed up in Firebase'}
              </p>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              aria-label={mode === 'demo' ? 'Exit demo mode' : 'Sign out'}
              className="p-2 rounded-xl text-[#3D4A40] hover:bg-[#EAE5D9] hover:text-[#1C241E] cursor-pointer shrink-0 transition-colors"
              title={mode === 'demo' ? 'Exit demo mode' : 'Sign out'}
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Header (< 56px height) */}
      <header className="no-print lg:hidden sticky top-0 z-30 h-14 bg-white border-b border-[#DED8CB] px-4 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => handleNav('dashboard')}
          className="flex items-center gap-2 cursor-pointer shrink-0"
        >
          <SoilwiseMark className="h-6 w-6 shrink-0" />
          <span className="font-display text-lg font-semibold text-[#1B4332]">
            Soilwise
          </span>
        </button>

        <div className="flex items-center gap-2">
          <div className="relative flex items-center" data-no-translate="true">
            <Globe
              className="h-3.5 w-3.5 text-[#4A7C59] absolute left-2 pointer-events-none"
              aria-hidden="true"
            />
            <select
              aria-label="Workspace language"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="appearance-none bg-[#F5F2EA] border border-[#DED8CB] rounded-xl pl-6 pr-2.5 py-1 text-xs font-medium text-[#1C241E] max-w-[96px] truncate cursor-pointer"
            >
              {allLanguages.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.nativeName}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            className="p-2 rounded-xl text-[#1C241E] hover:bg-[#F5F2EA] cursor-pointer"
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </header>

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div className="no-print lg:hidden bg-white border-b border-[#DED8CB] px-4 py-3 space-y-2 shadow-md">
          <div className="flex items-center justify-between text-xs text-[#3D4A40] pb-2 border-b border-[#DED8CB]">
            <span>{userName || 'Farmer Account'}</span>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onSignOut();
              }}
              className="font-medium text-[#991B1B] hover:underline cursor-pointer"
            >
              {mode === 'demo' ? 'Exit demo' : 'Sign out'}
            </button>
          </div>
          {NAV_ITEMS.map(({ route, label, Icon }) => (
            <button
              key={route}
              type="button"
              onClick={() => handleNav(route)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium cursor-pointer ${
                currentRoute === route
                  ? 'bg-[#1B4332] text-[#FAF8F3]'
                  : 'text-[#1C241E] hover:bg-[#F5F2EA]'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      )}

      {/* Main Content Viewport */}
      <div className="flex-1 flex flex-col min-w-0 pb-20 lg:pb-0">
        {mode === 'demo' && (
          <div className="no-print bg-[#FEF5E6] border-b border-[#EED299] px-4 sm:px-8 py-2 text-xs text-[#6B3D08] flex flex-wrap items-center justify-between gap-2">
            <span>
              <strong>Demo Mode active:</strong> Exploring with sample data stored locally in your browser (sign in with Google to back up to Firebase).
            </span>
            {onSwitchToRealAuth && (
              <button
                type="button"
                onClick={onSwitchToRealAuth}
                className="font-semibold underline hover:text-[#1C241E] cursor-pointer whitespace-nowrap"
              >
                Sign in with Google
              </button>
            )}
          </div>
        )}

        <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-8 py-6 sm:py-8 print-full">
          {children}
        </main>

        <footer className="no-print border-t border-[#DED8CB] px-4 sm:px-8 py-4 text-xs text-[#5A665E] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 max-w-5xl w-full mx-auto">
          <div className="flex items-center gap-2">
            <Sprout className="h-3.5 w-3.5 text-[#4A7C59] shrink-0" aria-hidden="true" />
            <span>
              Soilwise provides informational guidance only and does not replace a certified soil lab or local agronomist.
            </span>
          </div>
          <button
            type="button"
            onClick={() => handleNav('settings')}
            className="text-left sm:text-right font-medium text-[#1B4332] hover:underline cursor-pointer whitespace-nowrap"
          >
            Methods, privacy &amp; local resources
          </button>
        </footer>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="no-print lg:hidden fixed bottom-0 inset-x-0 z-30 h-14 bg-white border-t border-[#DED8CB] grid grid-cols-5 shadow-lg"
      >
        {NAV_ITEMS.map(({ route, mobileLabel, Icon }) => {
          const active =
            currentRoute === route ||
            (currentRoute === 'results' && route === 'history');
          return (
            <button
              key={route}
              type="button"
              onClick={() => handleNav(route)}
              aria-current={active ? 'page' : undefined}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium cursor-pointer ${
                active ? 'text-[#1B4332] font-semibold' : 'text-[#5A665E]'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="truncate max-w-full px-1">{mobileLabel}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
