/**
 * 外から来た値（CLI の引数・URL のクエリ・MCP の引数・保存してあった値）を読むための小さな部品。
 */

/** 候補のどれかを、大文字と小文字を区別せずに探す（CLI や URL では 'aa' と打たれうる）。 */
export const pickOne =
  <T extends string>(choices: readonly T[]) =>
  (raw: unknown): T | undefined =>
    typeof raw === 'string' ? choices.find((choice) => choice.toLowerCase() === raw.trim().toLowerCase()) : undefined;

/** 「a, b, c のどれか」。 */
export const choicesText = (choices: readonly (string | number)[]): string => `${choices.join(', ')} のどれか`;

/** 読めなかった値と、読める値の説明。 */
export interface Problem {
  expected: string;
  received: unknown;
}

/** 「--level は AA, AAA のどれか。受け取った値は "A"」。name は、その値を受け取った場所での呼び名。 */
export const describeProblem = (name: string, { expected, received }: Problem): string =>
  `${name} は ${expected}。受け取った値は ${JSON.stringify(received)}`;
