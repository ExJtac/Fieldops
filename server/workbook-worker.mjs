import { parentPort, workerData } from "node:worker_threads";
import { Readable } from "node:stream";
import ExcelJS from "exceljs";
import JSZip from "jszip";

function requireImport(ok, message, status = 400) {
  if (!ok)
    throw Object.assign(new Error(message), { importError: true, status });
}
async function decode({ base64, format }) {
  const bytes = Buffer.from(base64, "base64");
  requireImport(bytes.length > 0, "Choose a nonempty workbook");
  if (format === "xlsx") {
    const archive = await JSZip.loadAsync(bytes);
    const entries = Object.values(archive.files);
    requireImport(
      entries.length <= 1000,
      "Workbook has too many archive parts; simplify the file and retry",
      413,
    );
    let total = 0;
    for (const entry of entries) {
      if (entry.dir) continue;
      let size = 0;
      const source = entry.nodeStream("nodebuffer");
      const stream = Readable.wrap(source);
      try {
        for await (const chunk of stream) {
          size += chunk.length;
          total += chunk.length;
          requireImport(
            size <= 8 * 1024 * 1024 && total <= 32 * 1024 * 1024,
            "Workbook expanded content exceeds 8 MiB per part or 32 MiB total. Remove embedded media or split the file.",
            413,
          );
        }
      } finally {
        source.pause();
        source.destroy();
        stream.destroy();
      }
    }
  }
  const wb = new ExcelJS.Workbook();
  if (format === "xlsx") await wb.xlsx.load(bytes);
  else
    await wb.csv.read(Readable.from(bytes), {
      parserOptions: { maxRows: 5002 },
    });
  const sheet = wb.worksheets[0];
  requireImport(
    sheet && sheet.rowCount <= 5001,
    "Workbook requires a first sheet with at most 5000 data rows",
  );
  const cellValue = (v) => {
    if (v instanceof Date) return v.toISOString().slice(0, 10);
    if (v && typeof v === "object") {
      if ("formula" in v || "sharedFormula" in v) return cellValue(v.result);
      if (Array.isArray(v.richText))
        return v.richText.map((x) => x.text).join("");
      if (typeof v.text === "string") return v.text;
      return "";
    }
    return v ?? "";
  };
  const headers = Array.from({ length: sheet.columnCount }, (_, i) =>
    String(cellValue(sheet.getRow(1).getCell(i + 1).value)).trim(),
  );
  requireImport(
    headers.length > 0 &&
      headers.every(Boolean) &&
      new Set(headers).size === headers.length,
    "Column headers must be nonempty and unique",
  );
  return Array.from({ length: sheet.rowCount - 1 }, (_, i) =>
    Object.fromEntries(
      headers.map((h, j) => [
        h,
        cellValue(sheet.getRow(i + 2).getCell(j + 1).value),
      ]),
    ),
  );
}
try {
  parentPort.postMessage({ rows: await decode(workerData) });
} catch (error) {
  parentPort.postMessage({
    error: error.importError
      ? error.message
      : "Could not read workbook. Check its CSV/XLSX format and retry.",
    status: error.importError ? error.status : 400,
  });
}
