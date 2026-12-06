import React from 'react';
import {
  ArrowRight,
  BookOpen,
  ClipboardCheck,
  FileDown,
  Globe,
  MapPin,
  ShieldCheck,
  Sprout,
} from 'lucide-react';
import { MotionConfig, motion } from 'motion/react';
import { useSiteTranslation } from '../../lib/TranslationContext';
import { FarmerFeaturesTranslatorSection } from '../landing/FarmerFeaturesTranslatorSection';
import { SoilHorizonIllustration, SoilwiseMark } from '../ui/BotanicalArtwork';
import { Button } from '../ui/Primitives';

interface LandingPageProps {
  onStartAssessment: () => void;
  onExploreSample: () => void;
  onOpenAuth: () => void;
  onOpenHelp: () => void;
  isAuthenticated: boolean;
}

const CAPABILITY_ANCHORS = [
  'Biome Detection',
  'Elevation & Rainfall',
  '5–10 Regional Crops',
  'Market & Risk Outlook',
  'Lab & Field History',
];

export function LandingPage({
  onStartAssessment,
  onExploreSample,
  onOpenAuth,
  onOpenHelp,
  isAuthenticated,
}: LandingPageProps) {
  const { language, setLanguage, allLanguages } = useSiteTranslation();

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#FAF8F3] text-[#1C241E] flex flex-col">
        {/* Centered Floating Navbar */}
        <header className="fixed top-3 sm:top-4 inset-x-0 z-40 flex justify-center px-3 sm:px-6 pointer-events-none">
          <motion.nav
            aria-label="Primary landing navigation"
            initial={{ opacity: 0, y: -14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-auto bg-[#FAF8F3]/95 sm:bg-white border border-[#DED8CB] shadow-md flex items-center justify-between gap-3 sm:gap-8 px-4 sm:px-6 py-2 sm:py-2.5 rounded-full max-w-4xl w-full sm:w-auto"
          >
            {/* Zone 1: Single-line Brand Wordmark */}
            <a
              href="#top"
              className="flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <SoilwiseMark className="h-6 w-6 shrink-0" />
              <span
                style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
                className="italic text-[22px] sm:text-[23px] font-semibold leading-none tracking-[-0.01em] text-[#1B4332] pr-0.5"
              >
                Soilwise
              </span>
            </a>

            {/* Zone 2: 4 Concise Nav Links (Desktop) */}
            <div className="hidden md:flex items-center gap-6 text-[13px] font-medium text-[#39453C]">
              <a
                href="#how-it-works"
                className="hover:text-[#1B4332] hover:underline underline-offset-4 whitespace-nowrap shrink-0 transition-colors"
              >
                How it works
              </a>
              <a
                href="#sample-preview"
                className="hover:text-[#1B4332] hover:underline underline-offset-4 whitespace-nowrap shrink-0 transition-colors"
              >
                Features
              </a>
              <a
                href="#trust"
                className="hover:text-[#1B4332] hover:underline underline-offset-4 whitespace-nowrap shrink-0 transition-colors"
              >
                Transparency
              </a>
              <button
                type="button"
                onClick={onOpenHelp}
                className="hover:text-[#1B4332] hover:underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                Help &amp; units
              </button>
            </div>

            {/* Zone 3: Language Switcher (tablet/desktop) + Action Button */}
            <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
              <div className="hidden sm:flex relative items-center" data-no-translate="true">
                <Globe
                  className="h-3.5 w-3.5 text-[#4A7C59] absolute left-2.5 pointer-events-none"
                  aria-hidden="true"
                />
                <select
                  aria-label="Website language"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="appearance-none bg-[#F5F2EA] border border-[#DED8CB] rounded-full pl-7 pr-3 py-1.5 text-xs font-medium text-[#1C241E] cursor-pointer max-w-[108px] truncate focus:outline-none focus:border-[#1B4332] transition-colors"
                >
                  {allLanguages.map((lang) => (
                    <option key={lang.code} value={lang.code}>
                      {lang.nativeName}
                    </option>
                  ))}
                </select>
              </div>
              <Button
                size="sm"
                onClick={isAuthenticated ? onStartAssessment : onOpenAuth}
                className="rounded-full px-4 sm:px-5 py-2 text-xs sm:text-sm font-semibold whitespace-nowrap"
              >
                {isAuthenticated ? 'Open workspace' : 'Sign in'}
              </Button>
            </div>
          </motion.nav>
        </header>

        <main id="top" className="flex-1">
          {/* Full-Viewport Hero Section matching user reference */}
          <section className="relative w-full min-h-[720px] h-[100svh] overflow-hidden bg-[#EAE5D9]">
            <video
              className="absolute inset-0 w-full h-full object-cover"
              src="/hero.mp4"
              autoPlay
              muted
              loop
              playsInline
              aria-hidden="true"
            />

            {/* Soft Soilwise Ivory Mist Overlays for Dark-Ink Legibility Above & Crisp Light Anchors Below */}
            <div
              aria-hidden="true"
              className="absolute inset-0 pointer-events-none"
              style={{
                background:
                  'linear-gradient(to bottom, rgba(250,248,243,0.85) 0%, rgba(250,248,243,0.58) 42%, rgba(20,28,22,0.18) 68%, rgba(18,24,19,0.72) 100%)',
              }}
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 pointer-events-none"
              style={{
                background:
                  'radial-gradient(ellipse 80% 50% at 50% 25%, rgba(250,248,243,0.85) 0%, rgba(250,248,243,0.30) 65%, transparent 100%)',
              }}
            />

            {/* Top-to-Bottom Centered Hero Content */}
            <div className="relative z-10 h-full flex flex-col justify-between items-center text-center px-4 sm:px-8 pt-20 pb-6 sm:pt-[15vh] sm:pb-8 max-w-3xl mx-auto">
              <div className="flex flex-col items-center">
                <motion.p
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.55, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
                  className="text-xs sm:text-sm font-medium text-[#1B4332] tracking-wide mb-3"
                >
                  Smart Crop &amp; Soil Guidance · Location &amp; Lab Analysis
                </motion.p>

                <motion.h1
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.65, delay: 0.18, ease: [0.16, 1, 0.3, 1] }}
                  className="font-display font-bold text-[#1C241E] text-[34px] xs:text-[38px] sm:text-[clamp(2.5rem,4.5vw,3.65rem)] leading-[1.08] tracking-tight text-balance max-w-2xl"
                >
                  Find the right crops from your location or soil report.
                </motion.h1>

                <motion.p
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.65, delay: 0.3, ease: [0.16, 1, 0.3, 1] }}
                  className="mt-3.5 sm:mt-4 max-w-lg text-[15px] sm:text-[17px] font-normal leading-[1.6] text-[#39453C] text-balance px-2 sm:px-0"
                >
                  Precision agronomic intelligence tailored to your farm location and soil metrics.
                </motion.p>

                <motion.div
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.65, delay: 0.42, ease: [0.16, 1, 0.3, 1] }}
                  className="mt-6 sm:mt-7 flex flex-col sm:flex-row items-center justify-center gap-3 w-full max-w-sm sm:max-w-none"
                >
                  <Button
                    size="lg"
                    onClick={onStartAssessment}
                    className="w-full sm:w-auto shadow-md py-3 px-6 rounded-xl text-sm sm:text-base font-semibold justify-center"
                  >
                    <span>Start a soil assessment</span>
                    <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                  </Button>
                </motion.div>
              </div>

              {/* Bottom Capability Anchors (Floating elegant typography over landscape, exactly as in reference image) */}
              <motion.div
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.65, delay: 0.58, ease: [0.16, 1, 0.3, 1] }}
                className="mt-6 sm:mt-8 w-full text-center"
              >
                <p className="mb-2.5 text-[11px] uppercase tracking-[0.18em] font-semibold text-[#FAF8F3] drop-shadow-md">
                  Built for real field decisions
                </p>
                <div className="flex flex-wrap items-center justify-center gap-x-6 sm:gap-x-8 gap-y-2 max-w-xl mx-auto">
                  {CAPABILITY_ANCHORS.map((item) => (
                    <span
                      key={item}
                      className="font-display text-[15px] sm:text-base font-medium tracking-tight text-[#FAF8F3] drop-shadow-md"
                    >
                      {item}
                    </span>
                  ))}
                </div>
              </motion.div>
            </div>
          </section>

          {/* How It Works */}
          <section
            id="how-it-works"
            className="scroll-mt-24 border-t border-[#DED8CB] bg-[#FAF8F3] py-16 sm:py-24"
          >
            <div className="max-w-6xl mx-auto px-4 sm:px-8 space-y-12 sm:space-y-14">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-14 items-center">
                <div className="lg:col-span-5 space-y-3.5">
                  <p className="text-[11px] uppercase tracking-[0.14em] font-semibold text-[#4A7C59]">
                    How it works
                  </p>
                  <h2 className="font-display text-3xl sm:text-[2.25rem] leading-[1.14] font-semibold text-[#1C241E] text-balance">
                    From coordinates to confident planting.
                  </h2>
                  <p className="text-sm sm:text-base text-[#3D4A40] leading-relaxed max-w-md">
                    Every crop recommendation traces directly back to your land&apos;s climate, water access, and soil profile.
                  </p>
                </div>
                <div className="lg:col-span-7">
                  <div className="bg-white border border-[#DED8CB] rounded-2xl p-1.5 shadow-xs">
                    <div className="rounded-xl overflow-hidden">
                      <SoilHorizonIllustration />
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5 sm:gap-6">
                <div className="bg-white border border-[#DED8CB] rounded-2xl p-6 sm:p-7 space-y-3 shadow-xs hover:border-[#C6BFAE] transition-all">
                  <div className="flex items-center justify-between">
                    <span className="font-mono-tabular text-xs font-semibold tracking-wider text-[#4A7C59]">
                      01
                    </span>
                    <MapPin className="h-4 w-4 text-[#1B4332]/80" aria-hidden="true" />
                  </div>
                  <h3 className="font-display text-lg font-semibold text-[#1C241E]">
                    Start with a map or lab report
                  </h3>
                  <p className="text-sm text-[#3D4A40] leading-relaxed">
                    Enter your soil lab report—or paste a Google Maps link to detect biome, elevation, and rainfall if you don&apos;t know much about your field.
                  </p>
                </div>

                <div className="bg-white border border-[#DED8CB] rounded-2xl p-6 sm:p-7 space-y-3 shadow-xs hover:border-[#C6BFAE] transition-all">
                  <div className="flex items-center justify-between">
                    <span className="font-mono-tabular text-xs font-semibold tracking-wider text-[#4A7C59]">
                      02
                    </span>
                    <ClipboardCheck className="h-4 w-4 text-[#1B4332]/80" aria-hidden="true" />
                  </div>
                  <h3 className="font-display text-lg font-semibold text-[#1C241E]">
                    Share soil &amp; water notes
                  </h3>
                  <p className="text-sm text-[#3D4A40] leading-relaxed">
                    Start with texture and water source, or add lab pH and N-P-K readings when available.
                  </p>
                </div>

                <div className="bg-white border border-[#DED8CB] rounded-2xl p-6 sm:p-7 space-y-3 shadow-xs hover:border-[#C6BFAE] transition-all">
                  <div className="flex items-center justify-between">
                    <span className="font-mono-tabular text-xs font-semibold tracking-wider text-[#4A7C59]">
                      03
                    </span>
                    <FileDown className="h-4 w-4 text-[#1B4332]/80" aria-hidden="true" />
                  </div>
                  <h3 className="font-display text-lg font-semibold text-[#1C241E]">
                    Compare regional crops
                  </h3>
                  <p className="text-sm text-[#3D4A40] leading-relaxed">
                    Review 5–10 crops ranked by climate fit, market outlook, and field caveats.
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* Farmer Features & Whole-Website Translator Section */}
          <section
            id="sample-preview"
            className="scroll-mt-24 border-t border-[#DED8CB] bg-[#FAF8F3] py-16 sm:py-24"
          >
            <FarmerFeaturesTranslatorSection
              onStartAssessment={onStartAssessment}
              onExploreSample={onExploreSample}
            />
          </section>

          {/* Trust & Limitations */}
          <section
            id="trust"
            className="border-t border-[#DED8CB] bg-[#FAF8F3] py-14 sm:py-16"
          >
            <div className="max-w-6xl mx-auto px-4 sm:px-8 grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-white border border-[#DED8CB] rounded-2xl p-6 space-y-3 shadow-xs">
                <div className="flex items-center gap-2.5 text-[#1B4332]">
                  <ShieldCheck className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <h3 className="font-display text-lg font-semibold text-[#1C241E]">
                    No false precision or invented dosages
                  </h3>
                </div>
                <p className="text-sm text-[#3D4A40] leading-relaxed">
                  If soil test data is too sparse or a region is unsupported, Soilwise says so instead of forcing a ranking. Fertilizer guidance focuses on soil constraints and next questions—never fabricated bag counts or guaranteed yields.
                </p>
              </div>

              <div className="bg-white border border-[#DED8CB] rounded-2xl p-6 space-y-3 shadow-xs">
                <div className="flex items-center gap-2.5 text-[#1B4332]">
                  <BookOpen className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <h3 className="font-display text-lg font-semibold text-[#1C241E]">
                    Private farm records &amp; local verification
                  </h3>
                </div>
                <p className="text-sm text-[#3D4A40] leading-relaxed">
                  When signed in with Google, your farm profiles and soil assessments are backed up in Firebase Cloud Firestore under strict owner-only security rules. You can also explore everything immediately in clearly marked Local Demo Mode.
                </p>
              </div>
            </div>
          </section>
        </main>

        {/* Quiet Solid Footer */}
        <footer className="border-t border-[#DED8CB] bg-[#F5F2EA] py-8">
          <div className="max-w-6xl mx-auto px-4 sm:px-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 text-xs text-[#646F67]">
            <div className="flex items-center gap-2">
              <Sprout className="h-4 w-4 text-[#4A7C59] shrink-0" aria-hidden="true" />
              <span>
                Soilwise · Informational crop and soil assessment tool. Always verify with local agricultural experts.
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-5 text-[#1B4332] font-medium">
              <a href="#how-it-works" className="hover:underline">
                About
              </a>
              <button
                type="button"
                onClick={onOpenHelp}
                className="hover:underline cursor-pointer"
              >
                Help &amp; privacy
              </button>
              <button
                type="button"
                onClick={onExploreSample}
                className="hover:underline cursor-pointer"
              >
                Demo mode
              </button>
            </div>
          </div>
        </footer>
      </div>
    </MotionConfig>
  );
}
