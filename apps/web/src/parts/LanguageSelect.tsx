import { LANGUAGES } from '../lib/languages.ts';

interface Props {
  id?: string;
  value: string;
  onChange(code: string): void;
}

export function LanguageSelect({ id, value, onChange }: Props) {
  return (
    <select id={id} value={value} onChange={({ target }) => onChange(target.value)}>
      {LANGUAGES.map(({ code, name, english }) => (
        <option key={code} value={code}>
          {name === english ? name : `${english} · ${name}`}
        </option>
      ))}
    </select>
  );
}
