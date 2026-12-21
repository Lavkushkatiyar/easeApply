import { getChoiceGroup } from "./fact-question";
import type { DetectedField } from "./field-detector";

// Keep individual controls for filling and capture, but review a group only once.
export function questionGroups(fields: DetectedField[]): DetectedField[][] {
  const questions: DetectedField[][] = [];
  const groups = new Map<Element, Map<string, DetectedField[]>>();
  for (const field of fields) {
    const { element, type, name } = field;
    const group = element instanceof HTMLInputElement && ["checkbox", "radio"].includes(type)
      ? getChoiceGroup(element) : null;
    if (!group || (!name && !group.querySelector(":scope > legend"))) {
      questions.push([field]);
      continue;
    }
    const choices = groups.get(group) ?? new Map<string, DetectedField[]>();
    groups.set(group, choices);
    const key = type + ":" + name;
    const existing = choices.get(key);
    if (existing) existing.push(field);
    else {
      const question = [field];
      choices.set(key, question);
      questions.push(question);
    }
  }
  return questions;
}
