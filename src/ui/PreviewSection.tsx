import { Button, Field, Input, Progress, Switch } from '@genelab/gassan';
import { useState, type CSSProperties, type ReactNode } from 'react';

import { FAMILIES, familyRoles, type Family, type Palette } from '../engine/palette';
import { FAMILY_LABELS } from './labels';
import { SchemePanes } from './SchemePanes';

/** 系統ごとの、淡い面の見本に載せる文。 */
const NOTES: Record<Family, string> = {
  main: '選択中の項目や、補足の囲みに使う。',
  accent: '目を引きたい 1 か所にだけ使う。',
  success: '変更を保存した。',
  warning: '無料枠の残りが 10% を切った。',
  danger: '支払いに失敗した。カードを確かめてほしい。',
  info: '今夜 2:00 から 30 分、メンテナンスを行う。',
};

/** 系統の 4 色を、見本の部品が読むカスタムプロパティに渡す。 */
function familyStyle(family: Family): CSSProperties {
  const [color, on, soft, onSoft] = familyRoles(family);
  return {
    '--i-f': `var(--i-${color})`,
    '--i-f-on': `var(--i-${on})`,
    '--i-f-soft': `var(--i-${soft})`,
    '--i-f-on-soft': `var(--i-${onSoft})`,
  } as CSSProperties;
}

/** 配色を、実際の画面の部品に当てた見本。どの組も、エビデンスの表にある組だけを使う。 */
function Mock(): ReactNode {
  const [notify, setNotify] = useState(true);
  return (
    <div className="i-mock">
      <article className="i-mock-card">
        <p className="i-mock-meta">
          <span className="i-mock-tag" style={familyStyle('accent')}>
            新着
          </span>
          3 日前に更新
        </p>
        <h4 className="i-mock-title">春の読書会のお知らせ</h4>
        <p className="i-mock-text">
          今月は「色と視覚」を読む。初めての人も歓迎する。<a href="#preview">会場と持ち物を見る</a>
        </p>
        <div className="i-mock-actions">
          <Button variant="primary">参加する</Button>
          <Button variant="secondary">あとで決める</Button>
          <Button variant="danger">辞退する</Button>
        </div>
        <Field label="メールアドレス" help="開催の前日に、案内を送る。">
          {(control) => <Input {...control} type="email" placeholder="name@example.com" autoComplete="off" />}
        </Field>
        <Switch checked={notify} onCheckedChange={setNotify}>
          変更があれば知らせる
        </Switch>
        <Progress label="定員までの申し込み" value={64} />
      </article>

      <ul className="i-mock-notes">
        {FAMILIES.map((family) => (
          <li key={family} className="i-mock-note" style={familyStyle(family)}>
            <span className="i-mock-note-mark" aria-hidden="true" />
            <span>
              <strong>{FAMILY_LABELS[family]}</strong>
              {NOTES[family]}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function PreviewSection({ palette }: { palette: Palette }): ReactNode {
  return (
    <SchemePanes palette={palette} subject="見本">
      {() => <Mock />}
    </SchemePanes>
  );
}
