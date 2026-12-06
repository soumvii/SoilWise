import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  ALL_LANGUAGES,
  findLanguageByCode,
  SUPPORTED_LANGUAGES,
  type SupportedLanguage,
} from './languages';
import { isTranslatableText, lookupStaticTranslation } from './staticTranslations';

const LANG_STORAGE_KEY = 'soilwise_lang_v1';
const CACHE_STORAGE_KEY = 'soilwise_i18n_cache_v1';

interface TranslationContextValue {
  language: string;
  activeLanguageInfo: SupportedLanguage;
  setLanguage: (code: string) => void;
  isTranslating: boolean;
  translationError: string | null;
  clearTranslationError: () => void;
  quickLanguages: SupportedLanguage[];
  allLanguages: SupportedLanguage[];
}

const TranslationContext = createContext<TranslationContextValue>({
  language: 'en',
  activeLanguageInfo: SUPPORTED_LANGUAGES[0],
  setLanguage: () => {},
  isTranslating: false,
  translationError: null,
  clearTranslationError: () => {},
  quickLanguages: SUPPORTED_LANGUAGES,
  allLanguages: ALL_LANGUAGES,
});

interface TextRecord {
  source: string;
  applied: string;
}

function loadSavedLanguage(): string {
  try {
    const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
    if (saved && ALL_LANGUAGES.some((l) => l.code === saved)) {
      return saved;
    }
  } catch {
    // Ignore storage issues
  }
  return 'en';
}

function loadTranslationCache(): Record<string, Record<string, string>> {
  try {
    const raw = window.localStorage.getItem(CACHE_STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw) as Record<string, Record<string, string>>;
    }
  } catch {
    // Ignore corrupted cache
  }
  return {};
}

function persistTranslationCache(cache: Record<string, Record<string, string>>): void {
  try {
    // Keep cache bounded cleanly to recent 6 languages
    const keys = Object.keys(cache);
    const trimmed: Record<string, Record<string, string>> = {};
    for (const k of keys.slice(-6)) {
      const entries = Object.entries(cache[k] || {}).slice(-350);
      trimmed[k] = Object.fromEntries(entries);
    }
    window.localStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // Ignore quota issues
  }
}

function shouldSkipElement(el: Element | null): boolean {
  if (!el) return true;
  const tag = el.tagName;
  if (
    tag === 'SCRIPT' ||
    tag === 'STYLE' ||
    tag === 'NOSCRIPT' ||
    tag === 'CODE' ||
    tag === 'PRE' ||
    tag === 'TEXTAREA' ||
    tag === 'INPUT' ||
    tag === 'SVG' ||
    tag === 'svg'
  ) {
    return true;
  }
  if (el.closest('[data-no-translate="true"]')) return true;
  if (el.closest('svg')) return true;
  return false;
}

function preserveEdgeWhitespace(original: string, translatedCore: string): string {
  const leading = original.match(/^\s*/)?.[0] ?? '';
  const trailing = original.match(/\s*$/)?.[0] ?? '';
  return `${leading}${translatedCore}${trailing}`;
}

