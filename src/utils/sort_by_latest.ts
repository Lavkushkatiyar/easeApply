interface DatedEntry {
    startDate: string;
    endDate: string;
}

export const sortByLatest = <T extends DatedEntry>(
    entries: T[],
): T[] =>
    [...entries].sort((a, b) =>
        b.startDate.localeCompare(a.startDate),
    );
