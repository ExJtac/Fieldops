import { test } from "node:test";
import assert from "node:assert/strict";
import {
  seal,
  unseal,
  fieldPackages,
  offlineEntryPayload,
  offlineStartTime,
} from "../src/offline-vault.js";
test("offline vault authenticates encrypted drafts, rejects tampering and never stores supplier or payroll fields", async () => {
  const ws = {
    actor: {
      id: "worker-user",
      org: "tenant",
      name: "Field worker",
      role: "worker",
    },
    data: {
      assignment: [
        {
          id: "a",
          version: 1,
          projectId: "p",
          taskId: "t",
          workerId: "w",
          date: "2026-12-01",
          hours: 8,
          status: "Planned",
        },
      ],
      task: [
        {
          id: "t",
          version: 1,
          name: "Install",
          unit: "ea",
          target: 10,
          instructions: "Work safely",
          privateCost: 12345,
        },
      ],
      project: [{ id: "p", name: "Job", fieldBudget: 9000 }],
      worker: [{ id: "w", name: "Field worker", hourlyRate: 92 }],
      quote: [{ unitCost: 999 }],
      payroll: ["private"],
    },
    readiness: [
      {
        taskId: "t",
        lines: [
          {
            partNumber: "PART",
            quantity: 10,
            coverage: 2,
            unit: "ea",
            risk: "Blocked",
            supplierUnitCost: 777,
          },
        ],
      },
    ],
  };
  const kit = {
      ...fieldPackages(ws),
      drafts: [{ notes: "private field evidence", quantity: 2 }],
    },
    passphrase = "synthetic-test-offline-passphrase";
  const first = await seal(kit, passphrase),
    second = await seal(kit, passphrase);
  assert.notEqual(first.ciphertext, second.ciphertext);
  assert.ok(!JSON.stringify(first).includes("private field evidence"));
  assert.deepEqual(await unseal(first, passphrase), kit);
  assert.ok(!JSON.stringify(kit).includes("12345"));
  assert.ok(!JSON.stringify(kit).includes("hourlyRate"));
  assert.ok(!JSON.stringify(kit).includes("supplierUnitCost"));
  await assert.rejects(
    unseal(first, "incorrect-offline-passphrase"),
    /Cannot unlock/,
  );
  await assert.rejects(
    unseal(
      {
        ...first,
        ciphertext:
          (first.ciphertext[0] === "A" ? "B" : "A") + first.ciphertext.slice(1),
      },
      passphrase,
    ),
    /Cannot unlock/,
  );
  await assert.rejects(seal(kit, "short"), /12 characters/);
  assert.throws(
    () => fieldPackages({ ...ws, actor: { ...ws.actor, role: "vendor" } }),
    /permission/,
  );
});

// Run the shipped service worker with browser-compatible Request/Response objects.
// No operational APIs or actual browser profile are used by this harness.
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
function shellHarness(scope = "/Tracking/app/") {
  const origin = "https://fieldops.test";
  const listeners: Record<string, (event: any) => void> = {};
  const saved = new Map<string, Response>();
  const network = new Map<string, Response>();
  const calls: string[] = [];
  let failWrite = "";
  const key = (input: string | Request) =>
    new URL(typeof input === "string" ? input : input.url, origin).href;
  const cache = {
    match: async (input: string | Request) => saved.get(key(input))?.clone(),
    put: async (input: string | Request, response: Response) => {
      if (key(input).endsWith(failWrite) && failWrite)
        throw new Error("Storage full");
      saved.set(key(input), response.clone());
    },
  };
  runInNewContext(
    readFileSync(new URL("../public/fieldops-sw.js", import.meta.url), "utf8"),
    {
      self: {
        registration: { scope: origin + scope },
        location: { origin },
        addEventListener: (type: string, callback: any) => {
          listeners[type] = callback;
        },
        skipWaiting: async () => {},
        clients: { claim: async () => {} },
      },
      caches: { open: async () => cache },
      URL,
      Response,
      AbortSignal,
      fetch: async (input: string | Request) => {
        const url = key(input);
        calls.push(url);
        const result = network.get(url);
        if (!result) throw new TypeError("Disconnected");
        return result.clone();
      },
    },
  );
  const response = (text: string, type = "text/html", status = 200) =>
    new Response(text, { status, headers: { "Content-Type": type } });
  const stage = (version: string) => {
    network.set(
      origin + scope,
      response(
        `<meta name="fieldops-version" content="${version}"><script src="${scope}assets/${version}.js"></script><link href="${scope}assets/${version}.css">`,
      ),
    );
    network.set(
      origin + scope + `assets/${version}.js`,
      response(version, "text/javascript"),
    );
    network.set(
      origin + scope + `assets/${version}.css`,
      response(`@font-face{src:url(./${version}.woff)}`, "text/css"),
    );
    network.set(
      origin + scope + `assets/${version}.woff`,
      response("font", "font/woff"),
    );
  };
  const install = () => {
    let pending!: Promise<void>;
    listeners.install({
      waitUntil: (p: Promise<void>) => {
        pending = p;
      },
    });
    return pending;
  };
  const request = (path = scope, mode = "navigate", method = "GET") => {
    let pending: Promise<Response> | undefined;
    listeners.fetch({
      request: { url: origin + path, method, mode },
      respondWith: (p: Promise<Response>) => {
        pending = p;
      },
    });
    return pending;
  };
  const prepare = async () => {
    let pending!: Promise<void>, reply: any;
    listeners.message({
      data: { type: "PREPARE_OFFLINE_SHELL" },
      ports: [
        {
          postMessage: (v: any) => {
            reply = v;
          },
        },
      ],
      waitUntil: (p: Promise<void>) => {
        pending = p;
      },
    });
    await pending;
    return reply;
  };
  return {
    origin,
    scope,
    saved,
    network,
    calls,
    response,
    stage,
    install,
    request,
    prepare,
    failWrites: (suffix: string) => {
      failWrite = suffix;
    },
  };
}

