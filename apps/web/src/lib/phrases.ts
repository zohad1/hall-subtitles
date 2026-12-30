interface Phrases {
  waiting: string;
  nobody: string;
  offline: string;
  over: string;
  newest: string;
  save: string;
  language: string;
}

const EN: Phrases = {
  waiting: 'The first words will appear here.',
  nobody: 'Nobody translates into your language yet. The speaker can see that you want it.',
  offline: 'No connection. Trying again…',
  over: 'The talk is over.',
  newest: 'Newest words',
  save: 'Keep the text',
  language: 'Your language',
};

/** The few words around the subtitles, for people who read no English. */
const PHRASES: Record<string, Phrases> = {
  en: EN,
  ur: {
    waiting: 'پہلے الفاظ یہاں ظاہر ہوں گے۔',
    nobody: 'ابھی کوئی آپ کی زبان میں ترجمہ نہیں کر رہا۔ مقرر دیکھ سکتا ہے کہ آپ کو یہ زبان چاہیے۔',
    offline: 'رابطہ نہیں ہے۔ دوبارہ کوشش ہو رہی ہے…',
    over: 'تقریر ختم ہو گئی۔',
    newest: 'تازہ الفاظ',
    save: 'متن محفوظ کریں',
    language: 'آپ کی زبان',
  },
  ar: {
    waiting: 'ستظهر الكلمات الأولى هنا.',
    nobody: 'لا أحد يترجم إلى لغتك بعد. يمكن للمتحدث أن يرى أنك تريدها.',
    offline: 'لا يوجد اتصال. نحاول مرة أخرى…',
    over: 'انتهت الكلمة.',
    newest: 'أحدث الكلمات',
    save: 'احفظ النص',
    language: 'لغتك',
  },
  hi: {
    waiting: 'पहले शब्द यहाँ दिखेंगे।',
    nobody: 'अभी कोई आपकी भाषा में अनुवाद नहीं कर रहा है। वक्ता देख सकता है कि आपको यह भाषा चाहिए।',
    offline: 'कनेक्शन नहीं है। फिर से कोशिश हो रही है…',
    over: 'भाषण समाप्त हो गया।',
    newest: 'नए शब्द',
    save: 'पाठ सहेजें',
    language: 'आपकी भाषा',
  },
  es: {
    waiting: 'Las primeras palabras aparecerán aquí.',
    nobody: 'Todavía nadie traduce a tu idioma. Quien habla puede ver que lo quieres.',
    offline: 'Sin conexión. Intentándolo de nuevo…',
    over: 'La charla ha terminado.',
    newest: 'Lo más nuevo',
    save: 'Guardar el texto',
    language: 'Tu idioma',
  },
  fr: {
    waiting: 'Les premiers mots apparaîtront ici.',
    nobody: 'Personne ne traduit encore dans votre langue. L’orateur voit que vous la voulez.',
    offline: 'Pas de connexion. Nouvel essai…',
    over: 'L’exposé est terminé.',
    newest: 'Derniers mots',
    save: 'Garder le texte',
    language: 'Votre langue',
  },
  de: {
    waiting: 'Hier erscheinen die ersten Worte.',
    nobody: 'Noch übersetzt niemand in Ihre Sprache. Auf der Bühne sieht man Ihren Wunsch.',
    offline: 'Keine Verbindung. Neuer Versuch…',
    over: 'Der Vortrag ist zu Ende.',
    newest: 'Neueste Worte',
    save: 'Text behalten',
    language: 'Ihre Sprache',
  },
};

export const phrasesIn = (lang: string): Phrases & { lang: string } =>
  PHRASES[lang] ? { ...PHRASES[lang], lang } : { ...EN, lang: 'en' };
