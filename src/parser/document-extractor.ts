import { getDocument, GlobalWorkerOptions } from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

GlobalWorkerOptions.workerSrc = workerUrl;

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

            const text = content.items
                .map(item =>
                    "str" in item
                        ? item.str + (item.hasEOL ? "\n" : "")
                        : "",
                )
                .join("");

            pages.push(text);
        }

        return pages.join("\n").trim();
    } finally {
        await loadingTask.destroy();
    }
}