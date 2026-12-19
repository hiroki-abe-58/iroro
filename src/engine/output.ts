/**
 * 書き出しの形。CLI と MCP が、同じ結果を同じ文字列にする。
 */
import { PAIR_COMMENTS, toPairDocument, type PairCheck } from './contrast';
import { toCss } from './css';
import { toDocument, toYamlDocument } from './document';
import { MOODS_COMMENTS, toMoodsDocument } from './mood';
import type { Result } from './result';
import { toYaml, type YamlValue } from './yaml';

/** データとして読む形。 */
export const DATA_FORMATS = ['yaml', 'json'] as const;
export type DataFormat = (typeof DATA_FORMATS)[number];

/** 配色を書き出す形。css は、そのままスタイルシートに貼るためのカスタムプロパティ。 */
export const PALETTE_FORMATS = [...DATA_FORMATS, 'css'] as const;
export type PaletteFormat = (typeof PALETTE_FORMATS)[number];

export const DEFAULT_FORMAT = 'yaml' satisfies DataFormat;

const toJson = (value: YamlValue): string => `${JSON.stringify(value, null, 2)}\n`;

export function renderPalette(result: Result, format: PaletteFormat): string {
  switch (format) {
    case 'yaml':
      return toYamlDocument(result);
    case 'json':
      return toJson(toDocument(result));
    case 'css':
      return toCss(result);
  }
}

const renderData = (document: YamlValue, comments: readonly string[], format: DataFormat): string =>
  format === 'json' ? toJson(document) : toYaml(document, comments);

export const renderPairCheck = (check: PairCheck, format: DataFormat): string =>
  renderData(toPairDocument(check), PAIR_COMMENTS, format);

/** 雰囲気の一覧。 */
export const renderMoods = (format: DataFormat): string => renderData(toMoodsDocument(), MOODS_COMMENTS, format);