test("offline shell keeps a complete previous release across failed upgrades, server errors and cache quota failures", async () => {
  for (const scope of ["/", "/Tracking/app/"]) {
    const h = shellHarness(scope);
    h.stage("old");
    await h.install();
    h.stage("new");
    h.network.delete(h.origin + scope + "assets/new.woff");
    assert.match(await (await h.request())!.text(), /old\.js/);
    assert.equal(h.saved.has(h.origin + scope + "assets/new.js"), false);
    h.stage("new");
    h.failWrites("new.css");
    assert.match(await (await h.request())!.text(), /old\.js/);
    h.failWrites("");
    h.network.set(
      h.origin + scope,
      h.response("Unavailable", "text/html", 503),
    );
    assert.match(await (await h.request())!.text(), /old\.js/);
    h.stage("new");
    assert.equal((await h.prepare()).ok, true);
    h.network.clear();
    assert.match(await (await h.request())!.text(), /new\.js/);
    assert.equal(
      await (await h.request(scope + "assets/new.js", "cors"))!.text(),
      "new",
    );
  }
});

test("offline shell rejects HTML asset fallbacks and acknowledges preparation failures without caching APIs", async () => {
  const h = shellHarness();
  h.stage("old");
  await h.install();
  h.stage("broken");
  h.network.set(
    h.origin + h.scope + "assets/broken.js",
    h.response("<html>SPA fallback</html>"),
  );
  const reply = await h.prepare();
  assert.equal(reply.ok, false);
  assert.match(reply.error, /existing kit is retained/);
  assert.match(await (await h.request())!.text(), /old\.js/);
  for (const path of [
    "api/v1/workspace",
    "api/v1/attachments/private",
    "api/login",
  ])
    assert.equal(h.request(h.scope + path, "cors"), undefined);
  assert.equal(h.request(h.scope, "navigate", "POST"), undefined);
  assert.equal(
    h.request("/another-installation/assets/app.js", "cors"),
    undefined,
  );
  assert.ok(
    [...h.saved.keys()].every(
      (url) =>
        url === h.origin + h.scope ||
        url.startsWith(h.origin + h.scope + "assets/"),
    ),
  );
});

import { IDBFactory } from "fake-indexeddb";
import {
  readVault,
  writeVault,
  eraseVault,
  assertVaultCurrent,
  VaultConflictError,
} from "../src/offline-vault.js";

test("two offline tabs cannot overwrite each other's saved drafts; reload and reviewed save preserves both", async () => {
  const previous = globalThis.indexedDB;
  globalThis.indexedDB = new IDBFactory();
  const pass = "synthetic-concurrent-offline-passphrase";
  try {
    const original = await seal({ drafts: [] }, pass);
    await writeVault(original, undefined);
    const tabA = await readVault(),
      tabB = await readVault();
    const nextA = await seal(
      { drafts: [{ id: "A", notes: "first tab entry" }] },
      pass,
    );
    const nextB = await seal(
      { drafts: [{ id: "B", notes: "second tab entry" }] },
      pass,
    );
    const outcomes = await Promise.allSettled([
      writeVault(nextA, tabA),
      writeVault(nextB, tabB),
    ]);
    assert.equal(outcomes.filter((r) => r.status === "fulfilled").length, 1);
    const rejected = outcomes.find(
      (r) => r.status === "rejected",
    ) as PromiseRejectedResult;
    assert.ok(rejected.reason instanceof VaultConflictError);
    const saved = (await readVault())!;
    const winner = await unseal(saved, pass);
    assert.equal(winner.drafts.length, 1);
    await assert.rejects(assertVaultCurrent(tabA), VaultConflictError);
    await assert.rejects(writeVault(nextB, tabB), VaultConflictError);
    assert.deepEqual(await unseal((await readVault())!, pass), winner);
    const loser = winner.drafts[0].id === "A" ? { id: "B" } : { id: "A" };
    await writeVault(
      await seal({ drafts: [...winner.drafts, loser] }, pass),
      saved,
    );
    assert.deepEqual(
      (await unseal((await readVault())!, pass)).drafts
        .map((d: any) => d.id)
        .sort(),
      ["A", "B"],
    );
    assert.ok(!JSON.stringify(await readVault()).includes("first tab entry"));
  } finally {
    globalThis.indexedDB = previous;
  }
});

