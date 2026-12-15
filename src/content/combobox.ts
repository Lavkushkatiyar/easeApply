export const isCombobox = (element: HTMLElement): boolean => {
    return element.closest('[role="combobox"]') !== null;
}

const getListbox = (element: HTMLInputElement): HTMLElement | null => {
    const combobox = element.closest('[role="combobox"]');
    const listboxId = combobox?.getAttribute("aria-controls");

    return listboxId
        ? document.getElementById(listboxId)
        : null;
};

const normalize = (value: string): string =>
    value.trim().toLowerCase();

const findMatchingOption = (
    listbox: HTMLElement,
    value: string,
): HTMLElement | undefined =>
    Array.from(listbox.querySelectorAll<HTMLElement>('[role="option"]'))
        .find(
            (option) =>
                option.getAttribute("aria-disabled") !== "true" &&
                normalize(option.textContent ?? "") === normalize(value),
        );

const searchCombobox = (
    element: HTMLInputElement,
    value: string,
): void => {

    element.focus();
    element.click();
    element.value = value;

    element.dispatchEvent(new Event("input", { bubbles: true }));
};

const waitForOption = (
    element: HTMLInputElement,
    value: string,
    timeout = 3000,
): Promise<HTMLElement | undefined> => {
    return new Promise((resolve) => {
        const checkOption = () => {
            const listbox = getListbox(element);

            return listbox
                ? findMatchingOption(listbox, value)
                : undefined;
        };

        const existingOption = checkOption();

        if (existingOption) {
            return resolve(existingOption);
        }

        const observer = new MutationObserver(() => {
            const option = checkOption();

            if (option) {
                finish(option);
            }
        });

        const timer = setTimeout(() => finish(undefined), timeout);

        const finish = (option?: HTMLElement) => {
            observer.disconnect();
            clearTimeout(timer);
            resolve(option);
        };

        observer.observe(element.ownerDocument.body, {
            childList: true,
            subtree: true,
            attributes: true,
            characterData: true,
        });
    });
};

export const fillCombobox = async (
    element: HTMLInputElement,
    value: string,
): Promise<boolean> => {
    const originalValue = element.value;

    searchCombobox(element, value);

    const option = await waitForOption(element, value);

    if (!option) {
        element.value = originalValue;
        element.dispatchEvent(new Event("input", { bubbles: true }));

        return false;
    }

    option.click();

    return true;
};