/**
 * 雰囲気の言葉（モダン、レトロなど）から配色を選ぶための定義。
 *
 * 雰囲気は、新しい設定ではない。色・アクセント・背景の色づけの組（Look）に付けた名前で、
 * 選ぶとその 3 つが決まり、あとはほかの設定と同じように動かせる。配色を導く計算（palette.ts）は雰囲気を知らない。
 * だから、どの雰囲気のどの案も、手で選んだ色と同じ計算で基準を満たす。
 *
 * 雰囲気ごとに、入り方が 2 つある。
 * - 出来合いの案（looks）: その雰囲気らしい色の組。先頭が代表
 * - 寄せる（tonedLook）:   いま選んでいる色の色相を保ったまま、その雰囲気の調子（明度と彩度）にする
 */
import { hexToOklch, oklchToHex } from './color';
import { DOCUMENT_VERSION } from './document';
import type { Settings, Tint } from './palette';
import { DEFAULT_SETTINGS } from './settings';
import type { YamlValue } from './yaml';

export const MOOD_IDS = [
  'modern',
  'chic',
  'cyber',
  'retro',
  'y2k',
  'pastel',
  'natural',
  'pop',
  'elegant',
  'japanese',
  'minimal',
  'business',
] as const;
export type MoodId = (typeof MOOD_IDS)[number];

/** 設定のうち、見た目の雰囲気を決める 3 つ（適合レベルは読みやすさの基準なので、雰囲気では動かさない）。 */
export type Look = Omit<Settings, 'level'>;

/** 出来合いの案。 */
export interface NamedLook extends Look {
  name: string;
}

/** 調子。色をその雰囲気に寄せるときの明度と彩度（OKLCH）と、そこに合わせるアクセントと色づけ。 */
interface Tone {
  l: number;
  c: number;
  accentShift: number;
  tint: Tint;
}

export interface Mood {
  id: MoodId;
  /** 画面に出す言葉 */
  name: string;
  /** どんな配色かの一言 */
  note: string;
  /** 探すときに当てる、近い言葉 */
  keywords: readonly string[];
  tone: Tone;
  /** 出来合いの案。先頭が代表 */
  looks: readonly [NamedLook, ...NamedLook[]];
}

export const lookOf = ({ seed, accentShift, tint }: Look): Look => ({ seed, accentShift, tint });

export const sameLook = (a: Look, b: Look): boolean => a.seed === b.seed && a.accentShift === b.accentShift && a.tint === b.tint;

const look = (name: string, seed: string, accentShift: number, tint: Tint): NamedLook => ({ name, seed, accentShift, tint });

/* -------------------------------------------------------------------------- */
/* 雰囲気                                                                     */
/* -------------------------------------------------------------------------- */

