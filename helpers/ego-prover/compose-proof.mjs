// Sol Software Factory — Real H.264 Proof Video Composer (via /opt/homebrew/bin/ffmpeg)
// Produces macOS WKWebView VideoToolbox-compatible MP4s:
//   -c:v libx264 -pix_fmt yuv420p -movflags +faststart
// Supports:
//   - single clip from frames directory (before.mp4 / after.mp4)
//   - side-by-side captioned comparison proof.mp4 combining before + after

import { execFile } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);
const FFMPEG = process.env.FFMPEG_BIN || "/opt/homebrew/bin/ffmpeg";
const FFPROBE = process.env.FFPROBE_BIN || "/opt/homebrew/bin/ffprobe";

async function runFfmpeg(args) {
  try {
    await execFileAsync(FFMPEG, args, { maxBuffer: 16 * 1024 * 1024 });
  } catch (err) {
    const stderr = err && err.stderr ? String(err.stderr).slice(-2000) : "";
    throw new Error(`ffmpeg failed: ${err.message}\n${stderr}`);
  }
}

async function listSortedFrames(framesDir) {
  const entries = await fs.readdir(framesDir);
  return entries
    .filter((f) => /^frame_\d+\.jpg$/i.test(f))
    .sort()
    .map((f) => path.join(framesDir, f));
}

function escapeConcatPath(p) {
  return p.replace(/'/g, "'\\''");
}

async function buildConcatList(framesDir, totalDurationMs) {
  const files = await listSortedFrames(framesDir);
  if (files.length === 0) {
    throw new Error(`No frame_*.jpg files found in ${framesDir}`);
  }
  const targetSec = Math.max(2.0, Number(totalDurationMs || 2500) / 1000);
  const perFrameSec = Math.max(0.2, Math.min(1.5, targetSec / files.length));
  const lines = [];
  for (const f of files) {
    lines.push(`file '${escapeConcatPath(f)}'`);
    lines.push(`duration ${perFrameSec.toFixed(3)}`);
  }
  // ffmpeg concat demuxer requires repeating the final file without duration.
  lines.push(`file '${escapeConcatPath(files[files.length - 1])}'`);
  const listPath = path.join(framesDir, "concat.txt");
  await fs.writeFile(listPath, lines.join("\n") + "\n", "utf8");
  return listPath;
}

export async function encodeFramesToMp4({ framesDir, outputPath, durationMs = 2500, width = 1280, height = 800, accentHex = "" }) {
  const listPath = await buildConcatList(framesDir, durationMs);
  await fs.mkdir(path.dirname(outputPath), { recursive: true });
  const w = Math.floor(width / 2) * 2;
  const h = Math.floor(height / 2) * 2;
  const accentBar = accentHex
    ? `,drawbox=x=0:y=0:w=iw:h=4:color=${accentHex}@1.0:t=fill`
    : "";
  const vf = `scale=${w}:${h}:force_original_aspect_ratio=decrease:in_range=full:out_range=tv,pad=${w}:${h}:(ow-iw)/2:(oh-ih)/2:color=0x0b0b0d,fps=24,format=yuv420p${accentBar}`;
  await runFfmpeg([
    "-y",
    "-f", "concat",
    "-safe", "0",
    "-i", listPath,
    "-vf", vf,
    "-c:v", "libx264",
    "-preset", "fast",
    "-crf", "22",
    "-color_range", "tv",
    "-pix_fmt", "yuv420p",
    "-movflags", "+faststart",
    outputPath,
  ]);
  return outputPath;
}

export async function composeSideBySideProof({ beforeMp4, afterMp4, outputPath, panelWidth = 640, panelHeight = 400 }) {
  await fs.mkdir(path.dirname(outputPath), { recursive: true });
  const w = Math.floor(panelWidth / 2) * 2;
  const h = Math.floor(panelHeight / 2) * 2;
  const filter = [
    `[0:v]scale=${w}:${h}:force_original_aspect_ratio=decrease:in_range=full:out_range=tv,pad=${w}:${h}:(ow-iw)/2:(oh-ih)/2:color=0x0b0b0d,fps=24,setsar=1,drawbox=x=0:y=0:w=iw:h=4:color=0x6b7280@1.0:t=fill[left]`,
    `[1:v]scale=${w}:${h}:force_original_aspect_ratio=decrease:in_range=full:out_range=tv,pad=${w}:${h}:(ow-iw)/2:(oh-ih)/2:color=0x0b0b0d,fps=24,setsar=1,drawbox=x=0:y=0:w=iw:h=4:color=0x22c55e@1.0:t=fill[right]`,
    `[left][right]hstack=inputs=2:shortest=0,drawbox=x=iw/2-1:y=0:w=2:h=ih:color=0x27272a@1.0:t=fill,format=yuv420p[out]`,
  ].join(";");
  await runFfmpeg([
    "-y",
    "-i", beforeMp4,
    "-i", afterMp4,
    "-filter_complex", filter,
    "-map", "[out]",
    "-c:v", "libx264",
    "-preset", "fast",
    "-crf", "22",
    "-color_range", "tv",
    "-pix_fmt", "yuv420p",
    "-movflags", "+faststart",
    outputPath,
  ]);
  return outputPath;
}

export async function probeVideo(filePath) {
  const { stdout } = await execFileAsync(FFPROBE, [
    "-v", "error",
    "-select_streams", "v:0",
    "-show_entries", "stream=codec_name,pix_fmt,width,height,duration",
    "-of", "json",
    filePath,
  ]);
  return JSON.parse(stdout);
}

// CLI entry: node compose-proof.mjs <config.json>
if (import.meta.url === `file://${process.argv[1]}`) {
  const configPath = process.argv[2];
  if (!configPath) {
    throw new Error("Usage: node compose-proof.mjs <config.json>");
  }
  const cfg = JSON.parse(await fs.readFile(configPath, "utf8"));
  const beforeFrames = cfg.beforeFramesDir;
  const afterFrames = cfg.afterFramesDir;
  const outputDir = cfg.outputDir;
  await fs.mkdir(outputDir, { recursive: true });

  const beforeMp4 = path.join(outputDir, "before.mp4");
  const afterMp4 = path.join(outputDir, "after.mp4");
  const proofMp4 = path.join(outputDir, "proof.mp4");

  await encodeFramesToMp4({
    framesDir: beforeFrames,
    outputPath: beforeMp4,
    durationMs: cfg.beforeDurationMs || 2500,
    width: cfg.width || 1280,
    height: cfg.height || 800,
    accentHex: cfg.beforeAccentHex || "0x6b7280",
  });
  await encodeFramesToMp4({
    framesDir: afterFrames,
    outputPath: afterMp4,
    durationMs: cfg.afterDurationMs || 2500,
    width: cfg.width || 1280,
    height: cfg.height || 800,
    accentHex: cfg.afterAccentHex || "0x22c55e",
  });
  await composeSideBySideProof({
    beforeMp4,
    afterMp4,
    outputPath: proofMp4,
    panelWidth: Math.floor((cfg.width || 1280) / 2),
    panelHeight: Math.floor((cfg.height || 800) / 2),
  });

  const beforeProbe = await probeVideo(beforeMp4);
  const afterProbe = await probeVideo(afterMp4);
  const proofProbe = await probeVideo(proofMp4);
  console.log(JSON.stringify({
    ok: true,
    beforeMp4,
    afterMp4,
    proofMp4,
    beforeProbe,
    afterProbe,
    proofProbe,
  }));
}
