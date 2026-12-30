import { type Text, toSrt } from '@hall/wire';

export function save(name: string, content: string) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([content], { type: 'text/plain;charset=utf-8' }));
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}

const fileName = (title: string, lang: string) =>
  `${title.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'talk'}-${lang}`;

export const saveText = (title: string, lang: string, lines: readonly Text[]) =>
  save(`${fileName(title, lang)}.txt`, `${title}\n\n${lines.map((l) => l.text).join('\n')}\n`);

export const saveSubtitles = (
  title: string,
  lang: string,
  lines: readonly Text[],
  start?: number,
) => save(`${fileName(title, lang)}.srt`, toSrt(lines, start));
