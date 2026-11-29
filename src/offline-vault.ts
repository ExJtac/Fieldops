export type Envelope = {
  version: 1;
  salt: string;
  iv: string;
  ciphertext: string;
};
const bytes = (value: string) =>
  Uint8Array.from(atob(value), (c) => c.charCodeAt(0));
const base64 = (value: Uint8Array) => {
  let s = "";
  for (let i = 0; i < value.length; i += 32768)
    s += String.fromCharCode(...value.subarray(i, i + 32768));
  return btoa(s);
};
async function key(passphrase: string, salt: Uint8Array) {
  const material = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(passphrase),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      hash: "SHA-256",
      iterations: 310000,
      salt: salt as BufferSource,
    },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}
export async function seal(
  value: unknown,
  passphrase: string,
): Promise<Envelope> {
  if (passphrase.length < 12)
    throw new Error("Use at least 12 characters for the offline passphrase");
  const salt = crypto.getRandomValues(new Uint8Array(16)),
    iv = crypto.getRandomValues(new Uint8Array(12));
  const plaintext = new TextEncoder().encode(JSON.stringify(value));
  if (plaintext.length > 25000000)
    throw new Error(
      "Offline kit limit is 25 MB; sync or remove completed drafts",
    );
  const ciphertext = await crypto.subtle.encrypt(
    {
      name: "AES-GCM",
      iv,
      additionalData: new TextEncoder().encode("CAS-FieldOps-offline-v1"),
    },
    await key(passphrase, salt),
    plaintext,
  );
  return {
    version: 1,
    salt: base64(salt),
    iv: base64(iv),
    ciphertext: base64(new Uint8Array(ciphertext)),
  };
}
export async function unseal(envelope: Envelope, passphrase: string) {
  if (envelope.version !== 1)
    throw new Error("Unsupported offline vault format");
  try {
    const clear = await crypto.subtle.decrypt(
      {
        name: "AES-GCM",
        iv: bytes(envelope.iv) as BufferSource,
        additionalData: new TextEncoder().encode("CAS-FieldOps-offline-v1"),
      },
      await key(passphrase, bytes(envelope.salt)),
      bytes(envelope.ciphertext) as BufferSource,
    );
    return JSON.parse(new TextDecoder().decode(clear));
  } catch {
    throw new Error(
      "Cannot unlock: incorrect passphrase or damaged encrypted data",
    );
  }
}
async function db() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("cas-fieldops-offline", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("vault");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
export async function readVault(): Promise<Envelope | undefined> {
  const database = await db();
  try {
    return await new Promise((resolve, reject) => {
      const req = database
        .transaction("vault", "readonly")
        .objectStore("vault")
        .get("active");
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  } finally {
    database.close();
  }
}
export class VaultConflictError extends Error {
  constructor() {
    super(
      "This kit changed in another tab. Reload the saved kit before continuing. Your entry has not overwritten the saved drafts.",
    );
    this.name = "VaultConflictError";
  }
}
function sameEnvelope(a: Envelope | undefined, b: Envelope | undefined) {
  return (
    a?.version === b?.version &&
    a?.salt === b?.salt &&
    a?.iv === b?.iv &&
    a?.ciphertext === b?.ciphertext
  );
}
export async function assertVaultCurrent(expected: Envelope | undefined) {
  if (!sameEnvelope(await readVault(), expected))
    throw new VaultConflictError();
}
async function changeVault(
  envelope: Envelope | undefined,
  expected: Envelope | undefined,
) {
  const database = await db();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = database.transaction("vault", "readwrite");
      const objectStore = tx.objectStore("vault");
      let conflict: VaultConflictError | undefined;
      const current = objectStore.get("active");
      current.onsuccess = () => {
        if (!sameEnvelope(current.result, expected)) {
          conflict = new VaultConflictError();
          tx.abort();
          return;
        }
        if (envelope) objectStore.put(envelope, "active");
        else objectStore.delete("active");
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () =>
        reject(conflict || tx.error || new Error("Offline save aborted"));
    });
  } finally {
    database.close();
  }
}
export async function writeVault(
  envelope: Envelope,
  expected: Envelope | undefined,
) {
  await changeVault(envelope, expected);
}
export async function eraseVault(expected: Envelope | undefined) {
  await changeVault(undefined, expected);
}
export function fieldPackages(ws: any) {
  if (!["worker", "foreman", "pm", "admin"].includes(ws.actor.role))
    throw new Error("Field-work permission required");
  const assignments = (ws.data.assignment || [])
    .filter((a: any) => a.status !== "Cancelled")
    .slice(0, 1000);
  const projects = new Set(assignments.map((a: any) => a.projectId));
  return {
    costCodes: (ws.data.costCode || [])
      .filter((c: any) => projects.has(c.projectId))
      .map((c: any) => ({
        id: c.id,
        projectId: c.projectId,
        code: c.code,
        description: c.description,
        laborType: c.laborType,
      })),
    account: { id: ws.actor.id, org: ws.actor.org, name: ws.actor.name },
    cachedAt: new Date().toISOString(),
    packages: assignments.map((a: any) => {
      const t = ws.data.task.find((t: any) => t.id === a.taskId),
        p = ws.data.project.find((p: any) => p.id === a.projectId),
        w = ws.data.worker.find((w: any) => w.id === a.workerId);
      return {
        assignmentId: a.id,
        assignmentVersion: a.version,
        taskVersion: t.version,
        projectId: a.projectId,
        taskId: a.taskId,
        workerId: a.workerId,
        date: a.date,
        start: a.start ?? 7,
        hours: a.hours,
        plannedQuantity: a.plannedQuantity ?? null,
        project: p?.name,
        task: t.name,
        worker: w?.name,
        unit: t.unit,
        target: t.target,
        laborType: t.laborType ?? null,
        instructions: t.instructions,
        permits: t.permits || "",
        materials: (
          ws.readiness.find((r: any) => r.taskId === a.taskId)?.lines || []
        ).map((l: any) => ({
          part: l.partNumber,
          quantity: l.quantity,
          unit: l.unit,
          coverage: l.coverage,
          risk: l.risk,
        })),
      };
    }),
  };
}

export function offlineCostCodes(work: any, codes: any[] = []) {
  return codes.filter(
    (c) => c.projectId === work.projectId && c.laborType === work.laborType,
  );
}
// One boundary for new entries and corrections; the server remains authoritative at sync.
export function offlineEntryPayload(
  work: any,
  mode: string,
  values: any,
  costCodes: any[] = [],
) {
  const common = {
    projectId: work.projectId,
    taskId: work.taskId,
    workerId: work.workerId,
    date: work.date,
    notes: values.notes || "",
  };
  if (mode === "checkin") {
    if (!["Present", "Absent", "Delayed"].includes(values.status))
      throw new Error("Choose a valid check-in status");
    return { ...common, status: values.status };
  }
  const number = (value: unknown, label: string, max: number) => {
    if (
      (typeof value !== "number" && typeof value !== "string") ||
      value === "" ||
      (typeof value === "string" && !value.trim())
    )
      throw new Error(`Enter a valid ${label}`);
    const result = Number(value);
    if (!Number.isFinite(result) || result < 0 || result > max)
      throw new Error(`Enter a valid ${label}`);
    return result;
  };
  const quantity = number(values.quantity ?? 0, "installed quantity", 1e9);
  if (mode === "production") {
    if (!quantity) throw new Error("Enter a positive installed quantity");
    return { ...common, quantity, unit: work.unit };
  }
  if (mode !== "fieldEntry") throw new Error("Choose a valid entry type");
  let rawStart = values.start ?? work.start ?? 7;
  if (typeof rawStart === "string" && rawStart.includes(":")) {
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(rawStart))
      throw new Error("Enter a valid start time");
    const [h, m] = rawStart.split(":").map(Number);
    rawStart = h + m / 60;
  }
  const start = number(rawStart, "start time (00:00–23:45)", 23.75);
  const regular = number(values.regular, "regular hours", 16);
  const overtime = number(values.overtime ?? 0, "overtime hours", 16);
  if (regular + overtime <= 0 || start + regular + overtime > 24)
    throw new Error("Hours must be positive and end within this work day");
  const costCodeId = values.costCodeId || "";
  if (
    costCodeId &&
    !offlineCostCodes(work, costCodes).some((c) => c.id === costCodeId)
  )
    throw new Error(
      "Choose a cached job cost code for this project and labor type; refresh assigned work if needed",
    );
  return {
    ...common,
    start,
    regular,
    overtime,
    costCodeId,
    quantity,
    unit: work.unit,
  };
}
export function offlineStartTime(value: number | string | undefined) {
  if (typeof value === "string") return value;
  const minutes = Math.round((value ?? 7) * 60);
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}
