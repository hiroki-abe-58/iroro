import { SearchInput } from '@genelab/gassan';
import { useId, useMemo, useState, type ReactNode } from 'react';

import { MOODS, lookOf, moodWith, sameLook, searchMoods, tonedLook, type Look, type Mood, type MoodId } from '../engine/mood';
import { deriveScheme, type Level, type Scheme, type Settings } from '../engine/palette';
import { Group } from './Group';
import { SwatchRadio } from './SwatchRadio';

interface Candidate {
  name: string;
  look: Look;
}

/** その雰囲気の案。先頭は、いまの色をその雰囲気に寄せた案（出来合いの案と同じになるときは出さない）。 */
function candidatesOf(mood: Mood, seed: string): Candidate[] {
  const own = tonedLook(seed, mood);
  const ready = mood.looks.map((item) => ({ name: item.name, look: lookOf(item) }));
  return ready.some((item) => sameLook(item.look, own)) ? ready : [{ name: 'いまの色で', look: own }, ...ready];
}

interface LookOptionProps {
  candidate: Candidate;
  /** ラジオのグループの名前 */
  group: string;
  level: Level;
  scheme: Scheme;
  checked: boolean;
  onPick: (look: Look) => void;
}

/** 案を 1 つ。その配色で描いた小さな画面（地・カード・文字・メインとアクセント・淡い面）を見本にする。 */
function LookOption({ candidate, group, level, scheme, checked, onPick }: LookOptionProps): ReactNode {
  const { seed, accentShift, tint } = candidate.look;
  // いまの色を動かしている間、出来合いの案の見本まで導き直さないように、案ごとに覚えておく
  const colors = useMemo(() => deriveScheme({ seed, accentShift, tint, level }, scheme), [seed, accentShift, tint, level, scheme]);
  return (
    <label className="i-look">
      <input type="radio" name={group} checked={checked} onChange={() => onPick(candidate.look)} />
      <span className="i-look-thumb" style={{ background: colors.background }} aria-hidden="true">
        <span className="i-look-card" style={{ background: colors.surface, borderColor: colors.border, color: colors.text }}>
          あア
          <span className="i-look-pill" style={{ background: colors.main }} />
          <span className="i-look-pill" style={{ background: colors.accent }} />
        </span>
        <span className="i-look-soft">
          <span style={{ background: colors['main-soft'] }} />
          <span style={{ background: colors['accent-soft'] }} />
        </span>
      </span>
      <span className="i-look-name">{candidate.name}</span>
    </label>
  );
}

interface MoodPickerProps {
  settings: Settings;
  /** いま見ている表示。案の見本は、この表示の配色で描く */
  scheme: Scheme;
  onApply: (look: Look) => void;
}

/**
 * 雰囲気の言葉から配色を選ぶ。色が決まっていない人の入口。
 * 言葉を選ぶと、その雰囲気の案が並ぶ。案を選ぶと、色・アクセント・背景の色づけがまとめて入り、あとは設定で動かせる。
 */
export function MoodPicker({ settings, scheme, onApply }: MoodPickerProps): ReactNode {
  const headingId = useId();
  const group = useId();
  const [query, setQuery] = useState('');
  // いまの配色がどれかの雰囲気の案なら、その雰囲気を開いて始める（共有リンクで開いたときに、どの案かが分かる）
  const [openId, setOpenId] = useState<MoodId | null>(() => moodWith(settings)?.id ?? null);

  const found = useMemo(() => searchMoods(query), [query]);
  const missed = found.length === 0;
  const open = MOODS.find((mood) => mood.id === openId);
  const candidates = useMemo(() => (open ? candidatesOf(open, settings.seed) : []), [open, settings.seed]);
  const checked = candidates.find((candidate) => sameLook(candidate.look, settings));

  const search = (next: string): void => {
    setQuery(next);
    // 打った言葉にいちばん近い雰囲気を開く。打つだけで案まで見える
    const [nearest] = next.trim() === '' ? [] : searchMoods(next);
    if (nearest) setOpenId(nearest.id);
  };

  return (
    <section className="i-moods" aria-labelledby={headingId}>
      <div className="i-moods-head">
        <div>
          <h2 id={headingId}>雰囲気から選ぶ</h2>
          <p className="i-hint">色が決まっていなくても、言葉から始められる。言葉を選ぶと、その雰囲気の配色の案が並ぶ。</p>
        </div>
        <SearchInput
          className="i-moods-search"
          aria-label="雰囲気を言葉で探す"
          placeholder="かわいい、高級感、和風 など"
          value={query}
          onChange={(event) => search(event.target.value)}
        />
      </div>

      <p className="i-hint" role="status">
        {missed ? `「${query.trim()}」に近い言葉は見つからなかった。下の言葉から選べる。` : null}
      </p>

      <SwatchRadio
        legend="雰囲気の言葉"
        layout="chips"
        options={(missed ? MOODS : found).map((mood) => ({ value: mood.id, color: mood.looks[0].seed, label: mood.name }))}
        value={openId}
        onValueChange={(id) => setOpenId(MOODS.find((mood) => mood.id === id)?.id ?? null)}
      />

      {open ? (
        <Group legend={`${open.name}の案`} hint={`${open.note}。案を選ぶと、色・アクセント・背景の色づけがまとめて入る。`}>
          <div className="i-looks">
            {candidates.map((candidate) => (
              <LookOption
                key={candidate.name}
                candidate={candidate}
                group={group}
                level={settings.level}
                scheme={scheme}
                checked={candidate === checked}
                onPick={onApply}
              />
            ))}
          </div>
        </Group>
      ) : null}
    </section>
  );
}
