export type AmharicDictionary = Readonly<Record<string, string>>;

export const amharicDictionary: AmharicDictionary = {
  'Stock In': 'ገቢ ዕቃ',
  'Current Inventory': 'ያለ ክምችት',
  'Issue Stock': 'ወጪ ዕቃ',
  'Issued / Signed': 'የተሰጡና የተፈረሙ',
  Movements: 'እንቅስቃሴዎች',
  'Menu Plan': 'የምግብ ዕቅድ',
  Assets: 'ንብረቶች',
  Replacements: 'ምትክ ንብረቶች',
  'Register Worker': 'ሠራተኛ መዝግብ',
  'Change Worker Role': 'የሠራተኛ የሥራ ድርሻ ቀይር',
  'Team Leader': 'የቡድን መሪ',
  'Incoming Food': 'ገቢ ምግብ',
  'Forward Food': 'ምግብ አስተላልፍ',
  'Food History': 'የምግብ ታሪክ',
  'Assigned Assets': 'የተመደቡ ንብረቶች',
  'Incoming Assets': 'ገቢ ንብረቶች',
  'Asset History': 'የንብረት ታሪክ',
  'Gate Verification': 'የበር ላይ ማረጋገጫ',
  'Damage Reports': 'የጉዳት ሪፖርቶች',
  'Food Waste': 'የምግብ ብክነት',
  Attendance: 'የመገኘት መዝገብ',
  'Team Workers': 'የቡድን ሠራተኞች',
  Save: 'አስቀምጥ',
  Cancel: 'ሰርዝ',
  Submit: 'አስገባ',
  Approve: 'አጽድቅ',
  Reject: 'ውድቅ አድርግ',
  Search: 'ፈልግ',
  Filter: 'አጣራ',
  Status: 'ሁኔታ',
  'System Accounts': 'የስርዓት መለያዎች',
  'View Users': 'ተጠቃሚዎችን ይመልከቱ',
  'Student Registration': 'የተማሪ ምዝገባ',
  'Register Student': 'ተማሪ ይመዝግቡ',
  'First Name': 'ስም',
  'Last Name': 'የአባት ስም',
  'Phone Number': 'ስልክ ቁጥር',
  'Assigned Team': 'የተመደበ ቡድን',
  'Food Handovers': 'የምግብ ርክክብ',
  'Asset Handovers': 'የንብረት ርክክብ',
  'Breakfast': 'ቁርስ',
  Lunch: 'ምሳ',
  Dinner: 'እራት',
  Monday: 'ሰኞ',
  Tuesday: 'ማክሰኞ',
  Wednesday: 'ረቡዕ',
  Thursday: 'ሐሙስ',
  Friday: 'ዓርብ',
  Saturday: 'ቅዳሜ',
  Sunday: 'እሁድ',
  'Awaiting Acceptance': 'መቀበልን በመጠባበቅ ላይ',
  'Awaiting Signature': 'ፊርማን በመጠባበቅ ላይ',
  'Accepted / Signed': 'ተቀብሎ ተፈርሟል',
  Forwarded: 'ተላልፏል',
  'Low Stock': 'ዝቅተኛ ክምችት',
  'No Results': 'ውጤት አልተገኘም',
  'No records found.': 'ምንም መዝገብ አልተገኘም።',
  'Loading...': 'በመጫን ላይ...',
  'Please wait...': 'እባክዎ ይጠብቁ...',
};

const commonWords: AmharicDictionary = {
  add: 'ጨምር',
  all: 'ሁሉም',
  back: 'ተመለስ',
  date: 'ቀን',
  delete: 'ሰርዝ',
  edit: 'አርትዕ',
  error: 'ስህተት',
  export: 'ወደ ውጭ ላክ',
  failed: 'አልተሳካም',
  name: 'ስም',
  next: 'ቀጣይ',
  no: 'አይ',
  notes: 'ማስታወሻዎች',
  number: 'ቁጥር',
  now: 'አሁን',
  ok: 'እሺ',
  previous: 'ያለፈው',
  print: 'አትም',
  quantity: 'መጠን',
  refresh: 'አድስ',
  required: 'ያስፈልጋል',
  select: 'ይምረጡ',
  success: 'ተሳክቷል',
  yes: 'አዎ',
};

const extensionDictionary = new Map<string, string>();
const cacheKey = 'scms_amharic_translation_cache_v1';
const maxCachedTranslations = 500;
let storageWarningShown = false;

