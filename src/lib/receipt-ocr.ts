export type ReceiptLineItem = { name: string; amountPaise: number; category: string };
export type ReceiptExtraction = {
  text: string;
  merchant: string;
  date: string;
  items: ReceiptLineItem[];
  taxPaise: number;
  discountPaise: number;
};

type OcrWorker = {
  recognize: (input: HTMLCanvasElement | File) => Promise<{ data: { text: string } }>;
  terminate: () => Promise<void>;
};

declare global {
  interface Window {
    Tesseract?: { createWorker: (language: string, oem?: number, options?: { logger?: (message: { status?: string; progress?: number }) => void }) => Promise<OcrWorker> };
    pdfjsLib?: {
      GlobalWorkerOptions: { workerSrc: string };
      getDocument: (input: { data: Uint8Array }) => { promise: Promise<{ numPages: number; getPage: (page: number) => Promise<{ getViewport: (options: { scale: number }) => { width: number; height: number }; render: (options: { canvasContext: CanvasRenderingContext2D; viewport: { width: number; height: number } }) => { promise: Promise<void> } }> }> };
    };
  }
}

const OCR_SCRIPT = "https://cdn.jsdelivr.net/npm/tesseract.js@6.0.1/dist/tesseract.min.js";
const PDF_SCRIPT = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";
const PDF_WORKER = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";

function loadScript(src: string, ready: () => boolean) {
  if (ready()) return Promise.resolve();
  return new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[data-splitmate-src="${src}"]`);
    const script = existing || document.createElement("script");
    const finish = () => ready() ? resolve() : reject(new Error("The receipt reader could not be loaded. Check your internet connection and try again."));
    script.addEventListener("load", finish, { once: true });
    script.addEventListener("error", () => reject(new Error("The receipt reader could not be loaded. Check your internet connection and try again.")), { once: true });
    if (!existing) {
      script.src = src;
      script.async = true;
      script.dataset.splitmateSrc = src;
      document.head.appendChild(script);
    }
  });
}

async function receiptImage(file: File): Promise<HTMLCanvasElement | File> {
  if (file.type !== "application/pdf") return file;
  await loadScript(PDF_SCRIPT, () => Boolean(window.pdfjsLib));
  const pdfjs = window.pdfjsLib!;
  pdfjs.GlobalWorkerOptions.workerSrc = PDF_WORKER;
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  const page = await pdf.getPage(1);
  const viewport = page.getViewport({ scale: 2 });
  const canvas = document.createElement("canvas");
  canvas.width = viewport.width;
  canvas.height = viewport.height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser could not prepare the receipt page for reading.");
  await page.render({ canvasContext: context, viewport }).promise;
  return canvas;
}

function parseAmount(value: string) {
  return Math.round(Number(value.replace(/,/g, "")) * 100);
}

function parseDate(text: string) {
  const match = text.match(/\b(\d{1,2})[\/-](\d{1,2})[\/-](\d{2,4})\b/);
  if (!match) return "";
  const year = match[3].length === 2 ? `20${match[3]}` : match[3];
  return `${year}-${match[2].padStart(2, "0")}-${match[1].padStart(2, "0")}`;
}

export function parseReceiptText(text: string): ReceiptExtraction {
  const lines = text.split(/\r?\n/).map(line => line.replace(/\s+/g, " ").trim()).filter(Boolean);
  const excluded = /^(sub\s*total|total|grand\s*total|amount\s*due|balance|gst|cgst|sgst|tax|vat|service\s*charge|discount|round\s*off|cash|card|change|thank\s*you|invoice|receipt|bill\s*no|table|date|time|qty|quantity)\b/i;
  const items: ReceiptLineItem[] = [];
  let taxPaise = 0;
  let discountPaise = 0;
  for (const line of lines) {
    const moneyMatch = line.match(/(?:₹|rs\.?|inr)?\s*((?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{1,2})?)\s*$/i);
    if (!moneyMatch || moneyMatch.index === undefined) continue;
    const label = line.slice(0, moneyMatch.index).replace(/[₹]|rs\.?|inr/gi, "").trim().replace(/^[x×]\s*\d+\s*/i, "");
    const amountPaise = parseAmount(moneyMatch[1]);
    if (!label || amountPaise <= 0 || excluded.test(label)) {
      if (/\b(gst|cgst|sgst|tax|vat|service\s*charge)\b/i.test(label)) taxPaise += amountPaise;
      if (/\bdiscount\b/i.test(label)) discountPaise += amountPaise;
      continue;
    }
    if (!/[a-z]/i.test(label) || /\b\d{1,2}[\/-]\d{1,2}[\/-]\d{2,4}\b/.test(label)) continue;
    const category = /beer|wine|cocktail|drink|cola|soda|juice|water|whisky|whiskey|gin|vodka|rum|tequila|feni|beer|mojito/i.test(label) ? "Drinks" : /cake|dessert|ice\s*cream|tiramisu|brownie|pudding/i.test(label) ? "Dessert" : "Food";
    items.push({ name: label.replace(/^[\d.]+\s+/, "").trim(), amountPaise, category });
  }
  const merchant = lines.find(line => /[a-z]{3,}/i.test(line) && !excluded.test(line) && !/\d{1,2}[\/-]\d{1,2}[\/-]\d{2,4}/.test(line)) || "";
  return { text, merchant, date: parseDate(text), items, taxPaise, discountPaise };
}

export async function readReceipt(file: File, onProgress: (progress: number, status: string) => void) {
  await loadScript(OCR_SCRIPT, () => Boolean(window.Tesseract));
  const image = await receiptImage(file);
  const worker = await window.Tesseract!.createWorker("eng", 1, {
    logger: message => {
      if (message.status) onProgress(Math.round((message.progress || 0) * 100), message.status);
    },
  });
  try {
    const result = await worker.recognize(image);
    return parseReceiptText(result.data.text);
  } finally {
    await worker.terminate();
  }
}
