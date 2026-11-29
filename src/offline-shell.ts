export async function prepareShell(expectedVersion?: string) {
  if (!("serviceWorker" in navigator))
    throw new Error("This browser does not support offline app installation");
  if (import.meta.env.DEV)
    throw new Error(
      "Offline installation requires the production build (npm run build, then NODE_ENV=production npm start)",
    );
  const registration = await navigator.serviceWorker.register(
    import.meta.env.BASE_URL + "fieldops-sw.js",
    { scope: import.meta.env.BASE_URL },
  );
  await registration.update();
  // An already-active worker does not mean the current release is cached.
  // Require an acknowledgement after all app files have been downloaded.
  await new Promise<void>((resolve, reject) => {
    const worker =
      registration.installing || registration.waiting || registration.active;
    if (!worker) {
      reject(new Error("Offline installation could not start. Please retry."));
      return;
    }
    const channel = new MessageChannel();
    let sent = false;
    const finish = (error?: string) => {
      clearTimeout(timer);
      worker.removeEventListener("statechange", changed);
      channel.port1.close();
      channel.port2.close();
      error ? reject(new Error(error)) : resolve();
    };
    const changed = () => {
      if (worker.state === "redundant")
        finish(
          "Offline app installation failed. Reconnect and retry; existing drafts are retained.",
        );
      if (worker.state === "activated" && !sent) {
        sent = true;
        worker.postMessage({ type: "PREPARE_OFFLINE_SHELL" }, [channel.port2]);
      }
    };
    const timer = setTimeout(
      () =>
        finish(
          "Offline preparation timed out. Reconnect and retry; existing drafts are retained.",
        ),
      30000,
    );
    channel.port1.onmessage = (event) =>
      finish(
        event.data?.ok &&
          (!expectedVersion || event.data.version === expectedVersion)
          ? undefined
          : event.data?.error || "Offline preparation failed. Please retry.",
      );
    worker.addEventListener("statechange", changed);
    changed();
  });
}
