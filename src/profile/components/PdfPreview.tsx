import { useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import { extractDocumentText, openPdf } from "../../parser/document-extractor";
import { parseResumeText, type ResumeResult } from "../../parser/resume-parser";

interface PdfPreviewProps {
  file: Blob;
  autoFill: boolean;
  onImport: (result: ResumeResult) => void;
}

export function PdfPreview({ file, autoFill, onImport }: PdfPreviewProps) {
  const [pdf, setPdf] = useState<PDFDocumentProxy>();
  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [showText, setShowText] = useState(false);
  const [text, setText] = useState("");
  const [status, setStatus] = useState("Reading PDF…");
  const [renderError, setRenderError] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let active = true;
    let task: ReturnType<typeof openPdf> | undefined;
    async function read() {
      const bytes = await file.arrayBuffer();
      if (!active) return;
      task = openPdf(bytes);
      const document = await task.promise;
      if (!active) return;
      setPdf(document);
      const extracted = await extractDocumentText(document);
      if (!active) return;
      if (!extracted) {
        setStatus("No readable text found. Use a PDF with selectable text or enter your details manually.");
        return;
      }
      setText(extracted);
      if (autoFill) {
        onImport(parseResumeText(extracted));
        setStatus("Review detected details before saving. Partial dates use the first day of the month or year.");
      } else {
        setStatus("Your saved details are unchanged.");
      }
    }
    void read().catch(() => {
      if (active) setStatus("Could not read this PDF. Try an unlocked PDF with selectable text.");
    });
    return () => {
      active = false;
      void task?.destroy();
    };
  }, [file, autoFill, onImport]);

  useEffect(() => {
    const target = canvas.current;
    if (!pdf || !target || showText) return;
    let active = true;
    let render: RenderTask | undefined;
    setRenderError(false);
    void pdf.getPage(page).then(async source => {
      if (!active) return;
      const base = source.getViewport({ scale: 1 });
      const scale = Math.min(1800 / base.width, 3200 / base.height);
      const viewport = source.getViewport({ scale });
      target.width = viewport.width;
      target.height = viewport.height;
      render = source.render({ canvas: target, viewport });
      await render.promise;
    }).catch(() => {
      if (active) setRenderError(true);
    });
    return () => {
      active = false;
      render?.cancel();
    };
  }, [pdf, page, showText]);

  return (
    <>
      {pdf && (
        <>
          <div className="cv-toolbar">
            <button type="button" aria-pressed={!showText} onClick={() => setShowText(false)}>Preview</button>
            <button type="button" aria-pressed={showText} disabled={!text} onClick={() => setShowText(true)}>Extracted text</button>
            {!showText && (
              <div className="cv-controls">
                <button type="button" aria-label="Previous page" disabled={page === 1} onClick={() => setPage(page - 1)}>‹</button>
                <span>{page} / {pdf.numPages}</span>
                <button type="button" aria-label="Next page" disabled={page === pdf.numPages} onClick={() => setPage(page + 1)}>›</button>
                <button type="button" aria-label="Zoom out" disabled={zoom === 1} onClick={() => setZoom(zoom - 0.5)}>−</button>
                <button type="button" aria-label="Zoom in" disabled={zoom === 3} onClick={() => setZoom(zoom + 0.5)}>+</button>
              </div>
            )}
          </div>
          <div className="cv-viewer" key={showText ? "text" : page} tabIndex={0}>
            {showText ? <pre>{text}</pre> : (
              <>
                {renderError && <p role="alert">Unable to display this page.</p>}
                <canvas ref={canvas} hidden={renderError} aria-label={`CV page ${page}`} style={{ width: `${zoom * 100}%` }} />
              </>
            )}
          </div>
        </>
      )}
      <p className="profile-muted" role="status">{status}</p>
      {text && !autoFill && (
        <button type="button" className="profile-action profile-action-secondary" onClick={() => {
          onImport(parseResumeText(text));
          setStatus("Review detected details before saving. Partial dates use the first day of the month or year.");
        }}>Fill profile from CV</button>
      )}
    </>
  );
}
