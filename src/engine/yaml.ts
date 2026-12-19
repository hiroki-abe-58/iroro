/**
 * YAML の書き出し。iroro が出す形（入れ子のマップ・スカラーの並び・「値がスカラーだけのマップ」の並び）だけを扱う。
 * 汎用のシリアライザではない。出した文字列が YAML として読めることは、tests/yaml.test.ts が本物のパーサで確かめる。
 */

export type YamlScalar = string | number | boolean;
export type YamlValue = YamlScalar | readonly YamlValue[] | { readonly [key: string]: YamlValue };

/** 引用符なしで書いても文字列のまま読まれる形（英字で始まる、空白や記号を含まない語）。 */
const PLAIN = /^[A-Za-z][A-Za-z0-9_-]*$/;
/** 引用符なしだと真偽値や null として読まれる語（YAML 1.1 の yes / no / on / off も含める）。 */
const RESERVED = new Set(['true', 'false', 'null', 'yes', 'no', 'on', 'off', 'y', 'n']);

function scalar(value: YamlScalar): string {
  if (typeof value !== 'string') return String(value);
  // '#' はコメントの始まりなので、色の値（'#rrggbb'）は必ず引用符で包む
  return PLAIN.test(value) && !RESERVED.has(value.toLowerCase()) ? value : JSON.stringify(value);
}

const isScalar = (value: YamlValue): value is YamlScalar => typeof value !== 'object';
const isList = (value: YamlValue): value is readonly YamlValue[] => Array.isArray(value);
const isFlatMap = (value: YamlValue): value is { readonly [key: string]: YamlScalar } =>
  !isScalar(value) && !isList(value) && Object.values(value).every(isScalar);

/** 値がスカラーだけのマップを 1 行で書く（{ a: 1, b: x }）。並びの要素に使う。 */
const flow = (map: { readonly [key: string]: YamlScalar }): string =>
  `{ ${Object.entries(map)
    .map(([key, value]) => `${scalar(key)}: ${scalar(value)}`)
    .join(', ')} }`;

function lines(value: YamlValue, indent: string): string[] {
  if (isScalar(value)) return [`${indent}${scalar(value)}`];
  if (isList(value)) {
    return value.flatMap((item) => {
      if (isScalar(item)) return [`${indent}- ${scalar(item)}`];
      if (isFlatMap(item)) return [`${indent}- ${flow(item)}`];
      throw new TypeError('並びの要素は、スカラーか、値がスカラーだけのマップに限る');
    });
  }
  return Object.entries(value).flatMap(([key, item]) =>
    isScalar(item) ? [`${indent}${scalar(key)}: ${scalar(item)}`] : [`${indent}${scalar(key)}:`, ...lines(item, `${indent}  `)],
  );
}

/** 値を YAML の文字列にする。comments は先頭に '# ' を付けて並べる。 */
export function toYaml(value: YamlValue, comments: readonly string[] = []): string {
  return [...comments.map((comment) => `# ${comment}`), ...lines(value, '')].join('\n') + '\n';
}
