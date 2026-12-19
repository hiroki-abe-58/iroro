/**
 * 書き出すデータの形。配色（colors）だけでなく、それを導いた設定（seed / settings）と、
 * 基準を満たす根拠（standard / evidence）、画面で確かめるための URL（url）を一緒に出す。
 */
import { requirement, roundLc, truncateRatio, type Check } from './evidence';
import { toShareUrl } from './link';
import { ROLES, SCHEMES, harmonyOf, type Scheme, type SchemeColors } from './palette';
import { allChecks, type Result } from './result';
import { toYaml, type YamlValue } from './yaml';

/** 書き出しの形の版。キーを消したり、意味を変えたりしたら上げる（足すだけなら上げない）。 */
export const DOCUMENT_VERSION = 1;

const colorsOf = (colors: SchemeColors): YamlValue => Object.fromEntries(ROLES.map((role) => [role, colors[role]]));

const evidenceOf = (checks: readonly Check[]): YamlValue =>
  checks.map((check) => ({
    fg: check.fg,
    bg: check.bg,
    kind: check.kind,
    ratio: truncateRatio(check.ratio),
    min: check.min,
    criterion: check.criterion,
    'apca-lc': roundLc(check.apca),
    pass: check.pass,
  }));

const bySchemes = (pick: (scheme: Scheme) => YamlValue): YamlValue =>
  Object.fromEntries(SCHEMES.map((scheme) => [scheme, pick(scheme)]));

export function toDocument({ settings, palette, checks }: Result): YamlValue {
  const text = requirement('text', settings.level);
  const nonText = requirement('non-text', settings.level);
  return {
    iroro: DOCUMENT_VERSION,
    url: toShareUrl(settings),
    seed: settings.seed,
    settings: {
      harmony: harmonyOf(settings.accentShift)?.id ?? 'custom',
      'accent-hue-shift': settings.accentShift,
      level: settings.level,
      tint: settings.tint,
    },
    standard: {
      name: 'WCAG 2.2',
      level: settings.level,
      text: { criterion: text.criterion, 'min-ratio': text.min },
      'non-text': { criterion: nonText.criterion, 'min-ratio': nonText.min },
    },
    colors: bySchemes((scheme) => colorsOf(palette[scheme])),
    evidence: bySchemes((scheme) => evidenceOf(checks[scheme])),
  };
}

/**
 * その配色が何から導かれ、基準を満たしているかを 1 文で言う。
 * pairs は、検査した組の呼び方（YAML では、その組が並ぶキーの名前で呼ぶ）。
 */
export function verdictOf(result: Result, pairs = '検査した'): string {
  const checks = allChecks(result);
  const failed = checks.filter((check) => !check.pass).length;
  const standard = `WCAG 2.2 レベル ${result.settings.level} の基準`;
  const verdict =
    failed === 0
      ? `${pairs} ${String(checks.length)} 組すべてが ${standard}を満たす。`
      : `${pairs} ${String(checks.length)} 組のうち ${String(failed)} 組が ${standard}を満たしていない。`;
  return `好きな色 ${result.settings.seed} から導いた。${verdict}`;
}

export function toYamlDocument(result: Result): string {
  return toYaml(toDocument(result), [
    'iroro の配色設定。url を開くと、この配色を画面で確かめられる。',
    verdictOf(result, 'evidence の'),
    'evidence の bg は、その色が載る面のうち比がいちばん小さい面。apca-lc は参考値で、合否には使わない。',
  ]);
}