const DEFINITIONS: { readonly [K in MoodId]: Omit<Mood, 'id'> } = {
  modern: {
    name: 'モダン',
    note: 'すっきりした地に、はっきりした色を 1 つ効かせる',
    keywords: ['かっこいい', '格好いい', '都会的', 'スタイリッシュ', '今っぽい', 'クール', 'シャープ', '洗練', 'スマート', 'すっきり', 'テック', 'アプリ'],
    tone: { l: 0.5, c: 0.21, accentShift: 150, tint: 'neutral' },
    looks: [
      // 何も選んでいないときの配色（既定の設定）は、この案
      { name: 'インディゴ', ...lookOf(DEFAULT_SETTINGS) },
      look('コバルト', '#0b63f6', 120, 'neutral'),
      look('バイオレット', '#7c3aed', 30, 'neutral'),
      look('エメラルド', '#059669', -120, 'neutral'),
      look('コーラル', '#f0503c', 180, 'neutral'),
    ],
  },
  chic: {
    name: 'シック',
    note: '深く落ち着いた色でまとめた、大人っぽい配色',
    keywords: ['大人っぽい', '大人', 'おとな', '落ち着いた', 'おちついた', '上品', '渋い', 'しぶい', '重厚', '高級感', 'おしゃれ', 'お洒落', 'ダーク', 'バー'],
    tone: { l: 0.36, c: 0.07, accentShift: 30, tint: 'soft' },
    looks: [
      look('ボルドー', '#6b2737', 30, 'soft'),
      look('ネイビー', '#26324d', -150, 'soft'),
      look('モスグリーン', '#3f4a2f', -30, 'soft'),
      look('モーヴ', '#6d5468', 30, 'soft'),
      look('チャコール', '#3a3a3f', 180, 'neutral'),
    ],
  },
  cyber: {
    name: 'サイバー',
    note: '暗がりで光るような、強く鮮やかな色',
    keywords: ['近未来', '未来', 'ネオン', 'ゲーム', 'ゲーミング', 'デジタル', 'テクノ', '電脳', 'サイバーパンク', 'ハッカー', 'かっこいい', '格好いい', '光る'],
    // 背景をしっかり色づけると、明るい表示では淡い色の面が広がってパステルに見える。色づけは控えて、色そのものの強さで見せる
    tone: { l: 0.62, c: 0.27, accentShift: -120, tint: 'soft' },
    looks: [
      look('バイオレット', '#8a2be2', -120, 'soft'),
      look('マゼンタ', '#f032c8', -120, 'soft'),
      look('ブルー', '#2d5bff', 30, 'soft'),
      look('グリーン', '#2bd92b', 150, 'soft'),
      look('シアン', '#00c8e6', 120, 'soft'),
    ],
  },
  retro: {
    name: 'レトロ',
    note: '少しくすんだ暖かい色。古いポスターや喫茶店のような',
    keywords: ['なつかしい', '懐かしい', '昭和', 'ヴィンテージ', 'ビンテージ', '喫茶店', '純喫茶', 'アンティーク', 'クラシック', '古い', '70年代', 'あたたかい', '温かい'],
    tone: { l: 0.62, c: 0.12, accentShift: 150, tint: 'strong' },
    looks: [
      look('マスタード', '#d4a017', 120, 'strong'),
      look('テラコッタ', '#c8553d', 150, 'strong'),
      look('オレンジ', '#e0802f', 150, 'strong'),
      look('オリーブ', '#7d8a3c', -30, 'strong'),
      look('ココア', '#8b5a3c', 150, 'strong'),
      look('ローズ', '#c97b84', 180, 'strong'),
    ],
  },
  y2k: {
    name: 'Y2K',
    note: '2000 年ごろの、甘くてにぎやかなピンクや水色',
    keywords: ['平成', '2000年代', 'ギャル', 'キラキラ', 'きらきら', '原宿', 'ゆめかわ', 'かわいい', '可愛い', '派手', 'ガーリー'],
    tone: { l: 0.72, c: 0.2, accentShift: -150, tint: 'strong' },
    looks: [
      look('ホットピンク', '#ff5fb7', -150, 'strong'),
      look('ライラック', '#b388ff', 30, 'strong'),
      look('アクア', '#3fd0ff', 120, 'strong'),
      look('ライム', '#a6e000', -150, 'strong'),
      look('タンジェリン', '#ff8a3d', -120, 'strong'),
    ],
  },
  pastel: {
    name: 'パステル',
    note: '白を混ぜたような、淡くやさしい色',
    keywords: ['かわいい', '可愛い', 'やさしい', '優しい', '淡い', 'ふんわり', '甘い', 'やわらかい', '柔らかい', '赤ちゃん', 'ベビー', '春', 'ゆめかわ'],
    tone: { l: 0.84, c: 0.08, accentShift: 30, tint: 'strong' },
    looks: [
      look('さくら', '#f5b5c8', 180, 'strong'),
      look('ミント', '#a8e6cf', 150, 'strong'),
      look('ラベンダー', '#c9b8f0', 30, 'strong'),
      look('ベビーブルー', '#a9d4f5', 120, 'strong'),
      look('レモン', '#f2e29a', 120, 'strong'),
      look('ピーチ', '#f9c9a8', -30, 'strong'),
    ],
  },
  natural: {
    name: 'ナチュラル',
    note: '草木や土の色。穏やかで、目にやさしい',
    keywords: ['自然', '植物', '森', '木', 'オーガニック', 'アース', '癒し', 'いやし', '穏やか', 'おだやか', 'やさしい', '優しい', 'ほっこり', 'カフェ', '北欧', 'エコ'],
    tone: { l: 0.52, c: 0.09, accentShift: -30, tint: 'soft' },
    looks: [
      look('リーフ', '#5a8f4e', -30, 'soft'),
      look('フォレスト', '#2f5d50', -120, 'soft'),
      look('オリーブ', '#7a7f3a', 30, 'soft'),
      look('サンド', '#b89b72', 30, 'strong'),
      look('アース', '#a8623f', 120, 'soft'),
      look('レイク', '#5d93b8', -120, 'soft'),
    ],
  },
  pop: {
    name: 'ポップ',
    note: '元気で明るい、原色寄りのはっきりした色',
    keywords: ['元気', '明るい', '楽しい', 'たのしい', 'にぎやか', 'カラフル', 'ビビッド', '子ども', '子供', 'こども', 'キッズ', '陽気', '派手', 'かわいい', '可愛い'],
    tone: { l: 0.64, c: 0.21, accentShift: 120, tint: 'soft' },
    looks: [
      look('レッド', '#ff3b30', -120, 'soft'),
      look('スカイ', '#1ea7fd', 120, 'soft'),
      look('グリーン', '#22c55e', -120, 'soft'),
      look('オレンジ', '#ff7a00', 180, 'soft'),
      look('ピンク', '#ff4f9a', -120, 'soft'),
      look('パープル', '#8b5cf6', -120, 'soft'),
    ],
  },
  elegant: {
    name: 'エレガント',
    note: '紫やワインを中心にした、上品で華やかな色',
    keywords: ['上品', '優雅', '高級感', 'ラグジュアリー', '華やか', '女性らしい', 'フェミニン', '気品', 'ドレス', '美容', 'コスメ', 'ジュエリー'],
    tone: { l: 0.42, c: 0.13, accentShift: 150, tint: 'soft' },
    looks: [
      look('パープル', '#6a3fa0', 150, 'soft'),
      look('ワイン', '#8c2f4a', 30, 'soft'),
      look('ローズ', '#b05c7e', -30, 'soft'),
      look('ミッドナイト', '#2a2f6b', 180, 'soft'),
      look('シャンパン', '#b0925a', -150, 'soft'),
    ],
  },
  japanese: {
    name: '和',
    note: '藍・茜・抹茶など、日本の伝統色',
    keywords: ['和風', '日本', '伝統', '伝統色', '着物', '京都', '抹茶', '藍', '侘び寂び', 'わびさび', '和モダン', '渋い', 'しぶい', '落ち着いた', 'おちついた'],
    tone: { l: 0.45, c: 0.11, accentShift: 180, tint: 'soft' },
    looks: [
      look('藍', '#165e83', 180, 'soft'),
      look('茜', '#b7282e', 180, 'soft'),
      look('抹茶', '#69821b', -120, 'soft'),
      look('江戸紫', '#745399', 150, 'soft'),
      look('柿', '#ed6d3d', 180, 'soft'),
      look('小豆', '#96514d', 150, 'soft'),
    ],
  },
  minimal: {
    name: 'ミニマル',
    note: '色数を絞り、白と黒を主役にする',
    keywords: ['シンプル', 'モノトーン', '白黒', 'しろくろ', 'すっきり', '静か', '余白', 'ストイック', '無駄がない', '無彩色', 'グレー'],
    tone: { l: 0.25, c: 0.04, accentShift: 180, tint: 'neutral' },
    looks: [
      look('スミ', '#1f2328', 180, 'neutral'),
      look('グラファイト', '#3d4451', 180, 'neutral'),
      look('グレージュ', '#6b645c', 180, 'neutral'),
      look('インクブルー', '#1d2a44', 180, 'neutral'),
      look('ストーン', '#8a8f98', 180, 'neutral'),
    ],
  },
  business: {
    name: 'ビジネス',
    note: '紺や青を中心にした、信頼感のある色',
    keywords: ['信頼', '誠実', '堅実', '会社', '企業', 'コーポレート', '真面目', 'まじめ', 'きちんと', '金融', '銀行', '医療', '公式', 'フォーマル', '仕事'],
    tone: { l: 0.42, c: 0.14, accentShift: -30, tint: 'neutral' },
    looks: [
      look('ネイビー', '#1e3a8a', -30, 'neutral'),
      look('ロイヤルブルー', '#1d4ed8', 150, 'neutral'),
      look('ティール', '#0f766e', 30, 'neutral'),
      look('スレート', '#475f85', -30, 'soft'),
      look('グリーン', '#166534', 30, 'neutral'),
      look('バーガンディ', '#7f1d3a', 30, 'neutral'),
    ],
  },
};

