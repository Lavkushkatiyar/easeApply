export function clean(value: string) {
    return value.replace(/[\u00a0\t]+/g, " ").replace(/[ ]{2,}/g, " ").trim();
}

export function linesOf(text: string) {
    return text
        .replace(/\r/g, "")
        .replace(/--\s*\d+\s+of\s+\d+\s*--/gi, "")
        .replace(/Page\s+\d+\s+of\s+\d+/gi, "")
        .split("\n")
        .map(clean)
        .filter(Boolean);
}

export function extractDates(value: string) {
    return (
        value.match(/(?:(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{4}|\d{4})\s*(?:-|–|to)\s*(?:(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{4}|\d{4}|present|current)/i)?.[0] ??
        value.match(/\b(?:19|20)\d{2}\s*[-–]\s*(?:\b(?:19|20)\d{2}\b|present|current)/i)?.[0] ??
        null
    );
}
