import React from 'react';
import {
  ArrowRight,
  BarChart3,
  Check,
  FlaskConical,
  Globe,
  Languages,
  Loader2,
  MapPin,
  RotateCcw,
} from 'lucide-react';
import { EXTRA_LANGUAGES } from '../../lib/languages';
import { useSiteTranslation } from '../../lib/TranslationContext';
import { Button, InlineAlert } from '../ui/Primitives';

interface FarmerFeaturesTranslatorSectionProps {
  onStartAssessment: () => void;
  onExploreSample: () => void;
}

const FARMER_FEATURES = [
  {
    Icon: Languages,
    title: 'Multi-language website translator',
    description:
      'Switch the entire website—menus, soil questions, crop names, and reports—into your local script with one tap.',
  },
  {
    Icon: MapPin,
    title: 'Google Maps field discovery',
    description:
      'Paste any Google Maps link or drop a pin to detect biome, elevation, and rainfall even if you have no soil lab data.',
  },
  {
    Icon: FlaskConical,
    title: 'Lab report & simple soil notes',
    description:
      'Enter N-P-K and pH values with clear units when tested, or start simply with soil texture and water source.',
  },
  {
    Icon: BarChart3,
    title: 'Climate graphs & crop visuals',
    description:
      'Explore visual rainfall ranges, biome illustrations, and crop-fit score graphs inside every farm report.',
  },
];

export function FarmerFeaturesTranslatorSection({
  onStartAssessment,
  onExploreSample,
}: FarmerFeaturesTranslatorSectionProps) {
  const {
    language,
    activeLanguageInfo,
    setLanguage,
    isTranslating,
    translationError,
    clearTranslationError,
    quickLanguages,
  } = useSiteTranslation();

  const isExtraLanguage = EXTRA_LANGUAGES.some((l) => l.code === language);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
        {/* Left Column: Farmer-Helpful Website Features */}
        <div className="lg:col-span-5 space-y-6">
          <div className="space-y-3">
            <p className="text-[11px] uppercase tracking-[0.14em] font-semibold text-[#4A7C59]">
              Built for Every Farmer
            </p>
            <h2 className="font-display text-3xl sm:text-[2.2rem] leading-[1.15] font-semibold text-[#1C241E] text-balance">
              Helpful farm tools, in any language you read.
            </h2>
            <p className="text-sm sm:text-base text-[#48534B] leading-relaxed">
              Soilwise pairs simple location tools with whole-site translation so every farmer can explore soil and crop guidance in their preferred language.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3.5">
            {FARMER_FEATURES.map(({ Icon, title, description }) => (
              <div
                key={title}
                className="bg-white border border-[#DED8CB] rounded-xl p-4 flex items-start gap-3.5"
              >
                <div className="h-9 w-9 rounded-lg bg-[#E9EFE9] text-[#1B4332] flex items-center justify-center shrink-0">
                  <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                </div>
                <div className="space-y-1 min-w-0">
                  <h3 className="font-display text-base font-semibold text-[#1C241E]">
                    {title}
                  </h3>
                  <p className="text-xs text-[#48534B] leading-relaxed">
                    {description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right Column: Interactive Whole-Website Language Translator */}
        <div
          id="translator"
          className="lg:col-span-7 bg-white border border-[#DED8CB] rounded-2xl p-5 sm:p-7 shadow-[0_8px_30px_rgba(27,67,50,0.06)] space-y-5"
        >
          <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#EAE5D9]">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#1B4332]">
                <Globe className="h-4 w-4 text-[#4A7C59] shrink-0" aria-hidden="true" />
                <span>Whole-Website Language Translator</span>
              </div>
              <h3 className="font-display text-2xl font-semibold text-[#1C241E]">
                Choose your preferred language
              </h3>
              <p className="text-xs sm:text-sm text-[#48534B]">
                Tap your language below to read the entire website—including crop advice and forms—in your script.
              </p>
            </div>

            <div className="shrink-0">
              {isTranslating ? (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1B4332] bg-[#E9EFE9] px-3 py-1.5 rounded-lg">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  <span>Translating page...</span>
                </span>
              ) : (
                <span
                  data-no-translate="true"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1B4332] bg-[#FAF8F3] border border-[#DED8CB] px-3 py-1.5 rounded-lg"
                >
                  <Check className="h-3.5 w-3.5 text-[#4A7C59]" aria-hidden="true" />
                  <span>{activeLanguageInfo.nativeName}</span>
                </span>
              )}
            </div>
          </div>

          {translationError && (
            <InlineAlert tone="warning" title="Translation note">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span>{translationError}</span>
                <button
                  type="button"
                  onClick={clearTranslationError}
                  className="underline font-medium cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            </InlineAlert>
          )}

          {/* 12 Quick Rural & Global Language Cards */}
          <div
            role="radiogroup"
            aria-label="Preferred website language"
            className="grid grid-cols-2 sm:grid-cols-3 gap-2.5"
          >
            {quickLanguages.map((lang) => {
              const selected = language === lang.code;
              return (
                <button
                  key={lang.code}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  data-no-translate="true"
                  onClick={() => setLanguage(lang.code)}
                  className={`text-left rounded-xl px-3.5 py-3 border transition-all cursor-pointer ${
                    selected
                      ? 'bg-[#1B4332] border-[#1B4332] text-[#FAF8F3] shadow-[0_6px_16px_rgba(27,67,50,0.16)]'
                      : 'bg-[#FAF8F3] border-[#DED8CB] text-[#1C241E] hover:border-[#4A7C59] hover:bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-base font-semibold leading-tight">
                      {lang.nativeName}
                    </span>
                    {selected && (
                      <Check className="h-4 w-4 text-[#A3C9A8] shrink-0" aria-hidden="true" />
                    )}
                  </div>
                  <p
                    className={`text-[11px] mt-0.5 truncate ${
                      selected ? 'text-[#FAF8F3]/80' : 'text-[#646F67]'
                    }`}
                  >
                    {lang.englishName} · {lang.regionHint}
                  </p>
                </button>
              );
            })}
          </div>

          {/* More Languages Selector + Reset */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-[#EAE5D9]">
            <div className="flex items-center gap-2.5 flex-wrap">
              <label
                htmlFor="extra-language-select"
                className="text-xs font-medium text-[#48534B]"
              >
                More languages:
              </label>
              <select
                id="extra-language-select"
                data-no-translate="true"
                value={isExtraLanguage ? language : ''}
                onChange={(e) => {
                  if (e.target.value) setLanguage(e.target.value);
                }}
                className="text-xs font-medium bg-[#FAF8F3] border border-[#C6BFAE] rounded-lg px-2.5 py-1.5 text-[#1C241E] cursor-pointer"
              >
                <option value="">Select another language...</option>
                {EXTRA_LANGUAGES.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.nativeName} ({lang.englishName})
                  </option>
                ))}
              </select>
            </div>

            {language !== 'en' && (
              <button
                type="button"
                onClick={() => setLanguage('en')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1B4332] hover:underline cursor-pointer self-start sm:self-auto"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reset to English</span>
              </button>
            )}
          </div>

          {/* Direct Workspace Action */}
          <div className="bg-[#F5F2EA] border border-[#DED8CB] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs text-[#48534B] leading-relaxed">
              Your selected language stays active when you open the farm assessment wizard, climate maps, and printable reports.
            </p>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Button size="sm" onClick={onStartAssessment}>
                <span>Start assessment</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
              <Button variant="secondary" size="sm" onClick={onExploreSample}>
                Demo report
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