export const MOODS: readonly Mood[] = MOOD_IDS.map((id) => ({ id, ...DEFINITIONS[id] }));

/** その案を持つ雰囲気（どの雰囲気の案でもなければ undefined）。 */
export const moodWith = (target: Look): Mood | undefined => MOODS.find((mood) => mood.looks.some((item) => sameLook(item, target)));

/* -------------------------------------------------------------------------- */
/* 寄せる                                                                     */
/* -------------------------------------------------------------------------- */

/** 色相が読める彩度の下限。これより灰色に近い色は、色相を持たないものとして扱う。 */
const MIN_CHROMA = 0.02;

/**
 * 色の色相を保ったまま、その雰囲気の調子に寄せた案。灰色は灰色のまま、明度だけを寄せる。
 *
 * 寄せた色をもう一度寄せても、同じ色になる。画面は「いまの色がこの案と同じか」を見て選択を示すので、
 * 寄せるたびに色が動くと、選んだ案が選ばれていないように見える。
 * 色を 16 進数に丸めると色相がわずかにずれるので、1 度寄せただけでは次に寄せたときに色が動く。そこで、色が動かなくなるまで
 * 寄せ直す。2 つの色を行き来するところに落ちることもあり（a → b → a）、そのときは行き来する色のうちの 1 つに決める。
 */
