import { getDocument, GlobalWorkerOptions } from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
interface TextFragment {
    text: string;
    x: number;
    y: number;
    width: number;
}

interface TextRow {
    y: number;
    fragments: TextFragment[];
}

const ROW_TOLERANCE = 2;

GlobalWorkerOptions.workerSrc = workerUrl;

function reconstructPage(fragments: TextFragment[]): string {
    const ordered = [...fragments].sort((a, b) => a.y - b.y);
    const rows: TextRow[] = [];

    for (const fragment of ordered) {
        const lastRow = rows[rows.length - 1];

        if (lastRow && Math.abs(lastRow.y - fragment.y) <= ROW_TOLERANCE) {
            lastRow.fragments.push(fragment);
        } else {
            rows.push({
                y: fragment.y,
                fragments: [fragment],
            });
        }
    }

    return rows
        .map(row =>
            row.fragments
                .sort((a, b) => a.x - b.x)
                .map(fragment => fragment.text)
                .join(" ")
                .replace(/\s+/g, " ")
                .trim(),
        )
        .join("\n");
}


export const extractPdfText = async (file: Blob): Promise<string> => {
    const buffer = await file.arrayBuffer();

    const loadingTask = getDocument({
        data: new Uint8Array(buffer),
    });

    try {
        const document = await loadingTask.promise;
        const pages: string[] = [];

        for (
            let pageNumber = 1;
            pageNumber <= document.numPages;
            pageNumber++
        ) {
            const page = await document.getPage(pageNumber);
            const content = await page.getTextContent();
            const viewport = page.getViewport({ scale: 1 });

            const fragments = content.items.flatMap(item => {
                if (!("str" in item) || !item.str.trim()) {
                    return [];
                }

                const [x, y] = viewport.convertToViewportPoint(
                    item.transform[4],
                    item.transform[5],
                );

                return [{
                    text: item.str,
                    x,
                    y,
                    width: item.width,
                }];
            });

            pages.push(reconstructPage(fragments));
        }

        return pages.join("\n").trim();
    } finally {
        await loadingTask.destroy();
    }
}