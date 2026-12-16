import {  matchAlias,  type FieldKey } from "./field-aliases.ts";
import { normalizeText, cleanQuery } from "../utils/utils.ts";

const MIN_SCORE = 0.4;
const MIN_MARGIN = 0.08;

export type Predictions = Record<string, FieldKey>;
export type Predict = (questions: string[]) => Promise<Predictions>;

// Only free-form questions are eligible for the fallback. Keep short labels exact.
export function eligibleQuestion(text: string): boolean {
  const question = normalizeText(text);
  if (!/^(what|which|where|how|who|when|please|provide|enter|share|tell|list) /.test(question)) return false;
  return !/\b(salary|compensation|ctc|birth|relocate|paternal|emergency|reference|referee|manager|supervisor|previous|preferred|desired|username|password|country code)\b/.test(question);
}

export function selectField(scores: Map<FieldKey, number>): FieldKey | undefined {
  const [best, second] = [...scores].sort((a, b) => b[1] - a[1]);
  if (!best || !second || best[1] < MIN_SCORE) return undefined;
  if (best[1] - second[1] < MIN_MARGIN) return undefined;
  return best[0];
}

export async function recognize(labels: string[], predict: Predict): Promise<Predictions> {
  const exact: Predictions = Object.create(null);
  const questions: string[] = [];
  for (const label of new Set(labels)) {
    const key = matchAlias(label);
    if (key) exact[label] = key;
    else if (eligibleQuestion(label) && cleanQuery(label)) questions.push(label);
  }
  if (!questions.length) return exact;
  return Object.assign(exact, await predict(questions));
}
