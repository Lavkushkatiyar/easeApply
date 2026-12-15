import { skillKey, skillSearchTerms } from "../profile/skills";
import {
  findOption, getListbox, isCombobox, isSelected, openCombobox, setSearchValue, waitForValue,
} from "./combobox";

type SkillControl = HTMLInputElement | HTMLButtonElement | HTMLSelectElement;

function findAddButton(element: SkillControl): HTMLButtonElement | undefined {
  const scopes = [element.parentElement, element.parentElement?.parentElement];
  for (const scope of scopes) {
    if (!scope || scope.matches("form, body, html")) break;
    const buttons = Array.from(scope.querySelectorAll<HTMLButtonElement>('button[type="button"]'))
      .filter(button =>
        button !== element &&
        /^(add|add skill|add a skill)$/i.test((button.getAttribute("aria-label") || button.textContent || "").trim()) &&
        !button.closest('[hidden], [inert], [aria-hidden="true"]') &&
        button.getClientRects().length > 0 &&
        // Associate generic Add buttons only with a single nearby field.
        ((Boolean(element.id) && button.getAttribute("aria-controls") === element.id) ||
          scope.querySelectorAll('input:not([type="hidden"]), select, button[role="combobox"]').length === 1),
      );
    if (buttons.length === 1) return buttons[0];
    if (buttons.length > 1) return undefined;
  }
}

function committedSkill(button: HTMLButtonElement, skill: string): boolean {
  const target = button.ownerDocument.getElementById(button.getAttribute("aria-controls") ?? "");
  return Array.from(target?.querySelectorAll('li, [role="listitem"]') ?? []).some(item =>
    skillKey(item.getAttribute("aria-label") || item.textContent || "") === skillKey(skill),
  );
}

function selectOptions(element: HTMLSelectElement, skills: Set<string>): HTMLOptionElement[] {
  return Array.from(element.options).filter(option =>
    option.value && !option.matches(":disabled") && !option.hidden && skills.has(skillKey(option.label)),
  );
}

function notifySelect(element: HTMLSelectElement): void {
  element.dispatchEvent(new Event("input", { bubbles: true }));
  element.dispatchEvent(new Event("change", { bubbles: true }));
}

async function findSkillOption(
  element: HTMLInputElement | HTMLButtonElement,
  skill: string,
): Promise<HTMLElement | undefined> {
  const key = skillKey(skill);
  const read = () => findOption(element, label => skillKey(label) === key);
  openCombobox(element);
  const visible = read();
  if (visible) return visible;
  if (!(element instanceof HTMLInputElement) || element.readOnly) return undefined;

  for (const query of skillSearchTerms(skill)) {
    setSearchValue(element, query);
    const option = await waitForValue(element, read, 400);
    if (option) return option;
  }
}

async function addRepeatedSkill(element: SkillControl, button: HTMLButtonElement, skill: string): Promise<boolean> {
  if (committedSkill(button, skill)) return false;

  if (element instanceof HTMLSelectElement) {
    const [option] = selectOptions(element, new Set([skillKey(skill)]));
    if (!option) return false;
    element.selectedIndex = option.index;
    notifySelect(element);
  } else if (isCombobox(element)) {
    const option = await findSkillOption(element, skill);
    if (!option) return false;
    option.click();
    // The widget must have accepted the option before clicking a separate Add button.
    const accepted = await waitForValue(element, () =>
      skillKey(element.value) === skillKey(skill) || isSelected(option) ? true : undefined, 400,
    );
    if (!accepted) return false;
  } else {
    return false;
  }

  if (!button.isConnected || button.matches(':disabled, [aria-disabled="true"]')) return false;
  const beforeAdd = element.value;
  button.click();
  return Boolean(await waitForValue(element, () =>
    committedSkill(button, skill) || (beforeAdd && !element.value) ? true : undefined, 400,
  ));
}

export async function fillSkillControl(element: SkillControl, skills: string[]): Promise<boolean> {
  const keys = new Set(skills.map(skillKey));
  if (element instanceof HTMLSelectElement && element.multiple) {
    const options = selectOptions(element, keys).filter(option => !option.selected);
    for (const option of options) option.selected = true;
    if (options.length) notifySelect(element);
    return options.some(option => option.selected);
  }

  const input = element instanceof HTMLInputElement ? element : undefined;
  const restoreSearch = () => {
    if (input && !input.readOnly && input.value) setSearchValue(input, "");
  };

  const addButton = findAddButton(element);
  if (addButton) {
    if (element.value.trim()) return false;
    let added = false;
    for (const skill of skills) {
      if (await addRepeatedSkill(element, addButton, skill)) added = true;
      if (input) restoreSearch();
    }
    return added;
  }

  if (element instanceof HTMLSelectElement) {
    if (element.value.trim()) return false;
    const options = selectOptions(element, keys);
    if (options.length !== 1) return false;
    element.selectedIndex = options[0].index;
    notifySelect(element);
    return options[0].selected;
  }

  if (input?.value.trim()) return false;
  openCombobox(element);
  const listbox = await waitForValue(element, () => getListbox(element), 600);
  if (!listbox) return false;

  if (listbox.getAttribute("aria-multiselectable") !== "true") {
    if (listbox.querySelector('[aria-selected="true"], [aria-checked="true"]')) return false;
    // A single-select may only be filled when a single saved skill can be chosen.
    const first = findOption(element, label => keys.has(skillKey(label)));
    const firstLabel = first?.getAttribute("aria-label") || first?.textContent || "";
    const ambiguous = first && findOption(element, label =>
      keys.has(skillKey(label)) && skillKey(label) !== skillKey(firstLabel),
    );
    const option = ambiguous ? undefined : first ?? (skills.length === 1 ? await findSkillOption(element, skills[0]) : undefined);
    if (!option) {
      restoreSearch();
      return false;
    }
    option.click();
    return true;
  }

  let added = false;
  for (const skill of skills) {
    const option = await findSkillOption(element, skill);
    if (option && !isSelected(option)) {
      option.click();
      if (!isSelected(option)) openCombobox(element);
      const selected = await waitForValue(element, () => {
        const replacement = findOption(element, label => skillKey(label) === skillKey(skill));
        return isSelected(option) || (replacement && isSelected(replacement)) ? true : undefined;
      }, 400);
      if (selected) added = true;
    }
  }
  restoreSearch();
  return added;
}
