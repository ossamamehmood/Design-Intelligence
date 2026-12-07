/**
 * Languages: which language a design is written in, which way it reads, and the type rules and fonts its script needs.
 * Latin display faces have no Arabic, Devanagari or CJK glyphs, so a design in those scripts gets a Noto (or a
 * script-native) face as the fallback right behind its own fonts: Latin words keep the direction's type, the rest
 * renders in a face made for it instead of whatever the system has.
 */

export type Script = 'latin' | 'cyrillic' | 'greek' | 'arabic' | 'hebrew' | 'devanagari' | 'bengali' | 'thai' | 'han' | 'kana' | 'hangul';

export interface Lang {
  code: string;
  name: string;
  native: string;
  dir: 'ltr' | 'rtl';
  script: Script;
  /** Google Fonts families for this script: display then body. Empty for scripts the direction's fonts already cover. */
  fonts: [string, string] | [];
}

export const LANGS: Lang[] = [
  { code: 'en', name: 'English', native: 'English', dir: 'ltr', script: 'latin', fonts: [] },
  { code: 'es', name: 'Spanish', native: 'Español', dir: 'ltr', script: 'latin', fonts: [] },
  { code: 'fr', name: 'French', native: 'Français', dir: 'ltr', script: 'latin', fonts: [] },
  { code: 'de', name: 'German', native: 'Deutsch', dir: 'ltr', script: 'latin', fonts: [] },
  { code: 'pt', name: 'Portuguese', native: 'Português', dir: 'ltr', script: 'latin', fonts: [] },
  { code: 'it', name: 'Italian', native: 'Italiano', dir: 'ltr', script: 'latin', fonts: [] },
  { code: 'nl', name: 'Dutch', native: 'Nederlands', dir: 'ltr', script: 'latin', fonts: [] },
  { code: 'tr', name: 'Turkish', native: 'Türkçe', dir: 'ltr', script: 'latin', fonts: [] },
  { code: 'id', name: 'Indonesian', native: 'Bahasa Indonesia', dir: 'ltr', script: 'latin', fonts: [] },
  { code: 'vi', name: 'Vietnamese', native: 'Tiếng Việt', dir: 'ltr', script: 'latin', fonts: ['Be Vietnam Pro', 'Be Vietnam Pro'] },
  { code: 'pl', name: 'Polish', native: 'Polski', dir: 'ltr', script: 'latin', fonts: [] },
  { code: 'ru', name: 'Russian', native: 'Русский', dir: 'ltr', script: 'cyrillic', fonts: ['Noto Sans', 'Noto Sans'] },
  { code: 'uk', name: 'Ukrainian', native: 'Українська', dir: 'ltr', script: 'cyrillic', fonts: ['Noto Sans', 'Noto Sans'] },
  { code: 'el', name: 'Greek', native: 'Ελληνικά', dir: 'ltr', script: 'greek', fonts: ['Noto Sans', 'Noto Sans'] },
  { code: 'ar', name: 'Arabic', native: 'العربية', dir: 'rtl', script: 'arabic', fonts: ['Noto Kufi Arabic', 'Noto Sans Arabic'] },
  { code: 'ur', name: 'Urdu', native: 'اردو', dir: 'rtl', script: 'arabic', fonts: ['Noto Nastaliq Urdu', 'Noto Naskh Arabic'] },
  { code: 'fa', name: 'Persian', native: 'فارسی', dir: 'rtl', script: 'arabic', fonts: ['Vazirmatn', 'Vazirmatn'] },
  { code: 'he', name: 'Hebrew', native: 'עברית', dir: 'rtl', script: 'hebrew', fonts: ['Noto Sans Hebrew', 'Noto Sans Hebrew'] },
  { code: 'hi', name: 'Hindi', native: 'हिन्दी', dir: 'ltr', script: 'devanagari', fonts: ['Tiro Devanagari Hindi', 'Noto Sans Devanagari'] },
  { code: 'bn', name: 'Bengali', native: 'বাংলা', dir: 'ltr', script: 'bengali', fonts: ['Noto Serif Bengali', 'Noto Sans Bengali'] },
  { code: 'th', name: 'Thai', native: 'ไทย', dir: 'ltr', script: 'thai', fonts: ['Noto Sans Thai', 'Noto Sans Thai'] },
  { code: 'zh', name: 'Chinese (Simplified)', native: '简体中文', dir: 'ltr', script: 'han', fonts: ['Noto Serif SC', 'Noto Sans SC'] },
  { code: 'zh-Hant', name: 'Chinese (Traditional)', native: '繁體中文', dir: 'ltr', script: 'han', fonts: ['Noto Serif TC', 'Noto Sans TC'] },
  { code: 'ja', name: 'Japanese', native: '日本語', dir: 'ltr', script: 'kana', fonts: ['Noto Serif JP', 'Noto Sans JP'] },
  { code: 'ko', name: 'Korean', native: '한국어', dir: 'ltr', script: 'hangul', fonts: ['Noto Serif KR', 'Noto Sans KR'] },
];

