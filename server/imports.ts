import { Worker } from "node:worker_threads";
import { date } from "./schemas.js";
import { Operations } from "./domain.js";
import { type Actor, requireThat, hash, Fault } from "./store.js";
export type ImportRow = {
  partNumber: string;
  manufacturer: string;
  description: string;
  unit: string;
  quantity: number;
  taskId: string;
  source: string;
  needBy: string;
  conversionId: string;
  changeId: string;
};
export function previewImport(
  ops: Operations,
  a: Actor,
  projectId: string,
  rows: any[],
) {
  ops.allowed(a, "requirement");
  ops.ref(a, "project", projectId);
  requireThat(
    Array.isArray(rows) && rows.length > 0 && rows.length <= 5000,
    "Import 1–5000 rows",
  );
  const seen = new Set<string>();
  return rows.map((raw, index) => {
    const row: ImportRow = {
      partNumber: String(raw.partNumber ?? raw.part_number ?? "").trim(),
      manufacturer: String(raw.manufacturer ?? "").trim(),
      description: String(raw.description ?? "").trim(),
      unit: String(raw.unit ?? "").trim(),
      quantity: Number(raw.quantity),
      taskId: String(raw.taskId ?? "").trim(),
      source: String(raw.source ?? "").slice(0, 3000),
      needBy: String(raw.needBy || ""),
      conversionId: String(raw.conversionId || ""),
      changeId: String(raw.changeId || ""),
    };
    const errors: string[] = [];
    if (row.needBy && !date.safeParse(row.needBy).success)
      errors.push("Need-by must be a real calendar date (YYYY-MM-DD)");
    if (!row.partNumber) errors.push("Missing part number");
    if (!Number.isFinite(row.quantity) || row.quantity <= 0)
      errors.push("Quantity must be positive");
    const matches = ops
      .all(a, "part")
      .filter(
        (p) =>
          p.manufacturer.toLowerCase() === row.manufacturer.toLowerCase() &&
          [p.partNumber, ...p.aliases].some(
            (s: string) => s.toLowerCase() === row.partNumber.toLowerCase(),
          ),
      );
    if (matches.length !== 1)
      errors.push(
        matches.length
          ? "Ambiguous part alias"
          : "Catalog part not found; create it first",
      );
    const part = matches[0];
    const conversion =
      part &&
      ops
        .all(a, "conversion")
        .find(
          (c) =>
            c.id === row.conversionId &&
            c.partId === part.id &&
            c.fromUnit === row.unit &&
            c.toUnit === part.unit &&
            c.status === "Approved",
        );
    if (part && part.unit !== row.unit && !conversion)
      errors.push(
        `Unit mismatch: catalog uses ${part.unit}, source uses ${row.unit}`,
      );
    const task = ops
      .all(a, "task")
      .find((t) => t.id === row.taskId && t.projectId === projectId);
    if (!task) errors.push("Task not found in this project");
    if (
      row.changeId &&
      !ops
        .all(a, "change")
        .some((c) => c.id === row.changeId && c.projectId === projectId)
    )
      errors.push("Change not found in this project");
    const key = (part?.id || row.partNumber) + "|" + row.taskId;
    if (seen.has(key)) errors.push("Duplicate part / task (including aliases)");
    seen.add(key);
    const existing =
      part &&
      ops
        .all(a, "requirement")
        .find((r) => r.partId === part.id && r.taskId === row.taskId);
    return {
      index: index + 1,
      original: raw,
      row,
      partId: part?.id,
      existingId: existing?.id,
      previousQuantity: existing?.quantity,
      normalizedQuantity: row.quantity * (conversion?.factor || 1),
      reviewToken: hash(
        JSON.stringify({
          raw,
          partVersion: part?.version,
          requirement: existing || null,
          conversion: conversion || null,
        }),
      ),
      errors,
    };
  });
}
export function commitImport(ops: Operations, a: Actor, raw: any) {
  const preview = previewImport(ops, a, raw.projectId, raw.rows);
  requireThat(
    preview.every((r) => !r.errors.length),
    "Resolve all import review errors",
  );
  requireThat(
    typeof raw.sourceVersion === "string" &&
      raw.sourceVersion.trim().length > 0,
    "Source version is required",
  );
  requireThat(
    Array.isArray(raw.reviewTokens) &&
      raw.reviewTokens.length === preview.length &&
      preview.every((p, i) => p.reviewToken === raw.reviewTokens[i]),
    "Import review is stale or missing; preview again",
    409,
  );
  const results = preview.map((p) => {
    const body = {
      projectId: raw.projectId,
      partId: p.partId!,
      taskId: p.row.taskId,
      quantity: p.normalizedQuantity,
      source: p.row.source || raw.source || "Imported BOM",
      sourceVersion: raw.sourceVersion,
      changeId:
        p.row.changeId ||
        (p.existingId
          ? ops.ref(a, "requirement", p.existingId).changeId
          : "") ||
        "",
      needBy:
        p.row.needBy ||
        (p.existingId ? ops.ref(a, "requirement", p.existingId).needBy : "") ||
        "",
    };
    if (p.existingId) {
      const old = ops.ref(a, "requirement", p.existingId);
      return ops.edit(a, "requirement", old.id, {
        ...body,
        version: old.version,
        reason: "Reviewed BOM import " + raw.sourceVersion,
      });
    }
    return ops.create(a, "requirement", body);
  });
  ops.store.add(a, "import", {
    projectId: raw.projectId,
    source: raw.source || "",
    sourceVersion: raw.sourceVersion,
    rows: preview.map((p) => ({
      original: p.original,
      partId: p.partId,
      taskId: p.row.taskId,
    })),
  });
  return { count: results.length };
}
// Import decoding owns its process-wide resource budget across both HTTP entry points.
let activeImports = 0;
export async function decodeWorkbook(base64: string, format: string) {
  requireThat(
    typeof base64 === "string" && base64.length < 12_000_000,
    "File too large",
    413,
  );
  requireThat(["xlsx", "csv"].includes(format), "Choose CSV or XLSX");
  requireThat(
    activeImports < 2,
    "Import capacity is busy. Retry when another import finishes.",
    429,
  );
  activeImports++;
  let worker: Worker | undefined,
    timer: ReturnType<typeof setTimeout> | undefined;
  try {
    worker = new Worker(new URL("./workbook-worker.mjs", import.meta.url), {
      workerData: { base64, format },
      resourceLimits: {
        maxOldGenerationSizeMb: 128,
        maxYoungGenerationSizeMb: 16,
      },
    });
    return await new Promise<Record<string, string | number | boolean>[]>(
      (resolve, reject) => {
        timer = setTimeout(
          () =>
            reject(
              new Fault(
                "Workbook parsing exceeded 15 seconds. Split the file and retry.",
                413,
              ),
            ),
          15000,
        );
        worker!.once("message", (result) => {
          if (result.error) reject(new Fault(result.error, result.status));
          else resolve(result.rows);
        });
        worker!.once("error", (error: NodeJS.ErrnoException) => {
          const exhausted = error.code === "ERR_WORKER_OUT_OF_MEMORY";
          reject(
            new Fault(
              exhausted
                ? "Workbook parsing exceeded its memory limit. Split the file and retry."
                : "Workbook parser is unavailable. Retry or check the installation.",
              exhausted ? 413 : 500,
            ),
          );
        });
        worker!.once("exit", () =>
          reject(
            new Fault(
              "Workbook parser stopped before completing. Check the file and retry.",
              400,
            ),
          ),
        );
      },
    );
  } finally {
    clearTimeout(timer);
    try {
      await worker?.terminate();
    } finally {
      activeImports--;
    }
  }
}
