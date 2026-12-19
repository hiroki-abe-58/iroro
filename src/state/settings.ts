/**
 * 画面が起動するときの設定と、その保存・復元。
 * 保存先はこのブラウザの localStorage。使えない環境（プライベートブラウズなど）でも、既定の設定で動く。
 */
import { fromQuery } from '../engine/link';
import type { Settings } from '../engine/palette';
import { DEFAULT_SETTINGS, parseSettings } from '../engine/settings';

const STORAGE_KEY = 'iroro-settings';

function loadSettings(): Settings {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? parseSettings(JSON.parse(raw)) : DEFAULT_SETTINGS;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

/**
 * 共有リンク（?seed=3346d3&accent=180&level=AA&tint=soft）で開かれていれば、その設定を取り出す。
 *
 * 取り出したら、アドレスバーからクエリを外す。残しておくと、画面で色を変えたあとも URL は元の配色を指したままになり、
 * 読み直すと変更が消える。リンクは「その配色を取り込む」ものとして 1 度だけ使い、あとは保存した設定で動かす。
 */
function takeLinkedSettings(): Settings | null {
  const linked = fromQuery(window.location.search);
  if (!linked) return null;
  window.history.replaceState(null, '', window.location.pathname + window.location.hash);
  return parseSettings(linked);
}

/**
 * 起動時の設定。共有リンクで開かれていれば、その設定で始める。
 * handedOver は、Claude のアーティファクトの版が上がる前の画面から受け渡された値（window.claude.hot）。
 * それが設定の形をしていれば使い、どちらも無ければ保存してある設定で始める。
 */
export function initialSettings(handedOver: unknown): Settings {
  const linked = takeLinkedSettings();
  if (linked) return linked;
  const isSettings = typeof handedOver === 'object' && handedOver !== null && 'seed' in handedOver;
  return isSettings ? parseSettings(handedOver) : loadSettings();
}

export function saveSettings(settings: Settings): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    /* 保存できなくても、この画面の中では切り替わる */
  }
}
