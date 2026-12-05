// Quantumult X adapter for the Alt-Svc clearing rule in devchristian1337's YouTube.lpx.
// Header-only processing: no media body, storage, external requests, or logging.
(function () {
  try {
    const url = String($request.url || "");
    if (!/^https:\/\/(?:[\w-]+\.)*googlevideo\.com(?::443)?\//i.test(url)) { $done({}); return; }
    const headers = Object.assign({}, $response.headers || {});
    for (const key of Object.keys(headers)) {
      if (key.toLowerCase() === "alt-svc") delete headers[key];
    }
    headers["Alt-Svc"] = "clear";
    $done({headers});
  } catch (_) {
    $done({});
  }
})();