test("stale offline initialization and erase cannot discard newer work or resurrect an erased kit", async () => {
  const previous = globalThis.indexedDB;
  globalThis.indexedDB = new IDBFactory();
  const pass = "synthetic-offline-delete-passphrase";
  try {
    const initial = await seal({ drafts: [] }, pass);
    await writeVault(initial, undefined);
    await assert.rejects(
      writeVault(await seal({ drafts: ["competing setup"] }, pass), undefined),
      VaultConflictError,
    );
    const revised = await seal({ drafts: ["new work"] }, pass);
    await writeVault(revised, initial);
    await assert.rejects(eraseVault(initial), VaultConflictError);
    assert.deepEqual(await unseal((await readVault())!, pass), {
      drafts: ["new work"],
    });
    await eraseVault(revised);
    assert.equal(await readVault(), undefined);
    await assert.rejects(writeVault(initial, revised), VaultConflictError);
    assert.equal(await readVault(), undefined);
  } finally {
    globalThis.indexedDB = previous;
  }
});

test("offline time entry caches only assigned cost codes and validates the same start/code fields for creation and correction", () => {
  const work = {
    assignmentId: "a",
    projectId: "p",
    taskId: "t",
    workerId: "w",
    date: "2026-12-01",
    start: 8,
    unit: "ea",
    laborType: "field",
  };
  const code = {
    id: "code",
    projectId: "p",
    code: "INSTALL",
    description: "Install",
    laborType: "field",
    privateRate: 999,
  };
  const kit = fieldPackages({
    actor: { id: "u", org: "org", role: "worker" },
    data: {
      assignment: [
        { ...work, id: "a", version: 1, status: "Planned", hours: 8 },
      ],
      task: [{ id: "t", version: 1, unit: "ea", laborType: "field" }],
      project: [{ id: "p", name: "Job" }],
      worker: [{ id: "w", name: "Worker" }],
      costCode: [code, { ...code, id: "foreign", projectId: "other" }],
    },
    readiness: [],
  });
  assert.equal(kit.costCodes.length, 1);
  assert.ok(!JSON.stringify(kit).includes("privateRate"));
  assert.equal(kit.packages[0].laborType, "field");
  const values = {
    start: "13:30",
    regular: 3,
    overtime: 1,
    quantity: 2,
    costCodeId: "code",
    notes: "Reviewed actual",
  };
  const payload = offlineEntryPayload(
    work,
    "fieldEntry",
    values,
    kit.costCodes,
  );
  assert.ok("start" in payload && "costCodeId" in payload);
  assert.equal(payload.start, 13.5);
  assert.equal(payload.costCodeId, "code");
  assert.equal(offlineStartTime(payload.start), "13:30");
  const legacy = offlineEntryPayload(work, "fieldEntry", {
    regular: 4,
    quantity: 0,
  });
  assert.ok("start" in legacy);
  assert.equal(legacy.start, 8);
  for (const bad of [
    { start: "24:00" },
    { start: "09:90" },
    { start: "" },
    { regular: NaN },
    { overtime: -1 },
    { quantity: -1 },
    { start: "22:00", regular: 4 },
    { costCodeId: "foreign" },
  ])
    assert.throws(() =>
      offlineEntryPayload(
        work,
        "fieldEntry",
        { ...values, ...bad },
        kit.costCodes,
      ),
    );
  assert.throws(
    () =>
      offlineEntryPayload(
        { ...work, laborType: "pm" },
        "fieldEntry",
        values,
        kit.costCodes,
      ),
    /labor type/,
  );
});

test("update handoff acknowledges the complete cached version independently to concurrent tabs", async () => {
  const h = shellHarness();
  h.stage("0.3.5");
  await h.install();
  h.stage("0.3.6");
  h.network.delete(h.origin + h.scope + "assets/0.3.6.woff");
  assert.equal((await h.prepare()).ok, false);
  assert.match(await (await h.request())!.text(), /content="0.3.5"/);
  h.stage("0.3.6");
  const replies = await Promise.all([h.prepare(), h.prepare()]);
  assert.equal(replies.length, 2);
  for (const reply of replies) {
    assert.equal(reply.ok, true);
    assert.equal(reply.version, "0.3.6");
  }
  h.network.clear();
  assert.match(await (await h.request())!.text(), /content="0.3.6"/);
  assert.equal(
    await (await h.request(h.scope + "assets/0.3.6.js", "cors"))!.text(),
    "0.3.6",
  );
});