export function tonedLook(seed: string, { tone }: Mood): Look {
  const toned = (hex: string): string => {
    const { c, h } = hexToOklch(hex);
    return oklchToHex({ l: tone.l, c: c < MIN_CHROMA ? 0 : tone.c, h });
  };
  const visited: string[] = [];
  let color = toned(seed);
  while (!visited.includes(color)) {
    visited.push(color);
    color = toned(color);
  }
  // color から先は同じ色の繰り返し（動かなくなったなら、その 1 色だけ）。どこから入っても同じ色になるように、並べて先頭を取る
  const [settled = color] = visited.slice(visited.indexOf(color)).sort();
  return { seed: settled, accentShift: tone.accentShift, tint: tone.tint };
}

/* -------------------------------------------------------------------------- */
/* 探す                                                                       */
/* -------------------------------------------------------------------------- */

/** 言葉を比べやすい形にする（全角と半角、大文字と小文字、カタカナとひらがなの違いと、空白をならす）。 */
const fold = (text: string): string =>
  text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\u30a1-\u30f6]/g, (char) => String.fromCharCode(char.charCodeAt(0) - 0x60))
    .replace(/\s+/g, '');

/** id か名前から、雰囲気を 1 つ決める（'retro' でも 'レトロ' でもよい）。 */
export function findMood(raw: unknown): Mood | undefined {
  if (typeof raw !== 'string') return undefined;
  const word = fold(raw);
  return MOODS.find((mood) => fold(mood.id) === word || fold(mood.name) === word);
}

/** 言葉の近さ。同じなら 3、打った言葉がその言葉を含めば 2（「かわいい感じ」）、打ちかけなら 1（「かわい」）。 */
function closeness(query: string, term: string): number {
  if (query === term) return 3;
  if (query.includes(term)) return 2;
  return term.includes(query) ? 1 : 0;
}

/**
 * 打った言葉に近い雰囲気を、近い順に返す。何も打っていなければ、すべて。
 * 当てるのは、雰囲気の名前と id、近い言葉（keywords）。辞書に無い言葉は当たらない。
 *
 * 同じ近さなら、その言葉を前のほうに挙げている雰囲気を先にする（keywords は、その雰囲気らしい言葉から順に並べてある。
 * 「かわいい」はパステルにも Y2K にも当たるが、パステルが先に来る）。
 */
export function searchMoods(query: string): Mood[] {
  const word = fold(query);
  if (word === '') return [...MOODS];
  return MOODS.flatMap((mood) => {
    const hits = [mood.name, mood.id, ...mood.keywords]
      .map((term, position) => ({ score: closeness(word, fold(term)), position }))
      .filter(({ score }) => score > 0)
      .sort((a, b) => b.score - a.score || a.position - b.position);
    const [best] = hits;
    return best ? [{ mood, ...best }] : [];
  })
    .sort((a, b) => b.score - a.score || a.position - b.position)
    .map(({ mood }) => mood);
}

/* -------------------------------------------------------------------------- */
/* 書き出し                                                                   */
/* -------------------------------------------------------------------------- */

export const MOODS_COMMENTS = [
  'iroro の雰囲気の一覧。色が決まっていないときに、言葉から配色を選ぶための出来合いの案。',
  'generate に雰囲気（moods のキー）を渡すと、その雰囲気の先頭の案で導く。好きな色も一緒に渡すと、その色をその雰囲気に寄せる。',
  'ほかの案で導くときは、雰囲気を渡さずに、その案の seed・accent-hue-shift（アクセントのずれ）・tint を渡す。',
];

export function toMoodsDocument(): YamlValue {
  return {
    iroro: DOCUMENT_VERSION,
    moods: Object.fromEntries(
      MOODS.map(({ id, name, note, keywords, looks }) => [
        id,
        {
          name,
          note,
          keywords,
          looks: looks.map((item) => ({ name: item.name, seed: item.seed, 'accent-hue-shift': item.accentShift, tint: item.tint })),
        },
      ]),
    ),
  };
}
