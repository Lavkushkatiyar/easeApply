type ComboboxControl = HTMLInputElement | HTMLButtonElement;




export const isCombobox = (element: HTMLElement): element is ComboboxControl =>
    (element instanceof HTMLInputElement || element instanceof HTMLButtonElement) &&
    (element.closest('[role="combobox"]') !== null ||
        element instanceof HTMLButtonElement && element.getAttribute("aria-haspopup") === "listbox");

export function getListbox(element: ComboboxControl): HTMLElement | undefined {
    const combobox = element.closest('[role="combobox"]');
    const ids = [
        element.getAttribute("aria-controls"),
        element.getAttribute("aria-owns"),
        combobox?.getAttribute("aria-controls"),
        combobox?.getAttribute("aria-owns"),
    ].flatMap(value => value?.trim().split(/\s+/) ?? []);

    const linked = ids.map(id => element.ownerDocument.getElementById(id))
        .find(listbox => listbox?.getAttribute("role") === "listbox") ?? undefined;
    if (linked || !(element instanceof HTMLButtonElement)) return linked;

    // Some portals render a single listbox next to the question without an ID.
    const group = element.closest("fieldset");
    if (group?.querySelectorAll('button[aria-haspopup="listbox"]').length === 1) {
        const local = group.querySelectorAll<HTMLElement>('[role="listbox"]');
        if (local.length === 1) return local[0];
    }
    if (ids.length || element.getAttribute("aria-expanded") !== "true") return;
    const open = Array.from(element.ownerDocument.querySelectorAll<HTMLElement>('[role="listbox"]'))
        .filter(box => box.getClientRects().length && !box.closest('[aria-hidden="true"], [inert]'));
    if (open.length === 1 && element.ownerDocument.querySelectorAll('button[aria-haspopup="listbox"][aria-expanded="true"]').length === 1) {
        return open[0];
    }
}

const normalize = (value: string): string => value.trim().toLowerCase();

function visibleOptions(listbox: HTMLElement): HTMLElement[] {
    return Array.from(listbox.querySelectorAll<HTMLElement>('[role="option"]')).filter(option =>
        option.closest('[role="listbox"]') === listbox &&
        !option.closest('[aria-hidden="true"], [hidden], [inert]') &&
        !option.matches(':disabled, [aria-disabled="true"]') &&
        option.getClientRects().length > 0,
    );
}

export function setSearchValue(element: HTMLInputElement, value: string): void {
    // Use the native setter so controlled inputs can observe the change.
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(element, value);
    element.dispatchEvent(new Event("input", { bubbles: true }));
}

export function openCombobox(element: ComboboxControl): void {
    if (getListbox(element)?.getClientRects().length) return;
    element.focus();
    if (!getListbox(element)?.getClientRects().length) element.click();
}

export function waitForValue<T>(
    element: HTMLElement,
    read: () => T | undefined,
    timeout: number,
): Promise<T | undefined> {
    const current = read();
    if (current !== undefined) return Promise.resolve(current);

    return new Promise(resolve => {
        const finish = (value?: T) => {
            observer.disconnect();
            clearTimeout(timer);
            resolve(value);
        };
        const observer = new MutationObserver(() => {
            const value = read();
            if (value !== undefined) finish(value);
        });
        const timer = setTimeout(() => finish(read()), timeout);
        observer.observe(element.ownerDocument.body, {
            childList: true,
            subtree: true,
            attributes: true,
            characterData: true,
        });
    });
}

export function findOption(element: ComboboxControl, matches: (label: string) => boolean): HTMLElement | undefined {
    const listbox = getListbox(element);
    return listbox && visibleOptions(listbox).find(option =>
        matches(option.getAttribute("aria-label") || option.textContent || ""),
    );
}

export function isSelected(option: HTMLElement): boolean {
    return option.getAttribute("aria-selected") === "true" ||
        option.getAttribute("aria-checked") === "true";
}

export async function fillCombobox(element: ComboboxControl, value: string): Promise<boolean> {
    const input = element instanceof HTMLInputElement ? element : undefined;
    const originalValue = input?.value ?? "";
    openCombobox(element);
    if (input && !input.readOnly) setSearchValue(input, value);

    const option = await waitForValue(
        element, () => findOption(element, label => normalize(label) === normalize(value)), 3000,
    );
    if (option) {
        option.click();
        if (element instanceof HTMLButtonElement) {
            return Boolean(await waitForValue(element, () =>
                normalize(element.innerText) === normalize(value) ? true : undefined, 600,
            ));
        }
        return true;
    }

    if (input && input.value !== originalValue) setSearchValue(input, originalValue);
    return false;
}
