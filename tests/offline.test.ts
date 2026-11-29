import { test } from "node:test";
import assert from "node:assert/strict";
import { seal, unseal, fieldPackages } from "../src/offline-vault.js";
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
        `<script src="${scope}assets/${version}.js"></script><link href="${scope}assets/${version}.css">`,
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
