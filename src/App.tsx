import { useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { toYamlDocument } from './engine/document';
import { SITE_URL } from './engine/link';
import type { Settings } from './engine/palette';
import { buildResult } from './engine/result';
import { saveSettings } from './state/settings';
import { Choice } from './ui/Choice';
import { Controls } from './ui/Controls';
import { EvidenceSection } from './ui/EvidenceSection';
import { ExportSection } from './ui/ExportSection';
import { MoodPicker } from './ui/MoodPicker';
import { PaletteSection } from './ui/PaletteSection';
import { PreviewSection } from './ui/PreviewSection';
import { StandardsSection } from './ui/StandardsSection';
import { Summary } from './ui/Summary';
import { applyTheme, useScheme } from './ui/theme';
import { VISIONS, VISION_LABELS, VisionFilters, visionFilter, type Vision } from './ui/vision';

const REPOSITORY = 'https://github.com/hiroki-abe-58/iroro';
const GASSAN = 'https://github.com/hiroki-abe-58/gassan';

/** ページの中の行き先。上の帯と、各節の id が同じ並びを使う。 */
const SECTIONS = [
  { id: 'palette', label: '配色' },
  { id: 'preview', label: '見本' },
  { id: 'evidence', label: 'エビデンス' },
  { id: 'yaml', label: 'YAML' },
] as const;

function Logo(): ReactNode {
  return (
    <svg className="i-logo" viewBox="0 0 32 32" aria-hidden="true">
      <circle className="i-logo-main" cx="12" cy="12" r="9" />
      <circle className="i-logo-accent" cx="21" cy="14" r="7" />
      <circle className="i-logo-soft" cx="14" cy="22" r="6" />
    </svg>
  );
}

export function App({ initial }: { initial: Settings }): ReactNode {
  const [settings, setSettings] = useState(initial);
  const [vision, setVision] = useState<Vision>('common');
  const scheme = useScheme();
  const change = (patch: Partial<Settings>): void => setSettings((current) => ({ ...current, ...patch }));

  // 色を動かしている間も摘みが遅れないように、配色の計算と描き直しは後回しにできる値で行う
  const deferred = useDeferredValue(settings);
  const result = useMemo(() => buildResult(deferred), [deferred]);
  const yaml = useMemo(() => toYamlDocument(result), [result]);

  // ページ全体を、いま見ている表示（ライトかダーク）の配色で描く
  useLayoutEffect(() => applyTheme(result.palette[scheme], scheme), [result, scheme]);

  const latest = useRef(settings);
  useEffect(() => {
    latest.current = settings;
    saveSettings(settings);
  }, [settings]);
  // アーティファクトの版が上がってページが読み直されるとき、いまの設定を次の起動へ渡す
  useEffect(() => window.claude?.hot?.snapshot?.(() => latest.current), []);

  return (
    <>
      <a className="i-skip" href="#main">
        本文へ
      </a>
      <VisionFilters />

      <header className="i-topbar">
        <a className="i-brand" href="#main">
          <Logo />
          iroro
        </a>
        <span className="i-badge">WCAG 2.2</span>
        <nav className="i-nav" aria-label="ページの中">
          {SECTIONS.map((section) => (
            <a key={section.id} href={`#${section.id}`}>
              {section.label}
            </a>
          ))}
        </nav>
        <a className="i-topbar-link" href={REPOSITORY}>
          GitHub
        </a>
      </header>

      <main id="main" className="i-main" tabIndex={-1}>
        <div className="i-intro">
          <p className="i-eyebrow">配色ツール</p>
          <h1>好きな色から、読める配色へ。</h1>
          <p className="i-lead">
            色を 1 つ選ぶと、ライトとダークの配色を役割ごとに導く。どの組も WCAG 2.2 のコントラスト比を満たし、その根拠と設定を
            YAML で書き出せる。色が決まっていなければ、雰囲気の言葉や手元の画像から始められる。
          </p>
        </div>

        <MoodPicker settings={settings} scheme={scheme} onApply={change} />

        <div className="i-layout">
          <aside className="i-controls" aria-label="設定">
            <Controls settings={settings} onChange={change} />
          </aside>

          <div className="i-results">
            <Summary result={result} />

            <div className="i-vision">
              <Choice legend="見え方" values={VISIONS} labels={VISION_LABELS} value={vision} onValueChange={setVision} />
              <p className="i-hint">
                P型（1 型）・D型（2 型）は赤と緑、T型（3 型）は青と黄の区別がつきにくい見え方。配色と見本を、その見え方の模擬に切り替える。
              </p>
            </div>

            <div style={{ filter: visionFilter(vision) }}>
              <section id="palette" className="i-section">
                <h2>配色</h2>
                <p className="i-section-intro">
                  役割ごとの色。値を押すと写せる。数字は、その色を載せたときの WCAG 2.2 のコントラスト比。
                </p>
                <PaletteSection result={result} />
              </section>

              <section id="preview" className="i-section">
                <h2>見本</h2>
                <p className="i-section-intro">配色を、実際の画面の部品に当てたところ。</p>
                <PreviewSection palette={result.palette} />
              </section>
            </div>

            <section id="evidence" className="i-section">
              <h2>エビデンス</h2>
              <p className="i-section-intro">
                前景の色ごとに、それが載る面のうち比がいちばん小さい面で測った結果。出来上がった色から測り直している。
              </p>
              <EvidenceSection result={result} scheme={scheme} />
              <StandardsSection />
            </section>

            <section id="yaml" className="i-section">
              <h2>YAML</h2>
              <p className="i-section-intro">設定・基準・両方の表示の配色・エビデンスを、1 つのファイルにまとめたもの。</p>
              <ExportSection yaml={yaml} />
            </section>
          </div>
        </div>

        <footer className="i-footer">
          <p>
            画面は <a href={GASSAN}>gassan</a> で組んでいる。ソースは <a href={REPOSITORY}>GitHub</a> にある。
          </p>
          <p>
            同じ計算を、コマンドと MCP サーバーからも使える。使い方は <a href={`${REPOSITORY}#readme`}>README</a> に、AI
            向けの説明は <a href={`${SITE_URL}llms.txt`}>llms.txt</a> にある。
          </p>
        </footer>
      </main>
    </>
  );
}
