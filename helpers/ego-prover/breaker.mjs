// Sol Software Factory — Adversarial Breaker driven by ego-browser v2.3.1
// Captures console.error, uncaught page errors, failed network requests, and runs:
//   1. rapid reload stress check
//   2. double-click interaction check
//   3. empty state / DOM sanity check
//   4. viewport resize overflow check
// Outputs structured BreakerReport JSON matching contracts/types.ts.

const fs = await import("node:fs/promises");
const path = await import("node:path");

function fail(message) {
  throw new Error(`[breaker] ${message}`);
}

async function loadConfig() {
  if (globalThis.__SOL_CONFIG && typeof globalThis.__SOL_CONFIG === "object") {
    return globalThis.__SOL_CONFIG;
  }
  const configPath = globalThis.__SOL_CONFIG_PATH;
  if (typeof configPath === "string" && configPath.length > 0) {
    const raw = await fs.readFile(configPath, "utf8");
    return JSON.parse(raw);
  }
  fail("Missing config: set globalThis.__SOL_CONFIG_PATH or globalThis.__SOL_CONFIG");
}

function formatRemoteArg(arg) {
  if (!arg) return "";
  if (typeof arg.value === "string") return arg.value;
  if (arg.value !== undefined) {
    try {
      return JSON.stringify(arg.value);
    } catch {
      return String(arg.value);
    }
  }
  if (typeof arg.description === "string") return arg.description;
  return String(arg.type || "unknown");
}

function collectTelemetry(events, consoleErrors, pageErrors, failedRequests, requestUrls) {
  if (!Array.isArray(events)) return;
  for (const ev of events) {
    const method = ev?.method;
    const params = ev?.params || {};
    if (method === "Network.requestWillBeSent") {
      if (params.requestId && params.request?.url) {
        requestUrls.set(params.requestId, params.request.url);
      }
    } else if (method === "Runtime.consoleAPICalled") {
      if (params.type === "error") {
        const msg = Array.isArray(params.args)
          ? params.args.map(formatRemoteArg).join(" ").trim()
          : "console.error";
        if (msg.length > 0) consoleErrors.push(msg);
      }
    } else if (method === "Runtime.exceptionThrown") {
      const details = params.exceptionDetails || {};
      const desc = details.exception?.description || details.text || "Uncaught exception";
      pageErrors.push(String(desc));
    } else if (method === "Network.responseReceived") {
      const status = Number(params.response?.status || 0);
      const reqUrl = params.response?.url || requestUrls.get(params.requestId) || "unknown";
      if (status >= 400) {
        failedRequests.push(`HTTP ${status} ${reqUrl}`);
      }
    } else if (method === "Network.loadingFailed") {
      const reqUrl = requestUrls.get(params.requestId) || "unknown";
      const errorText = params.errorText || "loadingFailed";
      if (errorText !== "net::ERR_ABORTED") {
        failedRequests.push(`ERR ${errorText} ${reqUrl}`);
      }
    }
  }
}