export function TranslationProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<string>(loadSavedLanguage);
  const [isTranslating, setIsTranslating] = useState(false);
  const [translationError, setTranslationError] = useState<string | null>(null);

  const textRecordsRef = useRef<WeakMap<Text, TextRecord>>(new WeakMap());
  const trackedNodesRef = useRef<Set<Text>>(new Set());
  const placeholderRecordsRef = useRef<WeakMap<HTMLElement, string>>(new WeakMap());
  const trackedPlaceholdersRef = useRef<Set<HTMLElement>>(new Set());
  const cacheRef = useRef<Record<string, Record<string, string>>>(loadTranslationCache());
  const inFlightKeysRef = useRef<Set<string>>(new Set());
  const isMutatingDomRef = useRef(false);
  const activeLangRef = useRef(language);
  const debounceTimerRef = useRef<number | null>(null);
  const isProcessingRef = useRef(false);
  const needsRescanRef = useRef(false);

  useEffect(() => {
    activeLangRef.current = language;
    document.documentElement.lang = language;
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, language);
    } catch {
      // Ignore
    }
  }, [language]);

  const restoreEnglish = useCallback(() => {
    isMutatingDomRef.current = true;
    try {
      for (const node of trackedNodesRef.current) {
        if (!node.isConnected) {
          trackedNodesRef.current.delete(node);
          continue;
        }
        const rec = textRecordsRef.current.get(node);
        if (rec && node.nodeValue !== rec.source) {
          node.nodeValue = rec.source;
          rec.applied = rec.source;
        }
      }
      for (const el of trackedPlaceholdersRef.current) {
        if (!el.isConnected) {
          trackedPlaceholdersRef.current.delete(el);
          continue;
        }
        const originalPh = placeholderRecordsRef.current.get(el);
        if (originalPh !== undefined) {
          el.setAttribute('placeholder', originalPh);
        }
      }
    } finally {
      isMutatingDomRef.current = false;
    }
  }, []);

  const applyTranslationsToDom = useCallback(async (targetLang: string) => {
    if (isProcessingRef.current) {
      needsRescanRef.current = true;
      return;
    }

    if (targetLang === 'en') {
      restoreEnglish();
      setIsTranslating(false);
      return;
    }

    isProcessingRef.current = true;

    const langInfo = findLanguageByCode(targetLang);
    const langCache = cacheRef.current[targetLang] || {};
    const missingSet = new Set<string>();
    const nodesToUpdate: Array<{ node: Text; rec: TextRecord; trimmed: string }> = [];
    const placeholdersToUpdate: Array<{ el: HTMLElement; original: string; trimmed: string }> = [];

    isMutatingDomRef.current = true;
    try {
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      let current = walker.nextNode();
      while (current) {
        const textNode = current as Text;
        current = walker.nextNode();
        if (shouldSkipElement(textNode.parentElement)) continue;

        const rawNow = textNode.nodeValue ?? '';
        let rec = textRecordsRef.current.get(textNode);
        if (!rec) {
          rec = { source: rawNow, applied: rawNow };
          textRecordsRef.current.set(textNode, rec);
          trackedNodesRef.current.add(textNode);
        } else if (rawNow !== rec.applied) {
          // React updated this node's text dynamically
          rec.source = rawNow;
          rec.applied = rawNow;
        }

        const trimmed = rec.source.trim();
        if (!isTranslatableText(trimmed)) continue;

        const cachedOrStatic =
          langCache[trimmed] ?? lookupStaticTranslation(targetLang, trimmed);
        if (cachedOrStatic) {
          const nextVal = preserveEdgeWhitespace(rec.source, cachedOrStatic);
          if (textNode.nodeValue !== nextVal) {
            textNode.nodeValue = nextVal;
            rec.applied = nextVal;
          }
        } else {
          nodesToUpdate.push({ node: textNode, rec, trimmed });
          if (!inFlightKeysRef.current.has(`${targetLang}::${trimmed}`)) {
            missingSet.add(trimmed);
          }
        }
      }

      // Translate input/textarea placeholders
      const inputEls = document.querySelectorAll<HTMLElement>('input[placeholder], textarea[placeholder]');
      inputEls.forEach((el) => {
        if (el.closest('[data-no-translate="true"]')) return;
        let orig = placeholderRecordsRef.current.get(el);
        if (orig === undefined) {
          orig = el.getAttribute('placeholder') || '';
          placeholderRecordsRef.current.set(el, orig);
          trackedPlaceholdersRef.current.add(el);
        }
        const trimmed = orig.trim();
        if (!isTranslatableText(trimmed)) return;
        const cachedOrStatic =
          langCache[trimmed] ?? lookupStaticTranslation(targetLang, trimmed);
        if (cachedOrStatic) {
          el.setAttribute('placeholder', cachedOrStatic);
        } else {
          placeholdersToUpdate.push({ el, original: orig, trimmed });
          if (!inFlightKeysRef.current.has(`${targetLang}::${trimmed}`)) {
            missingSet.add(trimmed);
          }
        }
      });
    } finally {
      isMutatingDomRef.current = false;
    }

    const missingList = Array.from(missingSet);
    if (missingList.length === 0) {
      isProcessingRef.current = false;
      setIsTranslating(false);
      return;
    }

    setIsTranslating(true);
    for (const text of missingList) {
      inFlightKeysRef.current.add(`${targetLang}::${text}`);
    }

    // Batch translate up to 90 uncached strings in one request to minimize API calls
    const CHUNK_SIZE = 90;
    try {
      for (let i = 0; i < missingList.length; i += CHUNK_SIZE) {
        if (activeLangRef.current !== targetLang) break;
        const chunk = missingList.slice(i, i + CHUNK_SIZE);

        const resp = await fetch('/api/translate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            targetLanguageCode: targetLang,
            targetLanguageName: langInfo.englishName,
            texts: chunk,
          }),
        });

        const data = (await resp.json().catch(() => ({}))) as {
          translations?: string[];
          error?: string;
        };

        if (!resp.ok || !Array.isArray(data.translations)) {
          setTranslationError(
            data.error || 'Full-page translation could not complete right now.',
          );
          break;
        }

        if (!cacheRef.current[targetLang]) {
          cacheRef.current[targetLang] = {};
        }
        chunk.forEach((src, idx) => {
          const translated = data.translations?.[idx];
          if (translated) {
            cacheRef.current[targetLang][src] = translated;
          }
        });
        persistTranslationCache(cacheRef.current);

        // Apply newly translated strings immediately if still active
        if (activeLangRef.current === targetLang) {
          isMutatingDomRef.current = true;
          try {
            const latestCache = cacheRef.current[targetLang];
            for (const item of nodesToUpdate) {
              if (!item.node.isConnected) continue;
              const tr = latestCache[item.trimmed];
              if (tr) {
                const nextVal = preserveEdgeWhitespace(item.rec.source, tr);
                if (item.node.nodeValue !== nextVal) {
                  item.node.nodeValue = nextVal;
                  item.rec.applied = nextVal;
                }
              }
            }
            for (const ph of placeholdersToUpdate) {
              if (!ph.el.isConnected) continue;
              const tr = latestCache[ph.trimmed];
              if (tr) {
                ph.el.setAttribute('placeholder', tr);
              }
            }
          } finally {
            isMutatingDomRef.current = false;
          }
        }
      }
    } catch {
      setTranslationError(
        'Network error while translating remaining text. Offline phrases remain translated.',
      );
    } finally {
      isProcessingRef.current = false;
      for (const text of missingList) {
        inFlightKeysRef.current.delete(`${targetLang}::${text}`);
      }
      if (activeLangRef.current === targetLang) {
        setIsTranslating(false);
      }
      if (needsRescanRef.current && activeLangRef.current === targetLang) {
        needsRescanRef.current = false;
        window.setTimeout(() => {
          void applyTranslationsToDom(activeLangRef.current);
        }, 120);
      }
    }
  }, [restoreEnglish]);

  const setLanguage = useCallback((nextCode: string) => {
    setTranslationError(null);
    needsRescanRef.current = false;
    setLanguageState(nextCode);
  }, []);

  // Trigger translation on language change & observe DOM mutations for route transitions
  useEffect(() => {
    void applyTranslationsToDom(language);

    if (language === 'en') {
      return undefined;
    }

    const observer = new MutationObserver((mutations) => {
      if (isMutatingDomRef.current) return;
      const hasTranslatableMutation = mutations.some((m) => {
        const el =
          m.target instanceof Element ? m.target : m.target.parentElement;
        return Boolean(el && !el.closest('[data-no-translate="true"]') && !el.closest('svg'));
      });
      if (!hasTranslatableMutation) return;

      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
      }
      debounceTimerRef.current = window.setTimeout(() => {
        void applyTranslationsToDom(activeLangRef.current);
      }, 260);
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
    });

    return () => {
      observer.disconnect();
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
      }
    };
  }, [language, applyTranslationsToDom]);

  return (
    <TranslationContext.Provider
      value={{
        language,
        activeLanguageInfo: findLanguageByCode(language),
        setLanguage,
        isTranslating,
        translationError,
        clearTranslationError: () => setTranslationError(null),
        quickLanguages: SUPPORTED_LANGUAGES,
        allLanguages: ALL_LANGUAGES,
      }}
    >
      {children}
    </TranslationContext.Provider>
  );
}

export function useSiteTranslation() {
  return useContext(TranslationContext);
}
