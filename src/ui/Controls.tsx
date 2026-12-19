import { Button, ColorPicker } from '@genelab/gassan';
import type { ReactNode } from 'react';

import { contrastRatio, oklchToHex } from '../engine/color';
import { HARMONIES, LEVELS, TEXT_MIN, TINTS, accentSeed, type Settings } from '../engine/palette';
import { Choice } from './Choice';
import { ImageColors } from './ImageColors';
import { HARMONY_EFFECTS, HARMONY_LABELS, LEVEL_LABELS, TINT_LABELS, formatShift } from './labels';
import { SwatchRadio, type SwatchOption } from './SwatchRadio';

/** すぐ選べる色。色相環をひと回りするように並べる。 */
const PRESETS: readonly SwatchOption[] = [
  { value: '#3346d3', color: '#3346d3', label: 'ブルー' },
  { value: '#6741d9', color: '#6741d9', label: 'バイオレット' },
  { value: '#d6336c', color: '#d6336c', label: 'マゼンタ' },
  { value: '#e03131', color: '#e03131', label: 'レッド' },
  { value: '#f69c90', color: '#f69c90', label: 'サーモン' },
  { value: '#f76707', color: '#f76707', label: 'オレンジ' },
  { value: '#f59f00', color: '#f59f00', label: 'アンバー' },
  { value: '#f0d100', color: '#f0d100', label: 'イエロー' },
  { value: '#bfec36', color: '#bfec36', label: 'ライムイエロー' },
  { value: '#53b93a', color: '#53b93a', label: 'ライム' },
  { value: '#00a05b', color: '#00a05b', label: 'グリーン' },
  { value: '#009c89', color: '#009c89', label: 'ティール' },
  { value: '#0089c9', color: '#0089c9', label: 'スカイ' },
  { value: '#5c6470', color: '#5c6470', label: 'グレー' },
];

/** おまかせの色。くすみすぎず、暗すぎも明るすぎもしない範囲から引く。 */
const randomSeed = (): string =>
  oklchToHex({ l: 0.45 + Math.random() * 0.3, c: 0.1 + Math.random() * 0.1, h: Math.random() * 360 });

/** 色の上に載せる文字（黒か白の、比が大きい方）。 */
const readableOn = (hex: string): string =>
  contrastRatio(hex, '#ffffff') >= contrastRatio(hex, '#000000') ? '#ffffff' : '#000000';

interface ControlsProps {
  settings: Settings;
  onChange: (patch: Partial<Settings>) => void;
}

export function Controls({ settings, onChange }: ControlsProps): ReactNode {
  const harmonies: SwatchOption[] = HARMONIES.map(({ id, shift }) => ({
    value: String(shift),
    color: accentSeed(settings.seed, shift),
    label: HARMONY_EFFECTS[id],
    note: `${HARMONY_LABELS[id]} ${formatShift(shift)}`,
  }));

  return (
    <div className="i-controls-card">
      <div className="i-seed" style={{ background: settings.seed, color: readableOn(settings.seed) }}>
        <span className="i-seed-label">好きな色</span>
        <span className="i-seed-hex">{settings.seed}</span>
      </div>

      <SwatchRadio
        legend="色を選ぶ"
        layout="dots"
        options={PRESETS}
        value={PRESETS.some((preset) => preset.value === settings.seed) ? settings.seed : null}
        onValueChange={(seed) => onChange({ seed })}
      />
      <div className="i-custom">
        <ColorPicker aria-label="好きな色を自分で選ぶ" value={settings.seed} onValueChange={(seed) => onChange({ seed })} />
        <Button variant="secondary" onClick={() => onChange({ seed: randomSeed() })}>
          おまかせ
        </Button>
      </div>

      <ImageColors seed={settings.seed} onPick={(seed) => onChange({ seed })} />

      <SwatchRadio
        legend="アクセントの色"
        hint="メインに添える 2 色目。強調したい所に、少しだけ使う。なじむ色ほど穏やかに、離れた色ほど目立つ。"
        layout="rows"
        options={harmonies}
        value={String(settings.accentShift)}
        onValueChange={(shift) => onChange({ accentShift: Number(shift) })}
      />

      <Choice
        legend="読みやすさの基準"
        hint={`文字と背景の明るさの差を、どこまで求めるか。標準は ${String(TEXT_MIN.AA)}:1 以上、より厳しくは ${String(TEXT_MIN.AAA)}:1 以上（WCAG 2.2 の適合レベル）。`}
        values={LEVELS}
        labels={LEVEL_LABELS}
        value={settings.level}
        onValueChange={(level) => onChange({ level })}
      />
      <Choice
        legend="背景の色づけ"
        hint="ページの地の色に、選んだ色をどのくらい混ぜるか。"
        values={TINTS}
        labels={TINT_LABELS}
        value={settings.tint}
        onValueChange={(tint) => onChange({ tint })}
      />
    </div>
  );
}
