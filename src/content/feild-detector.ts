export interface DetectedField {
    element: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement ;
    tagName: string;
    type: string;
    id: string;
    name: string;
    placeholder: string;
    label: string;
    options: {
    text: string;
    value: string;
}[];
    required: boolean;
}

const generateFieldId = (element:HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement):DetectedField  => {
    const labels = Array.from(element.labels ?? [])
                .map((label) => label.textContent?.trim() ?? "")
                .filter((text) => text.length > 0)
                .join(" ");

            const field: DetectedField = {
                element,
                tagName: element.tagName.toLowerCase(),
                type: element instanceof HTMLInputElement
                    ? element.type
                    : element instanceof HTMLSelectElement
                        ? element.type
                        : "textarea",
                id: element.id,
                name: element.name,
                placeholder: element.getAttribute("placeholder") ?? "",
                label: labels,
                required: element.required,
                options: element instanceof HTMLSelectElement
                    ? Array.from(element.options).map((option) => ({
                        text: option.text,
                        value: option.value
                    }))
                    : [],
            };
            return field

}

export const detectFormFields = (): DetectedField[] => {
    const elements = document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(
        "input, textarea, select"
    );

    const fields: DetectedField[] = [];
    elements.forEach((element) => {
        if (
            element instanceof HTMLInputElement ||
            element instanceof HTMLTextAreaElement ||
            element instanceof HTMLSelectElement ||     ) {
            console.log(element);
            fields.push(generateFieldId(element));
        }
    });
    return fields;
}