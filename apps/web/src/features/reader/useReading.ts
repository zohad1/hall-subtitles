import type { Shown } from '@hall/wire';
import { useEffect, useRef, useState } from 'react';

/** Reads new lines aloud, for people who cannot see well or cannot read. */
export function useReading(lines: readonly Shown[], lang: string) {
  const [isOn, setOn] = useState(false);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const last = useRef(0);
  useEffect(() => {
    const synthesis = globalThis.speechSynthesis;
    if (!synthesis) return;
    const look = () => setVoices(synthesis.getVoices());
    look();
    synthesis.addEventListener?.('voiceschanged', look);
    return () => {
      synthesis.removeEventListener?.('voiceschanged', look);
      synthesis.cancel();
    };
  }, []);
  const voice = voices.find((one) => one.lang.replace('_', '-').startsWith(lang.slice(0, 2)));
  useEffect(() => {
    if (!isOn || !voice) return;
    for (const { at, text, done } of lines) {
      if (!done || at <= last.current) continue;
      last.current = at;
      const speech = new SpeechSynthesisUtterance(text);
      speech.voice = voice;
      speech.lang = voice.lang;
      speechSynthesis.speak(speech);
    }
  }, [isOn, lines, voice]);
  return {
    isPossible: Boolean(voice),
    isOn: isOn && Boolean(voice),
    toggle: () => {
      // Not the whole evening again.
      last.current = lines.at(-1)?.at ?? 0;
      speechSynthesis.cancel();
      setOn(!isOn);
    },
  };
}
