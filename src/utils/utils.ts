
export const normalizeText = (text: string): string =>
    text.normalize("NFKC")
        .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
        .toLowerCase()
        .replace(/\b(linked in|git hub)\b/g, brand => brand.replace(" ", ""))
        .replace(/[^\p{L}\p{N}]+/gu, " ")
        .trim();

export const cleanQuery = (text: string): string =>
    normalizeText(text).replace(
        /^(?:(?:what is|what s) your|(?:please )?(?:enter|provide|type)(?: your)?|your) /,
        "",
    );