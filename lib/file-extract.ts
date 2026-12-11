const MAX_TEXT_BYTES = 1 * 1024 * 1024; // 1 MB
const MAX_MEDIA_BYTES = 10 * 1024 * 1024; // 10 MB

export async function extractTextFromFile(
  file: File,
  onStatus?: (message: string) => void
): Promise<string> {
  const fileName = file.name.toLowerCase();

  if (file.size === 0) {
    throw new Error("The selected file is empty. Upload a valid PDF, PNG, JPG, or TXT resume.");
  }

  if (file.type === "text/plain" || fileName.endsWith(".txt")) {
    if (file.size > MAX_TEXT_BYTES) {
      throw new Error("Text file is too large (max 1 MB). Trim extra content or paste your resume directly.");
    }
    onStatus?.("Reading text file...");
    return (await file.text()).trim();
  }

  if (file.type === "application/pdf" || fileName.endsWith(".pdf")) {
    if (file.size > MAX_MEDIA_BYTES) {
      throw new Error("PDF is too large (max 10 MB). Compress the PDF or paste your resume text.");
    }
    return extractFromPdf(file, onStatus);
  }

  if (file.type.startsWith("image/") || /\.(png|jpe?g|webp)$/i.test(fileName)) {
    if (file.size > MAX_MEDIA_BYTES) {
      throw new Error("Image is too large (max 10 MB). Upload a smaller screenshot or paste your resume text.");
    }
    return extractFromImage(file, onStatus);
  }

  throw new Error("Unsupported file type. Upload a PDF, PNG, JPG, WEBP, or TXT resume.");
}

async function extractFromPdf(
  file: File,
  onStatus?: (message: string) => void
): Promise<string> {
  onStatus?.("Reading PDF pages...");
  let pdfjsLib: typeof import("pdfjs-dist");
  try {
    pdfjsLib = await import("pdfjs-dist");
    pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdn.jsdelivr.net/npm/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;
  } catch {
    throw new Error("Could not load the PDF reader in your browser. Check your connection or paste your resume text.");
  }

  let pdf;
  try {
    const arrayBuffer = await file.arrayBuffer();
    pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  } catch (err) {
    const name = err instanceof Error ? err.name : "";
    if (name === "PasswordException") {
      throw new Error("This PDF is password-protected. Unlock it first or paste your resume text.");
    }
    throw new Error("Could not open this PDF. It may be corrupted—try re-exporting it or pasting your resume text.");
  }

  let fullText = "";
  const pagesToRead = Math.min(pdf.numPages, 3);
  if (pdf.numPages > 3) {
    onStatus?.(`Reading first 3 of ${pdf.numPages} PDF pages...`);
  }

  for (let pageNum = 1; pageNum <= pagesToRead; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const content = await page.getTextContent();
    const pageLines = content.items
      .map((item) => ("str" in item ? item.str : ""))
      .join(" ");
    fullText += pageLines + "\n";
  }

  if (fullText.trim().length >= 40) {
    return fullText.trim();
  }

  // Fallback for scanned / photo-based PDFs
  onStatus?.(
    pdf.numPages > 1
      ? `Scanned PDF detected — running browser OCR on page 1 of ${pdf.numPages}...`
      : "Scanned PDF detected — running browser OCR on page 1..."
  );
  const firstPage = await pdf.getPage(1);
  const viewport = firstPage.getViewport({ scale: 1.5 });
  const canvas = document.createElement("canvas");
  canvas.width = viewport.width;
  canvas.height = viewport.height;
  const context = canvas.getContext("2d");

  if (!context) {
    throw new Error("Could not initialize browser canvas for scanned PDF.");
  }

  const renderTask = firstPage.render({
    canvas,
    canvasContext: context,
    viewport,
  } as Parameters<typeof firstPage.render>[0]);
  await renderTask.promise;

  const dataUrl = canvas.toDataURL("image/png");
  return extractFromImage(dataUrl, onStatus);
}

async function extractFromImage(
  source: File | string,
  onStatus?: (message: string) => void
): Promise<string> {
  onStatus?.("Scanning resume image with browser OCR (first run takes 5–10s)...");
  try {
    const { createWorker } = await import("tesseract.js");
    const worker = await createWorker("eng");
    try {
      const {
        data: { text },
      } = await worker.recognize(source);
      return text.trim();
    } finally {
      await worker.terminate();
    }
  } catch {
    throw new Error(
      "Browser OCR failed to load or read this image. Check your internet connection, try a sharper image, or paste your resume text."
    );
  }
}
