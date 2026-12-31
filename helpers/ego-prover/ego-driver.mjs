// Sol Software Factory — Real ego-browser Before/After Visual Prover Driver
// Executed inside `ego-browser nodejs` (NOT Playwright).
//
// Pass configuration via:
//   ego-browser nodejs -e "globalThis.__SOL_CONFIG_PATH = '/abs/path/config.json'; await import('/abs/path/to/helpers/ego-prover/ego-driver.mjs');"
// Or inline:
//   ego-browser nodejs -e "globalThis.__SOL_CONFIG = { ... }; await import('/abs/path/to/helpers/ego-prover/ego-driver.mjs');"

const fs = await import("node:fs/promises");
const path = await import("node:path");

function fail(message) {
  throw new Error(`[ego-driver] ${message}`);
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

function emitLine(obj) {
  console.log(JSON.stringify(obj));
}

function clampCoord(val, max) {
  const n = Number(val);
  if (!Number.isFinite(n)) return Math.round(max / 2);
  return Math.max(0, Math.min(Math.round(max), Math.round(n)));
}

async function saveFrame({ base64, framesDir, frameIndex, cursor, stepIndex, totalSteps, mode, framesManifest, emitFrames }) {
  const padded = String(frameIndex).padStart(5, "0");
  const filePath = path.join(framesDir, `frame_${padded}.jpg`);
  const buf = Buffer.from(base64, "base64");
  await fs.writeFile(filePath, buf);
  const ts = Date.now();
  const entry = {
    index: frameIndex,
    filePath,
    byteSize: buf.byteLength,
    stepIndex,
    totalSteps,
    cursor,
    ts,
  };
  framesManifest.push(entry);
  if (emitFrames) {
    emitLine({
      type: "frame",
      mode,
      stepIndex,
      totalSteps,
      cursor,
      jpegBase64: base64,
      filePath,
      ts,
    });
  }
  return entry;
}

async function drainScreencastEvents({
  page,
  framesDir,
  getFrameIndex,
  setFrameIndex,
  cursor,
  stepIndex,
  totalSteps,
  mode,
  framesManifest,
  emitFrames,
  maxFramesPerDrain = 60,
}) {
  let added = 0;
  const events = await page.events();
  if (!Array.isArray(events)) return 0;

  for (const ev of events) {
    if (ev?.method !== "Page.screencastFrame") continue;
    const params = ev.params || {};
    if (params.sessionId !== undefined) {
      try {
        await page.cdp("Page.screencastFrameAck", { sessionId: params.sessionId });
      } catch {
        // Ignore ack error if navigation/teardown closed frame session.
      }
    }
    if (typeof params.data === "string" && params.data.length > 0 && added < maxFramesPerDrain) {
      const nextIdx = getFrameIndex() + 1;
      setFrameIndex(nextIdx);
      await saveFrame({
        base64: params.data,
        framesDir,
        frameIndex: nextIdx,
        cursor,
        stepIndex,
        totalSteps,
        mode,
        framesManifest,
        emitFrames,
      });
      added += 1;
    }
  }
  return added;
}

async function captureRealViewportJpeg(page, quality = 82) {
  const res = await page.cdp("Page.captureScreenshot", {
    format: "jpeg",
    quality,
    captureBeyondViewport: false,
  });
  if (!res || typeof res.data !== "string" || res.data.length === 0) {
    fail("Page.captureScreenshot returned empty image data");
  }
  return res.data;
}

async function resolveElementCenter(page, selector) {
  const box = await page.evaluate((sel) => {
    const el = document.querySelector(sel);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return {
      x: r.left + r.width / 2,
      y: r.top + r.height / 2,
      width: r.width,
      height: r.height,
    };
  }, selector);
  return box;
}

async function main() {
  const cfg = await loadConfig();
  const mode = cfg.mode === "before" || cfg.mode === "after" ? cfg.mode : "after";
  const url = cfg.url;
  if (typeof url !== "string" || url.length === 0) {
    fail("config.url is required");
  }
  const outputDir = cfg.outputDir;
  if (typeof outputDir !== "string" || !path.isAbsolute(outputDir)) {
    fail("config.outputDir must be an absolute path");
  }
  const width = Number(cfg.viewport?.width || 1280);
  const height = Number(cfg.viewport?.height || 800);
  const cursorLabel = typeof cfg.cursorLabel === "string" && cfg.cursorLabel.length > 0
    ? cfg.cursorLabel
    : (mode === "before" ? "Before" : "After");
  const settleMs = Number.isFinite(cfg.settleMs) ? Math.max(0, Number(cfg.settleMs)) : 300;
  const emitFrames = cfg.emitFrames !== false;
  const steps = Array.isArray(cfg.steps) && cfg.steps.length > 0
    ? cfg.steps
    : [
        { action: "wait", ms: 350, label: "Initial load" },
        { action: "scroll", x: Math.round(width / 2), y: Math.round(height / 2), dx: 0, dy: 240, label: "Scroll content" },
        { action: "wait", ms: 250, label: "Settle" },
        { action: "scroll", x: Math.round(width / 2), y: Math.round(height / 2), dx: 0, dy: -240, label: "Return top" },
      ];

  const framesDir = typeof cfg.framesDir === "string" && path.isAbsolute(cfg.framesDir)
    ? cfg.framesDir
    : path.join(outputDir, `frames_${mode}`);
  const screenshotName = typeof cfg.screenshotName === "string" && cfg.screenshotName.length > 0
    ? cfg.screenshotName
    : `screenshot_${mode}.png`;
  const screenshotPath = path.join(outputDir, screenshotName);
  const manifestPath = path.join(framesDir, "manifest.json");

  await fs.mkdir(outputDir, { recursive: true });
  await fs.rm(framesDir, { recursive: true, force: true });
  await fs.mkdir(framesDir, { recursive: true });

  const taskName = `sol-prover-${mode}-${Date.now()}`;
  const task = await createTaskSpace(taskName);
  const page = task.page("p1");

  let frameIndex = 0;
  const getFrameIndex = () => frameIndex;
  const setFrameIndex = (v) => { frameIndex = v; };
  const framesManifest = [];
  let cursor = { x: Math.round(width / 2), y: Math.round(height / 2), label: cursorLabel };
  const startedAt = Date.now();
  let screencastStarted = false;

  try {
    await page.cdp("Emulation.setDeviceMetricsOverride", {
      width,
      height,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await page.cdp("Page.enable");
    await page.cdp("Page.startScreencast", {
      format: "jpeg",
      quality: 84,
      maxWidth: width,
      maxHeight: height,
      everyNthFrame: 1,
    });
    screencastStarted = true;

    await page.goto(url);
    await new Promise((r) => setTimeout(r, settleMs));

    const initialAdded = await drainScreencastEvents({
      page,
      framesDir,
      getFrameIndex,
      setFrameIndex,
      cursor,
      stepIndex: 0,
      totalSteps: steps.length,
      mode,
      framesManifest,
      emitFrames,
    });
    if (initialAdded === 0) {
      const jpeg = await captureRealViewportJpeg(page, 84);
      frameIndex += 1;
      await saveFrame({
        base64: jpeg,
        framesDir,
        frameIndex,
        cursor,
        stepIndex: 0,
        totalSteps: steps.length,
        mode,
        framesManifest,
        emitFrames,
      });
    }

    // Save high-resolution PNG screenshot representing initial loaded state.
    await page.screenshot({ path: screenshotPath });

    for (let i = 0; i < steps.length; i += 1) {
      const step = steps[i] || {};
      const action = String(step.action || "wait");
      const label = typeof step.label === "string" && step.label.length > 0 ? step.label : cursorLabel;
      const stepIdx = i + 1;

      if (action === "wait") {
        cursor = { ...cursor, label };
        const ms = Number.isFinite(step.ms) ? Math.max(0, Number(step.ms)) : 250;
        await new Promise((r) => setTimeout(r, ms));
      } else if (action === "move") {
        const tx = clampCoord(step.x, width);
        const ty = clampCoord(step.y, height);
        cursor = { x: tx, y: ty, label };
        await page.mouse.move(tx, ty);
        await new Promise((r) => setTimeout(r, Number(step.ms || 180)));
      } else if (action === "click") {
        if (typeof step.selector === "string" && step.selector.length > 0) {
          const center = await resolveElementCenter(page, step.selector);
          if (center) {
            cursor = { x: clampCoord(center.x, width), y: clampCoord(center.y, height), label };
          } else {
            cursor = { ...cursor, label };
          }
          await page.click(step.selector);
        } else {
          const tx = clampCoord(step.x, width);
          const ty = clampCoord(step.y, height);
          cursor = { x: tx, y: ty, label };
          await page.mouse.click(tx, ty, { label });
        }
        await new Promise((r) => setTimeout(r, Number(step.ms || 250)));
      } else if (action === "type") {
        cursor = { ...cursor, label };
        if (typeof step.selector === "string" && step.selector.length > 0) {
          const center = await resolveElementCenter(page, step.selector);
          if (center) {
            cursor = { x: clampCoord(center.x, width), y: clampCoord(center.y, height), label };
          }
          await page.click(step.selector);
        }
        await page.keyboard.type(String(step.text || ""));
        await new Promise((r) => setTimeout(r, Number(step.ms || 220)));
      } else if (action === "fill") {
        cursor = { ...cursor, label };
        if (typeof step.selector === "string" && step.selector.length > 0) {
          const center = await resolveElementCenter(page, step.selector);
          if (center) {
            cursor = { x: clampCoord(center.x, width), y: clampCoord(center.y, height), label };
          }
          await page.fill(step.selector, String(step.value ?? step.text ?? ""));
        }
        await new Promise((r) => setTimeout(r, Number(step.ms || 220)));
      } else if (action === "press") {
        cursor = { ...cursor, label };
        await page.keyboard.press(String(step.key || "Enter"));
        await new Promise((r) => setTimeout(r, Number(step.ms || 220)));
      } else if (action === "scroll") {
        const tx = clampCoord(step.x ?? cursor.x, width);
        const ty = clampCoord(step.y ?? cursor.y, height);
        const dx = Number(step.dx || 0);
        const dy = Number(step.dy || 240);
        cursor = { x: tx, y: ty, label };
        await page.mouse.move(tx, ty);
        await page.mouse.wheel(dx, dy, { label });
        await new Promise((r) => setTimeout(r, Number(step.ms || 240)));
      } else if (action === "goto" && typeof step.url === "string") {
        cursor = { ...cursor, label };
        await page.goto(step.url);
        await new Promise((r) => setTimeout(r, Number(step.ms || settleMs)));
      } else {
        fail(`Unsupported step action: ${action}`);
      }

      const added = await drainScreencastEvents({
        page,
        framesDir,
        getFrameIndex,
        setFrameIndex,
        cursor,
        stepIndex: stepIdx,
        totalSteps: steps.length,
        mode,
        framesManifest,
        emitFrames,
      });

      // Guarantee a real captured frame per step even when the page had zero repaints.
      if (added === 0) {
        const jpeg = await captureRealViewportJpeg(page, 84);
        frameIndex += 1;
        await saveFrame({
          base64: jpeg,
          framesDir,
          frameIndex,
          cursor,
          stepIndex: stepIdx,
          totalSteps: steps.length,
          mode,
          framesManifest,
          emitFrames,
        });
      }
    }

    // Save final viewport screenshot if caller wants post-action snapshot.
    if (cfg.screenshotOnEnd) {
      await page.screenshot({ path: screenshotPath });
    }

    if (screencastStarted) {
      await page.cdp("Page.stopScreencast");
      screencastStarted = false;
    }

    const finishedAt = Date.now();
    const manifest = {
      mode,
      url,
      viewport: { width, height },
      frameCount: framesManifest.length,
      framesDir,
      screenshotPath,
      startedAt,
      finishedAt,
      durationMs: Math.max(1000, finishedAt - startedAt),
      frames: framesManifest,
    };
    await fs.writeFile(manifestPath, JSON.stringify(manifest, null, 2), "utf8");

    emitLine({
      type: "done",
      mode,
      url,
      viewport: { width, height },
      frameCount: framesManifest.length,
      framesDir,
      screenshotPath,
      manifestPath,
      durationMs: manifest.durationMs,
    });
  } finally {
    if (screencastStarted) {
      try {
        await page.cdp("Page.stopScreencast");
      } catch {
        // Best-effort stop during teardown.
      }
    }
    await task.finish({ keep: [] });
  }
}

await main();
