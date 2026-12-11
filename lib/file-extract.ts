export async function extractTextFromFile(
    file: File,
    onStatus?: (message: string) => void
  ): Promise<string> {
    const fileName = file.name.toLowerCase();
  
    if (file.type === "text/plain" || fileName.endsWith(".txt")) {
      onStatus?.("Reading text file...");
      return (await file.text()).trim();
    }
  
    if (file.type === "application/pdf" || fileName.endsWith(".pdf")) {
      return extractFromPdf(file, onStatus);
    }
  
    if (file.type.startsWith("image/") || /\.(png|jpe?g|webp)$/i.test(fileName)) {
      return extractFromImage(file, onStatus);
    }
  
    throw new Error("Unsupported file type. Upload a PDF, PNG, JPG, or TXT resume.");
  }
  
  async function extractFromPdf(
    file: File,
    onStatus?: (message: string) => void
  ): Promise<string> {
    onStatus?.("Reading PDF pages...");
    const pdfjsLib = await import("pdfjs-dist");
    pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;
  
    const arrayBuffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  
    let fullText = "";
    const pagesToRead = Math.min(pdf.numPages, 3);
  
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
    onStatus?.("Scanned PDF detected — running browser OCR on page 1...");
    const firstPage = await pdf.getPage(1);
    const viewport = firstPage.getViewport({ scale: 2 });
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
    onStatus?.("Scanning resume image with OCR (first run takes 5–10s)...");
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
  }