async function main() {
  const cfg = await loadConfig();
  const url = cfg.url;
  if (typeof url !== "string" || url.length === 0) {
    fail("config.url is required");
  }
  const outputPath = typeof cfg.outputPath === "string" && path.isAbsolute(cfg.outputPath)
    ? cfg.outputPath
    : null;
  const targetSelector = typeof cfg.targetSelector === "string" && cfg.targetSelector.length > 0
    ? cfg.targetSelector
    : null;

  const task = await createTaskSpace(`sol-breaker-${Date.now()}`);
  const page = task.page("p1");

  const consoleErrors = [];
  const pageErrors = [];
  const failedRequests = [];
  const requestUrls = new Map();
  const checks = [];

  try {
    // Per ego-browser v2.3.1 guide: disable stealth suppression before Runtime.enable
    // so console.error and uncaught exception events are delivered via CDP.
    await page.cdp("egoAutomated.disable");
    await page.cdp("Runtime.enable");
    await page.cdp("Network.enable");
    await page.cdp("Page.enable");

    await page.cdp("Emulation.setDeviceMetricsOverride", {
      width: Number(cfg.viewport?.width || 1280),
      height: Number(cfg.viewport?.height || 800),
      deviceScaleFactor: 1,
      mobile: false,
    });

    await page.goto(url);
    await new Promise((r) => setTimeout(r, 350));
    collectTelemetry(await page.events(), consoleErrors, pageErrors, failedRequests, requestUrls);

    // Check 1: Initial DOM / empty-state sanity
    const domCheck = await page.evaluate(() => {
      const body = document.body;
      const text = body ? (body.innerText || "").trim() : "";
      const buttons = document.querySelectorAll("button, [role='button'], a[href]").length;
      const inputs = document.querySelectorAll("input, textarea, select").length;
      return {
        hasBody: Boolean(body),
        textLength: text.length,
        elementCount: document.querySelectorAll("*").length,
        buttons,
        inputs,
        title: document.title || "",
      };
    });
    if (!domCheck.hasBody || domCheck.elementCount < 2) {
      checks.push({
        check: "empty_state",
        status: "fail",
        detail: `DOM looks empty or broken (elements=${domCheck.elementCount}, textLen=${domCheck.textLength})`,
      });
    } else if (domCheck.textLength === 0) {
      checks.push({
        check: "empty_state",
        status: "warn",
        detail: `Page rendered ${domCheck.elementCount} elements with zero visible text`,
      });
    } else {
      checks.push({
        check: "empty_state",
        status: "pass",
        detail: `Rendered ${domCheck.elementCount} elements, ${domCheck.textLength} chars text, ${domCheck.buttons} interactive controls`,
      });
    }

    // Check 2: Rapid reload resilience (2 fast reloads)
    const beforeReloadErrs = consoleErrors.length + pageErrors.length;
    await page.reload();
    await new Promise((r) => setTimeout(r, 120));
    await page.reload();
    await new Promise((r) => setTimeout(r, 350));
    collectTelemetry(await page.events(), consoleErrors, pageErrors, failedRequests, requestUrls);
    const reloadDelta = (consoleErrors.length + pageErrors.length) - beforeReloadErrs;
    const afterReloadText = await page.evaluate(() => ((document.body && document.body.innerText) || "").trim().length);
    checks.push({
      check: "rapid_reload",
      status: reloadDelta > 0 || afterReloadText === 0 ? "fail" : "pass",
      detail: reloadDelta > 0
        ? `Rapid reload triggered ${reloadDelta} new console/page error(s)`
        : (afterReloadText === 0 ? "Rapid reload resulted in empty body text" : `Survived 2 rapid reloads cleanly (textLen=${afterReloadText})`),
    });

    // Check 3: Double-click idempotency / crash resistance
    const beforeDblErrs = consoleErrors.length + pageErrors.length;
    const dblTarget = await page.evaluate((preferredSelector) => {
      const sel = preferredSelector || "button:not([disabled]), [role='button']";
      const el = document.querySelector(sel);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) return null;
      return {
        tag: el.tagName.toLowerCase(),
        label: (el.textContent || "").trim().slice(0, 40),
        x: r.left + r.width / 2,
        y: r.top + r.height / 2,
      };
    }, targetSelector);

    if (dblTarget) {
      await page.mouse.click(dblTarget.x, dblTarget.y, { label: "breaker dblclick 1" });
      await new Promise((r) => setTimeout(r, 40));
      await page.mouse.click(dblTarget.x, dblTarget.y, { label: "breaker dblclick 2" });
      await new Promise((r) => setTimeout(r, 250));
      collectTelemetry(await page.events(), consoleErrors, pageErrors, failedRequests, requestUrls);
      const dblDelta = (consoleErrors.length + pageErrors.length) - beforeDblErrs;
      checks.push({
        check: "double_click",
        status: dblDelta > 0 ? "fail" : "pass",
        detail: dblDelta > 0
          ? `Double-click on <${dblTarget.tag}> "${dblTarget.label}" produced ${dblDelta} error(s)`
          : `Double-click on <${dblTarget.tag}> "${dblTarget.label}" completed without errors`,
      });
    } else {
      checks.push({
        check: "double_click",
        status: "pass",
        detail: "No enabled button found to double-click (static/non-interactive page)",
      });
    }

    // Check 4: Viewport resize sweep (narrow 768x640, desktop 1440x900, wide 1920x1080)
    const resizeIssues = [];
    const viewports = [
      { width: 768, height: 640 },
      { width: 1440, height: 900 },
      { width: 1920, height: 1080 },
    ];
    for (const vp of viewports) {
      await page.cdp("Emulation.setDeviceMetricsOverride", {
        width: vp.width,
        height: vp.height,
        deviceScaleFactor: 1,
        mobile: false,
      });
      await new Promise((r) => setTimeout(r, 150));
      const metrics = await page.evaluate(() => ({
        innerWidth: window.innerWidth,
        scrollWidth: document.documentElement.scrollWidth,
        overflowX: document.documentElement.scrollWidth - window.innerWidth,
      }));
      if (metrics.overflowX > 48) {
        resizeIssues.push(`${vp.width}x${vp.height} overflowX=${metrics.overflowX}px`);
      }
    }
    collectTelemetry(await page.events(), consoleErrors, pageErrors, failedRequests, requestUrls);
    checks.push({
      check: "viewport_resize",
      status: resizeIssues.length > 0 ? "warn" : "pass",
      detail: resizeIssues.length > 0
        ? `Horizontal overflow detected: ${resizeIssues.join(", ")}`
        : "Tested 768x640, 1440x900, 1920x1080 with no major horizontal overflow",
    });

    const hasHardFailCheck = checks.some((c) => c.status === "fail");
    const passed = !hasHardFailCheck && consoleErrors.length === 0 && pageErrors.length === 0 && failedRequests.length === 0;

    const report = {
      url,
      consoleErrors,
      pageErrors,
      failedRequests,
      checks,
      passed,
      capturedAt: Date.now(),
    };

    if (outputPath) {
      await fs.mkdir(path.dirname(outputPath), { recursive: true });
      await fs.writeFile(outputPath, JSON.stringify(report, null, 2), "utf8");
    }

    console.log(JSON.stringify(report));
  } finally {
    await task.finish({ keep: [] });
  }
}

await main();