export function normalizeTranslationKey(value: string): string {
  return value.normalize('NFKC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('en');
}

export function findExactAmharicTranslation(
  value: string,
  additionalDictionaries: readonly AmharicDictionary[] = [],
): string | undefined {
  const key = normalizeTranslationKey(value);
  const dictionaries = [extensionDictionary, amharicDictionary, ...additionalDictionaries];
  for (const dictionary of dictionaries) {
    if (dictionary instanceof Map) {
      const match = dictionary.get(key);
      if (match) return match;
      continue;
    }
    for (const [source, translated] of Object.entries(dictionary)) {
      if (normalizeTranslationKey(source) === key) return translated;
    }
  }
  return undefined;
}

export function extendAmharicDictionary(entries: AmharicDictionary): void {
  for (const [source, translated] of Object.entries(entries)) {
    const key = normalizeTranslationKey(source);
    if (key && translated.trim()) extensionDictionary.set(key, translated.trim());
  }
}

export function translateFromLocalLexicon(
  value: string,
  additionalDictionaries: readonly AmharicDictionary[] = [],
): string | undefined {
  const words = value.match(/[A-Za-z]+(?:['’-][A-Za-z]+)*|[^A-Za-z]+/g);
  if (!words) return undefined;
  let translatedAnyWord = false;
  const translated = words.map(word => {
    if (!/^[A-Za-z]+(?:['’-][A-Za-z]+)*$/.test(word)) return word;
    const key = normalizeTranslationKey(word);
    const match = findExactAmharicTranslation(key, [...additionalDictionaries, commonWords]);
    if (!match) return undefined;
    translatedAnyWord = true;
    return match;
  });
  if (translated.some(word => word === undefined) || !translatedAnyWord) return undefined;
  return translated.join('');
}

function readTranslationCache(): Record<string, string> {
  try {
    const raw = localStorage.getItem(cacheKey);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return Object.fromEntries(
        Object.entries(parsed).filter((entry): entry is [string, string] => typeof entry[1] === 'string'),
      );
    }
  } catch (error) {
    if (!storageWarningShown) {
      console.warn('Unable to read the Amharic translation cache.', error);
      storageWarningShown = true;
    }
  }
  return {};
}

export function getCachedAmharicTranslation(value: string): string | undefined {
  return readTranslationCache()[normalizeTranslationKey(value)];
}

function cacheTranslation(source: string, translated: string): void {
  const cache = readTranslationCache();
  const key = normalizeTranslationKey(source);
  delete cache[key];
  cache[key] = translated;
  const entries = Object.entries(cache).slice(-maxCachedTranslations);
  try {
    localStorage.setItem(cacheKey, JSON.stringify(Object.fromEntries(entries)));
  } catch (error) {
    if (!storageWarningShown) {
      console.warn('Unable to save the Amharic translation cache.', error);
      storageWarningShown = true;
    }
  }
}

export function cacheAmharicTranslation(source: string, translated: string): void {
  if (source.trim() && translated.trim()) cacheTranslation(source, translated);
}

export async function translateToAmharic(
  value: string,
  endpoint?: string,
  additionalDictionaries: readonly AmharicDictionary[] = [],
): Promise<string> {
  const exact = findExactAmharicTranslation(value, additionalDictionaries);
  if (exact) return exact;

  const cached = getCachedAmharicTranslation(value);
  if (cached) return cached;

  const local = translateFromLocalLexicon(value, additionalDictionaries);
  if (local) {
    cacheAmharicTranslation(value, local);
    return local;
  }

  if (!endpoint) return value;
  if (value.length > 240 || /(?:https?:\/\/|[\w.+-]+@[\w.-]+\.[A-Za-z]{2,})/.test(value)) return value;

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ q: value, source: 'en', target: 'am', format: 'text' }),
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`Translation service returned HTTP ${response.status}.`);

    const result: unknown = await response.json();
    if (!result || typeof result !== 'object') throw new Error('Translation service returned an invalid response.');
    const translated = 'translatedText' in result && typeof result.translatedText === 'string'
      ? result.translatedText
      : 'translation' in result && typeof result.translation === 'string'
        ? result.translation
        : undefined;
    if (!translated?.trim()) throw new Error('Translation service did not return translated text.');

    cacheAmharicTranslation(value, translated.trim());
    return translated.trim();
  } finally {
    window.clearTimeout(timeout);
  }
}
