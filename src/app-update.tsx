import React, { useEffect, useRef, useState } from "react";
import { version } from "../package.json";
import { prepareShell } from "./offline-shell";

// Read the built shell, not server package metadata: partially deployed releases
// must not offer a reload into an older browser bundle.
async function availableVersion() {
  const response = await fetch(import.meta.env.BASE_URL, {
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });
  if (
    !response.ok ||
    !response.headers.get("content-type")?.includes("text/html")
  )
    throw new Error("Could not check app files. Reconnect and try again.");
  const html = new DOMParser().parseFromString(
    await response.text(),
    "text/html",
  );
  const next = html
    .querySelector('meta[name="fieldops-version"]')
    ?.getAttribute("content");
  if (!next)
    throw new Error(
      "This installation does not yet advertise its app version.",
    );
  return next;
}

export function AppUpdate({
  blocked = false,
  offline = false,
}: {
  blocked?: boolean;
  offline?: boolean;
}) {
  const [available, setAvailable] = useState(""),
    [notice, setNotice] = useState(""),
    [preparing, setPreparing] = useState(false),
    [ready, setReady] = useState(false);
  const blockedNow = useRef(blocked),
    checking = useRef(false),
    preparingNow = useRef(false);
  blockedNow.current = blocked;
  useEffect(() => {
    let mounted = true;
    const check = async () => {
      if (checking.current || document.visibilityState === "hidden") return;
      checking.current = true;
      try {
        const next = await availableVersion();
        if (mounted) setAvailable(next === version ? "" : next);
      } catch {
        /* Disconnected work stays usable; an explicit update reports failures. */
      } finally {
        checking.current = false;
      }
    };
    void check();
    window.addEventListener("online", check);
    window.addEventListener("focus", check);
    const interval = setInterval(check, 60000);
    return () => {
      mounted = false;
      clearInterval(interval);
      window.removeEventListener("online", check);
      window.removeEventListener("focus", check);
    };
  }, []);
  if (!available) return null;
  const prepare = async () => {
    if (blockedNow.current || preparingNow.current) return;
    preparingNow.current = true;
    setPreparing(true);
    setNotice("");
    setReady(false);
    try {
      const next = await availableVersion();
      if (next === version) {
        setAvailable("");
        return;
      }
      setAvailable(next);
      // Preserve opt-in: only prepare a cache for an installation with a worker.
      const registration =
        "serviceWorker" in navigator
          ? await navigator.serviceWorker.getRegistration(
              import.meta.env.BASE_URL,
            )
          : undefined;
      if (registration) await prepareShell(next);
      if (!blockedNow.current) setReady(true);
    } catch (e: any) {
      setNotice(
        e.message ||
          "Update preparation failed. Your saved drafts are retained.",
      );
    } finally {
      preparingNow.current = false;
      setPreparing(false);
    }
  };
  return (
    <aside className="app-update" aria-label="Application update">
      <strong>
        FieldOps {available} is available. This tab is running {version}.
      </strong>
      <p>
        Saved encrypted drafts stay on this device. Each open tab updates
        separately; no tab reloads automatically.
      </p>
      {blocked && (
        <p role="status">
          Save your entry and finish or cancel corrections and reviews before
          updating. Wait for any active operation to finish.
        </p>
      )}
      {notice && <p role="alert">{notice}</p>}
      {!ready ? (
        <button disabled={blocked || preparing} onClick={() => void prepare()}>
          {preparing ? "Preparing update…" : "Prepare update"}
        </button>
      ) : (
        <>
          <p>
            {offline
              ? "Your saved kit will lock on reload. Keep your offline passphrase to unlock it again."
              : "Save any typed forms before reloading. Unsaved online form changes will be lost."}
          </p>
          <button
            disabled={blocked || preparing}
            onClick={() => {
              if (!blockedNow.current && !preparingNow.current)
                window.location.reload();
            }}
          >
            Reload this tab
          </button>{" "}
          <button onClick={() => setReady(false)}>Keep working</button>
        </>
      )}
    </aside>
  );
}
