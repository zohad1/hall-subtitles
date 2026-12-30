export interface Language {
  code: string;
  /** As its speakers write it. */
  name: string;
  english: string;
  isRightToLeft: boolean;
}

/** The translator inside Chrome knows these: https://developer.chrome.com/docs/ai/translator-api */
const MACHINE =
  'ar bg bn cs da de el en es fi fr he hi hr hu id it ja kn ko lt mr nl no pl pt ro ru sk sl sv ta te th tr uk vi zh zh-Hant';
/** These need a person who helps. */
const PERSON = 'ur ps pa sd fa so sw am ne si my ms tl';
const RIGHT_TO_LEFT = new Set(['ar', 'he', 'ur', 'ps', 'sd', 'fa']);

/** Browsers do not know all of them in their own letters. */
const NAMES: Record<string, string> = {
  my: 'မြန်မာ',
  ps: 'پښتو',
  sd: 'سنڌي',
  zh: '简体中文',
  'zh-Hant': '繁體中文',
  tl: 'Tagalog',
};
const nameIn = (display: string, code: string) => {
  const name = new Intl.DisplayNames([display], { type: 'language' }).of(code) ?? code;
  return name.charAt(0).toLocaleUpperCase(display) + name.slice(1);
};

const machine = new Set(MACHINE.split(' '));
export const canTranslate = (code: string) => machine.has(code);

export const LANGUAGES: Language[] = `${MACHINE} ${PERSON}`
  .split(' ')
  .map((code) => ({
    code,
    name: NAMES[code] ?? nameIn(code, code),
    english: nameIn('en', code),
    isRightToLeft: RIGHT_TO_LEFT.has(code),
  }))
  .sort((a, b) => a.english.localeCompare(b.english));

const byCode = new Map(LANGUAGES.map((language) => [language.code, language]));

export function languageOf(code: string): Language {
  return byCode.get(code) ?? { code, name: code, english: code, isRightToLeft: false };
}

/** The first language of this device that we have. */
export function ownLanguage(): string {
  for (const wish of navigator.languages) {
    if (/^zh-(hant|tw|hk)/i.test(wish)) return 'zh-Hant';
    const code =
      wish
        .split('-')[0]
        ?.replace(/^nb|^nn/, 'no')
        .replace(/^fil$/, 'tl') ?? '';
    if (byCode.has(code)) return code;
  }
  return 'en';
}

/** A speech recognition wants a country as well. */
const COUNTRY: Record<string, string> = {
  ar: 'ar-SA',
  bn: 'bn-BD',
  en: 'en-US',
  es: 'es-ES',
  fa: 'fa-IR',
  hi: 'hi-IN',
  ms: 'ms-MY',
  ne: 'ne-NP',
  pa: 'pa-Guru-IN',
  ps: 'ps-AF',
  pt: 'pt-BR',
  sd: 'sd-IN',
  sw: 'sw-KE',
  tl: 'fil-PH',
  ur: 'ur-PK',
  zh: 'cmn-Hans-CN',
  'zh-Hant': 'cmn-Hant-TW',
  no: 'nb-NO',
};
export const speechTag = (code: string) => COUNTRY[code] ?? code;
