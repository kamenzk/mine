    "use strict";
    const VERSION = "1.0.0";
    const BUILD_DATE = "2026-12-07";
    const HOSTED = ["http:", "https:"].includes(location.protocol);
    const recentErrors = [];
    let nextError = 0;

    function recordError(kind, reason) {
      let message;
      try { message = String(reason?.message ?? reason); }
      catch (_) { message = "Неизвестная ошибка"; }
      recentErrors[nextError] = `${new Date().toISOString()} · ${kind}: ${message.slice(0, 1000)}`;
      nextError = (nextError + 1) % 10;
    }

    window.addEventListener("error", event => recordError("JS", event.message + (event.filename ? ` (${event.filename.split("/").pop()}:${event.lineno}:${event.colno})` : "")));
    window.addEventListener("unhandledrejection", event => recordError("Promise", event.reason));

    // Манифест загружается через HTTP, иначе браузер может выдать ошибку CORS на file://.
    if (HOSTED) {
      for (const [rel, href] of [["manifest", "./manifest.webmanifest"], ["apple-touch-icon", "./icon-192.png"]]) {
        const link = document.createElement("link");
        link.rel = rel; link.href = href; document.head.append(link);
      }
    }
