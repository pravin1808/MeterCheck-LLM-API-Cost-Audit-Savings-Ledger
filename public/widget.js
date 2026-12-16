(function () {
  "use strict";

  var scriptEl =
    document.currentScript ||
    document.querySelector('script[src*="/widget.js"]');

  var origin = "https://metercheck-eta.vercel.app";
  if (scriptEl) {
    var explicitOrigin = scriptEl.getAttribute("data-origin");
    if (explicitOrigin) {
      origin = explicitOrigin.replace(/\/$/, "");
    } else if (scriptEl.src) {
      try {
        origin = new URL(scriptEl.src, window.location.href).origin;
      } catch {
        // Fallback to production origin
      }
    }
  }

  var targetSelector =
    scriptEl && scriptEl.getAttribute("data-target")
      ? scriptEl.getAttribute("data-target")
      : null;

  var container = targetSelector
    ? document.querySelector(targetSelector)
    : document.getElementById("metercheck-widget");

  if (!container) {
    container = document.createElement("div");
    container.setAttribute("data-metercheck-embed", "true");
    if (scriptEl && scriptEl.parentNode) {
      scriptEl.parentNode.insertBefore(container, scriptEl.nextSibling);
    } else if (document.body) {
      document.body.appendChild(container);
    }
  }

  if (!container || container.getAttribute("data-metercheck-mounted") === "1") {
    return;
  }
  container.setAttribute("data-metercheck-mounted", "1");

  var params = new URLSearchParams();
  if (window.location.hostname) {
    params.set("ref", window.location.hostname);
  }
  if (scriptEl) {
    var model = scriptEl.getAttribute("data-model");
    var requests = scriptEl.getAttribute("data-requests");
    var task = scriptEl.getAttribute("data-task");
    if (model) params.set("model", model);
    if (requests) params.set("requests", requests);
    if (task) params.set("task", task);
  }

  var iframe = document.createElement("iframe");
  iframe.src =
    origin + "/embed" + (params.toString() ? "?" + params.toString() : "");
  iframe.title = "MeterCheck LLM Cost Audit Calculator";
  iframe.loading = "lazy";
  iframe.style.width = "100%";
  iframe.style.minWidth = "280px";
  iframe.style.height = "520px";
  iframe.style.border = "1px solid #CBD5E1";
  iframe.style.borderRadius = "8px";
  iframe.style.background = "#FFFFFF";
  iframe.style.display = "block";

  container.appendChild(iframe);

  window.addEventListener("message", function (event) {
    if (event.origin !== origin) return;
    if (!event.data || event.data.type !== "metercheck:resize") return;
    var nextHeight = Number(event.data.height);
    if (!Number.isFinite(nextHeight)) return;
    var clamped = Math.min(980, Math.max(380, Math.ceil(nextHeight)));
    iframe.style.height = clamped + "px";
  });
})();