export const langByCode = (code?: string | null): Lang | null => (code ? LANGS.find((l) => l.code.toLowerCase() === code.toLowerCase()) ?? null : null);

const RANGES: [Script, RegExp][] = [
  ['arabic', /[؀-ۿݐ-ݿࢠ-ࣿﭐ-﷿ﹰ-﻿]/g],
  ['hebrew', /[֐-׿יִ-ﭏ]/g],
  ['devanagari', /[ऀ-ॿ]/g],
  ['bengali', /[ঀ-৿]/g],
  ['thai', /[฀-๿]/g],
  ['kana', /[぀-ヿ]/g],
  ['hangul', /[가-힯ᄀ-ᇿ]/g],
  ['han', /[一-鿿㐀-䶿]/g],
  ['cyrillic', /[Ѐ-ӿ]/g],
  ['greek', /[Ͱ-Ͽ]/g],
];

/** Which script most of the letters in a text are in (Latin when none stands out). */
export function scriptOf(text: string): Script {
  const letters = (text.match(/\p{L}/gu) ?? []).length || 1;
  const counts = RANGES.map(([s, re]) => [s, (text.match(re) ?? []).length] as const).sort((a, b) => b[1] - a[1]);
  const [top, n] = counts[0];
  if (n === 0) return 'latin';
  // Japanese mixes kanji with kana: any real share of kana makes it Japanese, not Chinese.
  const kana = counts.find(([s]) => s === 'kana')![1];
  if ((top === 'han' || top === 'kana') && kana >= 0.08 * letters) return 'kana';
  return n >= 0.3 * letters ? top : 'latin';
}

const NAMED = LANGS.filter((l) => l.code !== 'en').map((l) => [l, new RegExp(`\\b(?:in|into|written in|copy in|language:?|translated? (?:in)?to)\\s+(?:(?:traditional|simplified|standard|modern|brazilian|european|mexican|egyptian|gulf|levantine)\\s+)?${l.name.split(' ')[0]}\\b|\\b${l.name.split(' ')[0]}[- ](?:language|copy|text|version|only)\\b`, 'i')] as const);

/**
 * The language a brief asks for: one named in it ("a poster in Japanese", "Arabic copy"), else the script it is
 * written in. Null means English or another Latin language the brief's own words carry.
 */
export function detectLang(brief: string): Lang | null {
  for (const [l, re] of NAMED) if (re.test(brief)) return /traditional/i.test(brief) && l.code === 'zh' ? langByCode('zh-Hant') : l;
  const s = scriptOf(brief);
  const first = { arabic: 'ar', hebrew: 'he', devanagari: 'hi', bengali: 'bn', thai: 'th', han: 'zh', kana: 'ja', hangul: 'ko', cyrillic: 'ru', greek: 'el', latin: '' }[s];
  if (s === 'arabic' && /[ھہےٹڈڑ]/.test(brief)) return langByCode('ur'); // letters only Urdu uses
  if (s === 'arabic' && /[پچژگی]/.test(brief) && !/[ةى]/.test(brief)) return langByCode('fa');
  return langByCode(first);
}

