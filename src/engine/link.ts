/**
 * 共有リンク。設定を URL のクエリに載せて、その配色を画面で開けるようにする。
 * CLI と MCP は書き出しにこの URL を入れるので、AI が導いた配色を、人がすぐ目で確かめられる。
 */
import type { Settings } from './palette';
import type { SettingsInput } from './settings';

export const SITE_URL = 'https://hiroki-abe-58.github.io/iroro/';

/** クエリでの呼び名。 */
const QUERY: { readonly [K in keyof Settings]: string } = { seed: 'seed', accentShift: 'accent', level: 'level', tint: 'tint' };

/** その設定の配色を開く URL。 */
export function toShareUrl(settings: Settings): string {
  const query = new URLSearchParams({
    // '#' から先は URL のフラグメントとして読まれるので、色は '#' を外して載せる
    [QUERY.seed]: settings.seed.slice(1),
    [QUERY.accentShift]: String(settings.accentShift),
    [QUERY.level]: settings.level,
    [QUERY.tint]: settings.tint,
  });
  return `${SITE_URL}?${query.toString()}`;
}

/** クエリ（'?seed=3346d3&level=AAA' など）に載っている設定を取り出す。1 つも無ければ null（共有リンクではない）。 */
export function fromQuery(search: string): SettingsInput | null {
  const query = new URLSearchParams(search);
  const found = Object.entries(QUERY).flatMap(([key, name]) => {
    const value = query.get(name);
    return value === null ? [] : [[key, value] as const];
  });
  return found.length > 0 ? Object.fromEntries(found) : null;
}
