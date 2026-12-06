export interface SupportedLanguage {
  code: string;
  nativeName: string;
  englishName: string;
  regionHint: string;
}

export const SUPPORTED_LANGUAGES: SupportedLanguage[] = [
  { code: 'en', nativeName: 'English', englishName: 'English', regionHint: 'Default' },
  { code: 'hi', nativeName: 'हिन्दी', englishName: 'Hindi', regionHint: 'North & Central India' },
  { code: 'mr', nativeName: 'मराठी', englishName: 'Marathi', regionHint: 'Maharashtra' },
  { code: 'kn', nativeName: 'ಕನ್ನಡ', englishName: 'Kannada', regionHint: 'Karnataka' },
  { code: 'ta', nativeName: 'தமிழ்', englishName: 'Tamil', regionHint: 'Tamil Nadu' },
  { code: 'te', nativeName: 'తెలుగు', englishName: 'Telugu', regionHint: 'Andhra & Telangana' },
  { code: 'bn', nativeName: 'বাংলা', englishName: 'Bengali', regionHint: 'Bengal & East' },
  { code: 'pa', nativeName: 'ਪੰਜਾਬੀ', englishName: 'Punjabi', regionHint: 'Punjab' },
  { code: 'gu', nativeName: 'ગુજરાતી', englishName: 'Gujarati', regionHint: 'Gujarat' },
  { code: 'es', nativeName: 'Español', englishName: 'Spanish', regionHint: 'Latin America & Spain' },
  { code: 'sw', nativeName: 'Kiswahili', englishName: 'Swahili', regionHint: 'East Africa' },
  { code: 'fr', nativeName: 'Français', englishName: 'French', regionHint: 'West Africa & Europe' },
];

export const EXTRA_LANGUAGES: SupportedLanguage[] = [
  { code: 'ml', nativeName: 'മലയാളം', englishName: 'Malayalam', regionHint: 'Kerala' },
  { code: 'or', nativeName: 'ଓଡ଼ିଆ', englishName: 'Odia', regionHint: 'Odisha' },
  { code: 'as', nativeName: 'অসমীয়া', englishName: 'Assamese', regionHint: 'Assam' },
  { code: 'ur', nativeName: 'اردو', englishName: 'Urdu', regionHint: 'South Asia' },
  { code: 'ne', nativeName: 'नेपाली', englishName: 'Nepali', regionHint: 'Nepal & Hills' },
  { code: 'pt', nativeName: 'Português', englishName: 'Portuguese', regionHint: 'Brazil & Lusophone' },
  { code: 'ar', nativeName: 'العربية', englishName: 'Arabic', regionHint: 'MENA' },
  { code: 'id', nativeName: 'Bahasa Indonesia', englishName: 'Indonesian', regionHint: 'Indonesia' },
];

export const ALL_LANGUAGES: SupportedLanguage[] = [
  ...SUPPORTED_LANGUAGES,
  ...EXTRA_LANGUAGES,
];

export function findLanguageByCode(code: string): SupportedLanguage {
  return ALL_LANGUAGES.find((l) => l.code === code) ?? SUPPORTED_LANGUAGES[0];
}