/** Typesetting rules the designer follows for this script. */
export function languageBlock(lang: Lang | null): string {
  if (!lang || lang.code === 'en') return '';
  const rules: string[] = [`Write every visible word in ${lang.name} (${lang.native}), as a native copywriter would, not a literal translation. Keep the brand name as the brief writes it.`, `Set <html lang="${lang.code}"${lang.dir === 'rtl' ? ' dir="rtl"' : ''}>.`];
  if (lang.dir === 'rtl')
    rules.push('Right to left: mirror the whole layout (the logo and the reading start on the right, nav and arrows point the other way), align reading text to the start (text-align: start, never left), use logical properties (margin-inline-start, padding-inline-end, inset-inline-start) instead of left and right, and flip directional icons. Numbers and Latin words stay left to right inside the line.');
  if (lang.script === 'arabic')
    rules.push('Arabic script: never letter-space it (it breaks the joins), no uppercase or small caps, no italic; give body text a line-height of 1.7 to 1.9 and headings 1.3 or more, because the script has tall ascenders and deep descenders. Headings in Arabic run about 10% larger than Latin at the same weight to read as strong.');
  if (lang.script === 'hebrew') rules.push('Hebrew: no letter-spacing, no uppercase, no italic; body line-height 1.6 or more.');
  if (lang.script === 'han' || lang.script === 'kana')
    rules.push(`${lang.script === 'kana' ? 'Japanese' : 'Chinese'}: no italic, no uppercase, no negative letter-spacing (CJK glyphs are full-width squares; use letter-spacing 0 to 0.05em); body line-height 1.7 to 1.9; keep lines to about 30 to 40 characters; use line-break: strict and keep punctuation from starting a line. Headlines are short: about 8 to 14 characters. Use full-width punctuation (。、「」).`);
  if (lang.script === 'hangul') rules.push('Korean: word-break: keep-all so words do not split mid-word, no italic, no negative letter-spacing, body line-height 1.7 or more.');
  if (lang.script === 'devanagari' || lang.script === 'bengali')
    rules.push('Indic script: the headline bar and stacked conjuncts need room, so body line-height 1.7 or more and headings 1.3 or more; no letter-spacing, no uppercase, no italic.');
  if (lang.script === 'thai') rules.push('Thai: no spaces between words, so allow line breaks with word-break: normal and line-break: auto; line-height 1.7 or more for the tone marks; no letter-spacing.');
  if (lang.script === 'latin' && /de|nl|pl|tr|vi/.test(lang.code)) rules.push(`${lang.name} words run long: size headlines so the longest word fits its line, and use hyphens: auto with lang="${lang.code}".`);
  return `LANGUAGE:\n${rules.map((r) => `- ${r}`).join('\n')}`;
}

const fontsUrl = (fams: string[]) =>
  `https://fonts.googleapis.com/css2?${[...new Set(fams)].map((f) => `family=${f.replace(/ /g, '+')}:wght@400;500;700`).join('&')}&display=swap`;

/** Adds a family behind the first one in a font stack, ahead of the generic family. */
function withFallback(stack: string, family: string): string {
  if (stack.includes(family)) return stack;
  const parts = stack.split(',').map((s) => s.trim());
  const generic = parts.findIndex((p) => /^(serif|sans-serif|monospace|cursive|system-ui|ui-[a-z-]+)$/.test(p));
  const at = generic < 0 ? parts.length : generic;
  parts.splice(at, 0, `'${family}'`);
  return parts.join(', ');
}

/**
 * Finishes a design for its language: sets lang and dir on <html> and loads the script's fonts as the fallback behind
 * the direction's own display and body faces. Idempotent.
 */
export function applyLang(html: string, lang: Lang | null): string {
  if (!lang || lang.code === 'en') return html;
  let out = html.replace(/<html\b([^>]*)>/i, (_m, attrs: string) => {
    let a = attrs.replace(/\s(lang|dir)="[^"]*"/gi, '');
    a += ` lang="${lang.code}"`;
    if (lang.dir === 'rtl') a += ' dir="rtl"';
    return `<html${a}>`;
  });
  if (!lang.fonts.length || out.includes('id="di-lang"')) return out;
  const [display, body] = lang.fonts as [string, string];
  const stackOf = (v: string) => out.match(new RegExp(`--font-${v}\\s*:\\s*([^;}]+)`))?.[1]?.trim();
  const d = stackOf('display') ?? 'sans-serif';
  const b = stackOf('body') ?? 'sans-serif';
  const css = `:root{--font-display:${withFallback(d, display)};--font-body:${withFallback(b, body)}}${['han', 'kana', 'hangul'].includes(lang.script) ? `body{line-break:strict;${lang.script === 'hangul' ? 'word-break:keep-all;' : ''}}` : ''}`;
  const block = `<link rel="stylesheet" href="${fontsUrl([display, body])}"><style id="di-lang">${css}</style>`;
  // After DI's token block so the fallbacks win over the plain stacks; else at the end of <head>.
  if (/<style id="di-tokens">[\s\S]*?<\/style>/.test(out)) out = out.replace(/(<style id="di-tokens">[\s\S]*?<\/style>)/, `$1${block}`);
  else out = /<\/head>/i.test(out) ? out.replace(/<\/head>/i, `${block}</head>`) : block + out;
  return out;
}
