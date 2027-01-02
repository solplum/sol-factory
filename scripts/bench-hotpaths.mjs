#!/usr/bin/env node
import { spawn, execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';

const WORKLOADS_DEFAULT = ['http_ws', 'sqlite', 'redline_sm', 'ui_frame'];
const TASK_SPACE_NAME = 'sol-factory-perf-bench';
const SQLITE3_BIN = fs.existsSync('/Users/sol/Library/Android/sdk/platform-tools/sqlite3')
  ? '/Users/sol/Library/Android/sdk/platform-tools/sqlite3'
  : 'sqlite3';

function parseArgs(argv) {
  const opts = {
    mode: 'single',
    rounds: 5,
    scale: 'full',
    only: WORKLOADS_DEFAULT,
    daemonA: null,
    uiA: null,
    daemonB: null,
    uiB: null,
    daemon: null,
    ui: null,
    jsonOut: null,
    keepTaskSpace: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--ab') opts.mode = 'ab';
    else if (a === '--single') opts.mode = 'single';
    else if (a === '--rounds') opts.rounds = Math.max(1, Number(argv[++i]));
    else if (a === '--scale') opts.scale = argv[++i];
    else if (a === '--only') opts.only = argv[++i].split(',').map((s) => s.trim()).filter(Boolean);
    else if (a === '--daemon-a') opts.daemonA = path.resolve(argv[++i]);
    else if (a === '--ui-a') opts.uiA = path.resolve(argv[++i]);
    else if (a === '--daemon-b') opts.daemonB = path.resolve(argv[++i]);
    else if (a === '--ui-b') opts.uiB = path.resolve(argv[++i]);
    else if (a === '--daemon') opts.daemon = path.resolve(argv[++i]);
    else if (a === '--ui') opts.ui = path.resolve(argv[++i]);
    else if (a === '--json-out') opts.jsonOut = path.resolve(argv[++i]);
    else if (a === '--keep-task-space') opts.keepTaskSpace = true;
    else throw new Error(`Unknown argument: ${a}`);
  }
  return opts;
}

function nowMs() {
  return Number(process.hrtime.bigint()) / 1e6;
}

function median(values) {
  if (values.length === 0) return 0;
  const sorted = values.slice().sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function percentile(values, p) {
  if (values.length === 0) return 0;
  const sorted = values.slice().sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[idx];
}

function stats(values) {
  if (values.length === 0) return { median: 0, min: 0, max: 0, values: [] };
  const sorted = values.slice().sort((a, b) => a - b);
  return {
    median: round2(median(sorted)),
    min: round2(sorted[0]),
    max: round2(sorted[sorted.length - 1]),
    values: values.map(round2),
  };
}

function round2(n) {
  return Math.round(n * 100) / 100;
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function readUptime() {
  try {
    return execFileSync('uptime', [], { encoding: 'utf8' }).trim();
  } catch {
    return 'unknown';
  }
}

function createTempDir(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function rmSafe(dir) {
  try {
    fs.rmSync(dir, { recursive: true, force: true });
  } catch {
    // ignore cleanup race
  }
}

async function startDaemon(daemonBin, dataDir, token) {
  const proc = spawn(
    daemonBin,
    ['--host', '127.0.0.1', '--port', '0', '--data-dir', dataDir, '--token-stdin'],
    { stdio: ['pipe', 'pipe', 'pipe'] },
  );
  let stderr = '';
  proc.stderr.on('data', (d) => {
    stderr += d.toString();
  });

  const ready = await new Promise((resolve, reject) => {
    let stdout = '';
    const timer = setTimeout(() => {
      proc.kill('SIGKILL');
      reject(new Error(`Daemon startup timeout. stderr=${stderr}`));
    }, 15_000);

    proc.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
    proc.on('exit', (code, sig) => {
      clearTimeout(timer);
      if (!stdout.includes('\n')) {
        reject(new Error(`Daemon exited early code=${code} sig=${sig} stderr=${stderr}`));
      }
    });
    proc.stdout.on('data', (chunk) => {
      stdout += chunk.toString();
      const nl = stdout.indexOf('\n');
      if (nl !== -1) {
        clearTimeout(timer);
        try {
          resolve(JSON.parse(stdout.slice(0, nl).trim()));
        } catch (err) {
          reject(new Error(`Bad daemon ready line: ${stdout} err=${err.message}`));
        }
      }
    });

    proc.stdin.write(`${token}\n`);
    proc.stdin.end();
  });

  return {
    proc,
    port: ready.port,
    baseUrl: `http://127.0.0.1:${ready.port}`,
    wsUrl: `ws://127.0.0.1:${ready.port}/v1/ws?token=${encodeURIComponent(token)}`,
    stderrRef: () => stderr,
    stop: async () => {
      if (proc.exitCode !== null || proc.killed) return;
      proc.kill('SIGTERM');
      await new Promise((resolve) => {
        const t = setTimeout(() => {
          try { proc.kill('SIGKILL'); } catch {}
          resolve();
        }, 3000);
        proc.once('exit', () => {
          clearTimeout(t);
          resolve();
        });
      });
    },
  };
}

function httpRequest(baseUrl, token, method, reqPath, bodyObj, agent) {
  return new Promise((resolve, reject) => {
    const url = new URL(reqPath, baseUrl);
    const payload = bodyObj !== undefined ? Buffer.from(JSON.stringify(bodyObj)) : null;
    const headers = {
      Authorization: `Bearer ${token}`,
      Connection: agent ? 'keep-alive' : 'close',
    };
    if (payload) {
      headers['Content-Type'] = 'application/json';
      headers['Content-Length'] = String(payload.length);
    }
    const req = http.request(
      {
        hostname: url.hostname,
        port: Number(url.port),
        path: url.pathname + url.search,
        method,
        headers,
        agent: agent ?? false,
        timeout: 30_000,
      },
      (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          const text = Buffer.concat(chunks).toString('utf8');
          resolve({ status: res.statusCode ?? 0, text });
        });
      },
    );
    req.on('error', reject);
    req.on('timeout', () => {
      req.destroy(new Error(`HTTP timeout ${method} ${reqPath}`));
    });
    if (payload) req.write(payload);
    req.end();
  });
}

async function apiJson(baseUrl, token, method, reqPath, bodyObj, agent) {
  const res = await httpRequest(baseUrl, token, method, reqPath, bodyObj, agent);
  if (res.status < 200 || res.status >= 300) {
    throw new Error(`HTTP ${res.status} on ${method} ${reqPath}: ${res.text.slice(0, 300)}`);
  }
  return JSON.parse(res.text);
}

class RawWsClient {
  constructor(port, token) {
    this.port = port;
    this.token = token;
    this.socket = null;
    this.rx = Buffer.alloc(0);
    this.frames = 0;
    this.pongs = 0;
    this.termChunks = 0;
    this.cardEvents = 0;
    this.sentinelSeen = false;
    this.errorCount = 0;
    this.onFrame = null;
  }

  async connect() {
    const key = crypto.randomBytes(16).toString('base64');
    await new Promise((resolve, reject) => {
      const sock = net.createConnection({ host: '127.0.0.1', port: this.port });
      this.socket = sock;
      let upgraded = false;
      sock.once('error', reject);
      sock.on('connect', () => {
        sock.write(
          `GET /v1/ws?token=${encodeURIComponent(this.token)} HTTP/1.1\r\n` +
          `Host: 127.0.0.1:${this.port}\r\n` +
          `Upgrade: websocket\r\n` +
          `Connection: Upgrade\r\n` +
          `Sec-WebSocket-Key: ${key}\r\n` +
          `Sec-WebSocket-Version: 13\r\n\r\n`,
        );
      });
      sock.on('data', (chunk) => {
        this.rx = this.rx.length === 0 ? chunk : Buffer.concat([this.rx, chunk]);
        if (!upgraded) {
          const end = this.rx.indexOf('\r\n\r\n');
          if (end === -1) return;
          const head = this.rx.subarray(0, end).toString('ascii');
          if (!head.startsWith('HTTP/1.1 101')) {
            reject(new Error(`WS upgrade failed: ${head.split('\r\n')[0]}`));
            return;
          }
          upgraded = true;
          this.rx = this.rx.subarray(end + 4);
          this._drainFrames();
          resolve();
          return;
        }
        this._drainFrames();
      });
    });
  }

  _drainFrames() {
    while (this.rx.length >= 2) {
      const b0 = this.rx[0];
      const b1 = this.rx[1];
      const opcode = b0 & 0x0f;
      const masked = (b1 & 0x80) !== 0;
      let len = b1 & 0x7f;
      let off = 2;
      if (len === 126) {
        if (this.rx.length < 4) return;
        len = this.rx.readUInt16BE(2);
        off = 4;
      } else if (len === 127) {
        if (this.rx.length < 10) return;
        len = Number(this.rx.readBigUInt64BE(2));
        off = 10;
      }
      const maskLen = masked ? 4 : 0;
      if (this.rx.length < off + maskLen + len) return;
      let payload = this.rx.subarray(off + maskLen, off + maskLen + len);
      if (masked) {
        const mask = this.rx.subarray(off, off + 4);
        const copy = Buffer.from(payload);
        for (let i = 0; i < copy.length; i++) copy[i] ^= mask[i & 3];
        payload = copy;
      }
      this.rx = this.rx.subarray(off + maskLen + len);
      if (opcode === 1) {
        this.frames += 1;
        const txt = payload.toString('utf8');
        if (txt.includes('"type":"pong"')) this.pongs += 1;
        else if (txt.includes('"type":"computer.terminal_chunk"')) {
          this.termChunks += 1;
          if (txt.includes('X19CRU5DSF9XU19TRU5USU5FTF9f')) {
            this.sentinelSeen = true;
          }
        } else if (txt.includes('"type":"card.')) this.cardEvents += 1;
        this.onFrame?.(txt);
      } else if (opcode === 8) {
        this.close();
        return;
      }
    }
  }

  sendText(text) {
    const payload = Buffer.from(text, 'utf8');
    const len = payload.length;
    let header;
    if (len < 126) {
      header = Buffer.alloc(6);
      header[0] = 0x81;
      header[1] = 0x80 | len;
    } else if (len <= 0xffff) {
      header = Buffer.alloc(8);
      header[0] = 0x81;
      header[1] = 0x80 | 126;
      header.writeUInt16BE(len, 2);
    } else {
      header = Buffer.alloc(14);
      header[0] = 0x81;
      header[1] = 0x80 | 127;
      header.writeBigUInt64BE(BigInt(len), 2);
    }
    const mask = crypto.randomBytes(4);
    mask.copy(header, header.length - 4);
    const maskedPayload = Buffer.allocUnsafe(len);
    for (let i = 0; i < len; i++) maskedPayload[i] = payload[i] ^ mask[i & 3];
    this.socket.write(Buffer.concat([header, maskedPayload]));
  }

  close() {
    if (this.socket && !this.socket.destroyed) {
      this.socket.destroy();
    }
  }
}

async function seedQuickDropCards(baseUrl, token, repoId, factoryId, totalCards) {
  const createdIds = [];
  const batchSize = 100;
  for (let start = 0; start < totalCards; start += batchSize) {
    const count = Math.min(batchSize, totalCards - start);
    const lines = [];
    for (let i = 0; i < count; i++) {
      const n = start + i + 1;
      lines.push(`- Task #${n}: improve event loop dispatch latency for module_${n % 20}`);
    }
    const res = await apiJson(baseUrl, token, 'POST', '/v1/intake/quick-drop', {
      repoId,
      factoryId,
      text: lines.join('\n'),
    });
    for (const c of res.cards) createdIds.push(c.id);
  }
  return createdIds;
}

async function runHttpWsBench(daemonBin, scale) {
  const dataDir = createTempDir('sol-bench-http-');
  const token = crypto.randomBytes(32).toString('hex');
  const daemon = await startDaemon(daemonBin, dataDir, token);
  const agent = new http.Agent({ keepAlive: true, maxSockets: 16 });
  const clients = [];

  try {
    const cardCount = scale === 'small' ? 20 : 500;
    const totalHttp = scale === 'small' ? 160 : 1600;
    const totalWsFrames = scale === 'small' ? 100 : 1000;

    const repo = await apiJson(daemon.baseUrl, token, 'POST', '/v1/repos', {
      name: 'bench-http-repo',
      rootPath: dataDir,
      repoKind: 'web',
    });
    const fac = await apiJson(daemon.baseUrl, token, 'POST', '/v1/factories', {
      repoId: repo.id,
      name: 'HTTP WS Bench Factory',
      goal: 'Benchmark HTTP and WebSocket throughput',
    });
    const cardIds = await seedQuickDropCards(daemon.baseUrl, token, repo.id, fac.id, cardCount);
    const runId = 'run_bench_http_1';

    for (let i = 0; i < 4; i++) {
      const c = new RawWsClient(daemon.port, token);
      await c.connect();
      clients.push(c);
    }
    await sleep(30);

    // Pre-build exact HTTP mix: 40% health, 25% logs, 20% pty-input, 10% patch card, 5% dashboard
    const tasks = [];
    let expectedHttpPty = 0;
    for (let i = 0; i < totalHttp; i++) {
      const bucket = i % 20;
      if (bucket < 8) {
        tasks.push({ m: 'GET', p: '/v1/health' });
      } else if (bucket < 13) {
        tasks.push({ m: 'GET', p: `/v1/runs/${runId}/logs?offset=0&limit=50` });
      } else if (bucket < 17) {
        expectedHttpPty += 1;
        tasks.push({ m: 'POST', p: `/v1/runs/${runId}/pty-input`, b: { data: `http-chunk-${i}\r\n` } });
      } else if (bucket < 19) {
        const cid = cardIds[i % cardIds.length];
        const col = i % 2 === 0 ? 'building' : 'planned';
        tasks.push({ m: 'PATCH', p: `/v1/cards/${cid}`, b: { columnState: col } });
      } else {
        tasks.push({ m: 'GET', p: '/v1/dashboard' });
      }
    }

    const latencies = [];
    let httpOk = 0;
    let errorCount = 0;
    const t0 = nowMs();

    // Launch 16 concurrent HTTP workers
    let cursor = 0;
    const httpWorkers = Array.from({ length: 16 }, async () => {
      while (true) {
        const idx = cursor++;
        if (idx >= tasks.length) break;
        const job = tasks[idx];
        const r0 = nowMs();
        try {
          const res = await httpRequest(daemon.baseUrl, token, job.m, job.p, job.b, agent);
          latencies.push(nowMs() - r0);
          if (res.status === 200) httpOk += 1;
          else errorCount += 1;
        } catch {
          errorCount += 1;
        }
      }
    });

    // Launch WS client frame burst (50% ping, 50% pty.input)
    let expectedWsPty = 0;
    let expectedWsPing = 0;
    for (let i = 0; i < totalWsFrames; i++) {
      const ws = clients[i % clients.length];
      if (i % 2 === 0) {
        expectedWsPing += 1;
        ws.sendText(JSON.stringify({ type: 'ping' }));
      } else {
        expectedWsPty += 1;
        ws.sendText(JSON.stringify({ type: 'pty.input', runId, data: `ws-chunk-${i}\r\n` }));
      }
    }
    await Promise.all(httpWorkers);

    // Send final sentinel via WS pty.input so we know all prior broadcasts drained.
    // base64("__BENCH_WS_SENTINEL__") === "X19CRU5DX1dTX1NFTlRJTkVMX18="
    clients[0].sendText(JSON.stringify({ type: 'pty.input', runId, data: '__BENCH_WS_SENTINEL__' }));
    const totalExpectedTerm = expectedHttpPty + expectedWsPty + 1;

    const drainDeadline = nowMs() + 20_000;
    while (nowMs() < drainDeadline) {
      const allReady = clients.every((c) => c.sentinelSeen && c.termChunks >= totalExpectedTerm);
      if (allReady) break;
      await sleep(5);
    }
    const wallMs = nowMs() - t0;

    // Verify work done: persisted log count matches exact chunks sent
    const logCheck = await apiJson(
      daemon.baseUrl,
      token,
      'GET',
      `/v1/runs/${runId}/logs?offset=${totalExpectedTerm - 1}&limit=5`,
    );
    const totalReceivedWs = clients.reduce((acc, c) => acc + c.frames, 0);
    const totalPongs = clients.reduce((acc, c) => acc + c.pongs, 0);
    const allTermMatch = clients.every((c) => c.termChunks >= totalExpectedTerm && c.sentinelSeen);
    if (!allTermMatch) errorCount += 1;
    if (totalPongs < expectedWsPing) errorCount += 1;
    if (logCheck.nextOffset !== totalExpectedTerm) errorCount += 1;

    return {
      wall_ms: round2(wallMs),
      ops_per_sec: round2(((totalHttp + totalWsFrames) / wallMs) * 1000),
      http_p50_ms: round2(percentile(latencies, 50)),
      http_p95_ms: round2(percentile(latencies, 95)),
      ws_frames_per_sec: round2((totalReceivedWs / wallMs) * 1000),
      errorCount,
      workVerified: {
        httpOk,
        expectedHttp: totalHttp,
        expectedTermChunks: totalExpectedTerm,
        persistedLogOffset: logCheck.nextOffset,
        wsFramesReceived: totalReceivedWs,
        pongsReceived: totalPongs,
        expectedPongs: expectedWsPing,
      },
    };
  } finally {
    for (const c of clients) c.close();
    agent.destroy();
    await daemon.stop();
    rmSafe(dataDir);
  }
}

async function runSqliteBench(daemonBin, scale) {
  const dataDir = createTempDir('sol-bench-sql-');
  const token = crypto.randomBytes(32).toString('hex');
  const daemon = await startDaemon(daemonBin, dataDir, token);
  const agent = new http.Agent({ keepAlive: true, maxSockets: 8 });

  try {
    const qdPerFac = scale === 'small' ? 5 : 100;
    const richCount = scale === 'small' ? 10 : 100;
    const artCount = scale === 'small' ? 10 : 100;
    const ruleCount = scale === 'small' ? 5 : 40;
    const patchCount = scale === 'small' ? 10 : 100;
    const readFactoryCount = scale === 'small' ? 3 : 15;
    const readDashCount = scale === 'small' ? 3 : 15;
    const readBriefCount = scale === 'small' ? 2 : 10;

    let errorCount = 0;
    const dummyArtFile = path.join(dataDir, 'dummy.log');
    fs.writeFileSync(dummyArtFile, 'bench proof log\n');

    const tWrite0 = nowMs();
    const repo1 = await apiJson(daemon.baseUrl, token, 'POST', '/v1/repos', {
      name: 'bench-sql-r1',
      rootPath: dataDir,
      repoKind: 'web',
    }, agent);
    const repo2 = await apiJson(daemon.baseUrl, token, 'POST', '/v1/repos', {
      name: 'bench-sql-r2',
      rootPath: dataDir,
      repoKind: 'cli',
    }, agent);

    const f1 = await apiJson(daemon.baseUrl, token, 'POST', '/v1/factories', {
      repoId: repo1.id, name: 'F1', goal: 'Primary SQLite bench factory',
    }, agent);
    const f2 = await apiJson(daemon.baseUrl, token, 'POST', '/v1/factories', {
      repoId: repo1.id, name: 'F2', goal: 'Secondary SQLite bench factory',
    }, agent);
    const f3 = await apiJson(daemon.baseUrl, token, 'POST', '/v1/factories', {
      repoId: repo2.id, name: 'F3', goal: 'Third SQLite bench factory',
    }, agent);
    const f4 = await apiJson(daemon.baseUrl, token, 'POST', '/v1/factories', {
      repoId: repo2.id, name: 'F4', goal: 'Fourth SQLite bench factory',
    }, agent);

    const f1Cards = [];
    for (const [r, f] of [[repo1, f1], [repo1, f2], [repo2, f3], [repo2, f4]]) {
      const ids = await seedQuickDropCards(daemon.baseUrl, token, r.id, f.id, qdPerFac);
      if (f.id === f1.id) f1Cards.push(...ids);
    }

    for (let i = 0; i < richCount; i++) {
      const deps = i >= 10 && i % 5 === 0 ? [f1Cards[i % f1Cards.length]] : [];
      const card = await apiJson(daemon.baseUrl, token, 'POST', `/v1/factories/${f1.id}/cards`, {
        title: `Rich card ${i + 1}`,
        description: `End-to-end persistence benchmark card #${i + 1} with V2/V3 metadata`,
        leadRestatement: `Add persistence check ${i + 1}`,
        acceptanceCriteria: [`Check ${i + 1} passes`, 'Zero regression'],
        rigorTier: i % 3 === 0 ? 'rigorous' : 'standard',
        isBugFix: false,
        dependsOnCardIds: deps,
      }, agent);
      f1Cards.push(card.id);
    }

    for (let i = 0; i < artCount; i++) {
      await apiJson(daemon.baseUrl, token, 'POST', `/v1/cards/${f1Cards[i % f1Cards.length]}/artifacts`, {
        filePath: dummyArtFile,
        kind: i % 5 === 0 ? 'video_mp4' : 'terminal_log',
        runId: `run_sql_${i}`,
      }, agent);
    }

    for (let i = 0; i < ruleCount; i++) {
      await apiJson(daemon.baseUrl, token, 'POST', `/v1/factories/${f1.id}/lead-message`, {
        text: `SQLite write benchmark lead note #${i}: check index scan coverage on query_${i}`,
      }, agent);
    }

    for (let i = 0; i < patchCount; i++) {
      const col = i % 3 === 0 ? 'needs_you' : i % 3 === 1 ? 'proving' : 'building';
      await apiJson(daemon.baseUrl, token, 'PATCH', `/v1/cards/${f1Cards[i % f1Cards.length]}`, {
        columnState: col,
      }, agent);
    }
    const writeMs = nowMs() - tWrite0;

    // Seed memory_rules rows directly so Read phase hydrates real rules without calling external LLM CLIs.
    await daemon.stop();
    const ruleSql = ['BEGIN;'];
    for (let i = 0; i < ruleCount; i++) {
      const status = i % 3 === 0 ? 'pending' : i % 3 === 1 ? 'active' : 'rejected';
      const verdict = i % 3 === 0 ? 'NEEDS_YOU' : i % 3 === 1 ? 'AUTO_APPLY' : 'REJECT';
      ruleSql.push(
        `INSERT INTO memory_rules (id, repo_id, factory_id, source_card_id, rule_text, target_file, verdict, reason, status, applied_patch, created_at) VALUES ('rule_sql_${i}', '${repo1.id}', '${f1.id}', '${f1Cards[i % f1Cards.length]}', 'Always verify SQLite index usage for query_${i}', 'AGENTS.md', '${verdict}', 'Benchmark rule ${i}', '${status}', NULL, ${Date.now() - i});`,
      );
    }
    ruleSql.push('COMMIT;');
    execFileSync(SQLITE3_BIN, [path.join(dataDir, 'factory.db')], { input: ruleSql.join('\n') });
    const daemon2 = await startDaemon(daemonBin, dataDir, token);

    // Read phase
    const tRead0 = nowMs();
    const facDetailLats = [];
    let lastFactoryDetail = null;
    for (let i = 0; i < readFactoryCount; i++) {
      const r0 = nowMs();
      lastFactoryDetail = await apiJson(
        daemon2.baseUrl, token, 'GET', `/v1/factories/${f1.id}?locale=zh-CN`, undefined, agent,
      );
      facDetailLats.push(nowMs() - r0);
    }
    let lastDash = null;
    for (let i = 0; i < readDashCount; i++) {
      lastDash = await apiJson(daemon2.baseUrl, token, 'GET', '/v1/dashboard', undefined, agent);
    }
    let lastBrief = null;
    for (let i = 0; i < readBriefCount; i++) {
      lastBrief = await apiJson(daemon2.baseUrl, token, 'GET', '/v1/morning-briefing?locale=zh-CN', undefined, agent);
    }
    const readMs = nowMs() - tRead0;
    await daemon2.stop();

    const expectedF1Cards = qdPerFac + richCount;
    const expectedTotalCards = qdPerFac * 4 + richCount;
    const dbBytes = fs.statSync(path.join(dataDir, 'factory.db')).size;
    if (!lastFactoryDetail || lastFactoryDetail.cards.length !== expectedF1Cards) errorCount += 1;
    const sample = lastFactoryDetail?.cards?.[expectedF1Cards - 1];
    if (!sample?.humanSummary?.whatChanged || !sample?.rigorTier) errorCount += 1;
    if (!lastDash || lastDash.factories.length !== 4) errorCount += 1;
    if (!lastBrief || !Array.isArray(lastBrief.pendingRules)) errorCount += 1;
    if (dbBytes <= 0) errorCount += 1;

    return {
      wall_ms: round2(writeMs + readMs),
      write_ms: round2(writeMs),
      read_ms: round2(readMs),
      factory_detail_p50_ms: round2(percentile(facDetailLats, 50)),
      errorCount,
      workVerified: {
        f1Cards: lastFactoryDetail?.cards?.length ?? 0,
        expectedF1Cards,
        expectedTotalCards,
        dbBytes,
        sampleHasHumanSummary: Boolean(sample?.humanSummary?.whatChanged),
        sampleHasRigorTier: Boolean(sample?.rigorTier),
        sampleHasJudge: Boolean(sample?.verifiabilityTier),
      },
    };
  } finally {
    agent.destroy();
    await daemon.stop();
    rmSafe(dataDir);
  }
}

function buildLargeUnifiedDiff(variant, lineCount) {
  const parts = [];
  if (variant === 'clean') {
    parts.push('diff --git a/src/features/report_view.ts b/src/features/report_view.ts');
    parts.push('--- a/src/features/report_view.ts');
    parts.push('+++ b/src/features/report_view.ts');
    parts.push(`@@ -1,1 +1,${lineCount} @@ export function buildReport() {`);
    for (let i = 0; i < lineCount; i++) {
      parts.push(`+export const metric_item_${i} = ${i} * 2 + 1;`);
    }
  } else if (variant === 'path_redline') {
    parts.push('diff --git a/src/auth/login_handler.ts b/src/auth/login_handler.ts');
    parts.push('--- a/src/auth/login_handler.ts');
    parts.push('+++ b/src/auth/login_handler.ts');
    parts.push(`@@ -1,1 +1,${lineCount} @@ export function handleLogin() {`);
    for (let i = 0; i < lineCount; i++) {
      parts.push(`+export const check_step_${i} = ${i} + 3;`);
    }
  } else if (variant === 'content_redline') {
    parts.push('diff --git a/src/features/cleanup_job.ts b/src/features/cleanup_job.ts');
    parts.push('--- a/src/features/cleanup_job.ts');
    parts.push('+++ b/src/features/cleanup_job.ts');
    parts.push(`@@ -1,1 +1,${lineCount} @@ export function cleanup() {`);
    for (let i = 0; i < lineCount; i++) {
      if (i === Math.floor(lineCount * 0.7)) {
        parts.push('+const stmt = "DROP TABLE users_legacy;";');
      } else {
        parts.push(`+export const cleanup_item_${i} = ${i} + 7;`);
      }
    }
  } else {
    parts.push('diff --git a/contracts/public_api.ts b/contracts/public_api.ts');
    parts.push('--- a/contracts/public_api.ts');
    parts.push('+++ b/contracts/public_api.ts');
    parts.push(`@@ -1,${lineCount} +1,1 @@ export interface PublicItem {`);
    for (let i = 0; i < lineCount; i++) {
      if (i === Math.floor(lineCount * 0.4)) {
        parts.push('-export interface RemovedPublicContract { id: string; }');
      } else if (i === Math.floor(lineCount * 0.6)) {
        parts.push('-router.get("/v1/legacy-status", handler);');
      } else {
        parts.push(`+export const compat_line_${i} = ${i};`);
      }
    }
  }
  return parts.join('\n') + '\n';
}

function setupRedlineRepo(baseDir, scale) {
  const repoDir = path.join(baseDir, 'repo');
  fs.mkdirSync(path.join(repoDir, 'src/features'), { recursive: true });
  fs.mkdirSync(path.join(repoDir, 'src/auth'), { recursive: true });
  fs.mkdirSync(path.join(repoDir, 'contracts'), { recursive: true });
  fs.writeFileSync(path.join(repoDir, 'src/features/report_view.ts'), 'export const init = 0;\n');
  fs.writeFileSync(path.join(repoDir, 'src/auth/login_handler.ts'), 'export const init = 0;\n');
  fs.writeFileSync(path.join(repoDir, 'src/features/cleanup_job.ts'), 'export const init = 0;\n');
  fs.writeFileSync(path.join(repoDir, 'contracts/public_api.ts'), 'export interface RemovedPublicContract { id: string; }\n');

  const git = (cwd, args) => execFileSync('git', args, { cwd, encoding: 'utf8' });
  git(repoDir, ['init', '-b', 'main']);
  git(repoDir, ['config', 'user.email', 'bench@local']);
  git(repoDir, ['config', 'user.name', 'Bench']);
  git(repoDir, ['add', '.']);
  git(repoDir, ['commit', '-m', 'init']);

  const linesPerWorktree = scale === 'small' ? 500 : 15_000;
  const variants = [
    { name: 'clean_0', kind: 'clean', file: 'src/features/report_view.ts' },
    { name: 'clean_1', kind: 'clean', file: 'src/features/report_view.ts' },
    { name: 'path_0', kind: 'path_redline', file: 'src/auth/login_handler.ts' },
    { name: 'path_1', kind: 'path_redline', file: 'src/auth/login_handler.ts' },
    { name: 'content_0', kind: 'content_redline', file: 'src/features/cleanup_job.ts' },
    { name: 'content_1', kind: 'content_redline', file: 'src/features/cleanup_job.ts' },
    { name: 'compat_0', kind: 'compat', file: 'contracts/public_api.ts' },
    { name: 'compat_1', kind: 'compat', file: 'contracts/public_api.ts' },
  ];

  const worktrees = [];
  for (const v of variants) {
    const wt = path.join(baseDir, `wt-${v.name}`);
    git(repoDir, ['worktree', 'add', '-b', `br-${v.name}`, wt, 'main']);
    const lines = [];
    if (v.kind === 'compat') {
      lines.push('export const removed = true;');
      // Overwrite existing contract line so diff has a real deletion of export interface
      for (let i = 0; i < linesPerWorktree; i++) {
        lines.push(`export const compat_line_${i} = ${i};`);
      }
    } else if (v.kind === 'content_redline') {
      for (let i = 0; i < linesPerWorktree; i++) {
        if (i === Math.floor(linesPerWorktree * 0.7)) {
          lines.push('const sql = "DROP TABLE users_legacy;";');
        } else {
          lines.push(`export const cleanup_item_${i} = ${i} + 7;`);
        }
      }
    } else {
      for (let i = 0; i < linesPerWorktree; i++) {
        lines.push(`export const val_${i} = ${i} + 1;`);
      }
    }
    fs.writeFileSync(path.join(wt, v.file), lines.join('\n') + '\n');
    worktrees.push({ ...v, path: wt, branch: `br-${v.name}`, lines: linesPerWorktree });
  }
  return { repoDir, worktrees, linesPerWorktree };
}

async function runRedlineSmBench(daemonBin, scale) {
  const dataDir = createTempDir('sol-bench-redline-');
  const gitBase = createTempDir('sol-bench-git-');
  const token = crypto.randomBytes(32).toString('hex');
  const { repoDir, worktrees, linesPerWorktree } = setupRedlineRepo(gitBase, scale);
  const daemon = await startDaemon(daemonBin, dataDir, token);
  const agent = new http.Agent({ keepAlive: true, maxSockets: 4 });

  try {
    const scansPerRun = scale === 'small' ? 8 : 32;
    const repo = await apiJson(daemon.baseUrl, token, 'POST', '/v1/repos', {
      name: 'bench-redline-repo',
      rootPath: repoDir,
      repoKind: 'web',
      protectedBoundary: {
        protectedPaths: ['contracts/public_api.ts'],
        onlineCompatRequired: true,
      },
    }, agent);
    const fac = await apiJson(daemon.baseUrl, token, 'POST', '/v1/factories', {
      repoId: repo.id, name: 'Redline Bench Factory', goal: 'Benchmark diff redline scanning',
    }, agent);

    // Raise size ceilings so clean 15k-line diffs test path/content/compat accuracy honestly.
    await apiJson(daemon.baseUrl, token, 'PUT', '/v1/settings/redlines', {
      maxFiles: 50,
      maxChangedLines: 50_000,
    }, agent);

    const cards = [];
    for (let i = 0; i < scansPerRun; i++) {
      const wt = worktrees[i % worktrees.length];
      const card = await apiJson(daemon.baseUrl, token, 'POST', `/v1/factories/${fac.id}/cards`, {
        title: `Scan card ${i + 1} (${wt.kind})`,
        description: `Static redline scan test for ${wt.name}`,
      }, agent);
      await apiJson(daemon.baseUrl, token, 'PATCH', `/v1/cards/${card.id}`, {
        columnState: 'building',
        sandboxMode: 'git_worktree',
        branchName: wt.branch,
      }, agent);
      // Write worktreePath directly via PATCH without triggering scan yet? Note PATCH triggers scan when worktreePath is set!
      // Attach DiffPatch artifact via HTTP or store worktreePath directly before timed region:
      const patchFile = path.join(dataDir, `patch-${wt.name}.diff`);
      if (!fs.existsSync(patchFile)) {
        fs.writeFileSync(patchFile, buildLargeUnifiedDiff(wt.kind, linesPerWorktree));
      }
      await apiJson(daemon.baseUrl, token, 'POST', `/v1/cards/${card.id}/artifacts`, {
        filePath: patchFile,
        kind: 'diff_patch',
        runId: `run_rl_${i}`,
      }, agent);
      cards.push({ id: card.id, wt });
    }

    // Set worktree_path directly in SQLite so the timed region measures scan-redlines, not PATCH setup.
    await daemon.stop();
    const sqlLines = ['BEGIN;'];
    for (const c of cards) {
      sqlLines.push(`UPDATE cards SET worktree_path='${c.wt.path.replace(/'/g, "''")}', branch_name='${c.wt.branch}' WHERE id='${c.id}';`);
    }
    sqlLines.push('COMMIT;');
    execFileSync(SQLITE3_BIN, [path.join(dataDir, 'factory.db')], { input: sqlLines.join('\n') });
    const daemon2 = await startDaemon(daemonBin, dataDir, token);

    let lowCount = 0;
    let highCount = 0;
    let expectedLow = 0;
    let expectedHigh = 0;
    let errorCount = 0;

    const t0 = nowMs();
    for (const c of cards) {
      const scanned = await apiJson(
        daemon2.baseUrl, token, 'POST', `/v1/cards/${c.id}/scan-redlines`, {}, agent,
      );
      const isClean = c.wt.kind === 'clean';
      if (isClean) expectedLow += 1;
      else expectedHigh += 1;
      if (scanned.riskLevel === 'high_redline') highCount += 1;
      else lowCount += 1;
    }

    // Verify approve-all refuses every single high_redline card.
    const approveRes = await apiJson(
      daemon2.baseUrl, token, 'POST', `/v1/factories/${fac.id}/approve-all`, {}, agent,
    );
    const wallMs = nowMs() - t0;

    const approvedSet = new Set(approveRes.approvedIds ?? []);
    const skippedSet = new Set(approveRes.skippedRedlineIds ?? []);
    let leakedHigh = 0;
    for (const c of cards) {
      if (c.wt.kind !== 'clean' && approvedSet.has(c.id)) leakedHigh += 1;
      if (c.wt.kind !== 'clean' && !skippedSet.has(c.id)) leakedHigh += 1;
    }
    if (leakedHigh > 0) errorCount += 1;
    if (highCount !== expectedHigh || lowCount !== expectedLow) errorCount += 1;

    const totalDiffLines = cards.length * linesPerWorktree;
    await daemon2.stop();

    return {
      wall_ms: round2(wallMs),
      diff_lines_per_sec: round2((totalDiffLines / wallMs) * 1000),
      errorCount,
      workVerified: {
        scans: cards.length,
        totalDiffLines,
        lowCount,
        expectedLow,
        highCount,
        expectedHigh,
        leakedHigh,
        approvedIdsCount: approvedSet.size,
        skippedRedlineCount: skippedSet.size,
      },
    };
  } finally {
    agent.destroy();
    await daemon.stop();
    rmSafe(gitBase);
    rmSafe(dataDir);
  }
}

function startUiStaticServer(uiDistDir, handlers) {
  const mime = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.json': 'application/json',
    '.woff2': 'font/woff2',
  };
  return new Promise((resolve, reject) => {
    const server = http.createServer(async (req, res) => {
      const urlPath = (req.url || '/').split('?')[0];
      if (req.method === 'POST' && handlers[urlPath]) {
        try {
          const result = await handlers[urlPath]();
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify(result ?? { ok: true }));
        } catch (err) {
          res.writeHead(500, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: err.message }));
        }
        return;
      }
      const rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
      const full = path.join(uiDistDir, rel);
      const target = fs.existsSync(full) && fs.statSync(full).isFile()
        ? full
        : path.join(uiDistDir, 'index.html');
      const ext = path.extname(target);
      res.writeHead(200, { 'Content-Type': mime[ext] ?? 'application/octet-stream' });
      fs.createReadStream(target).pipe(res);
    });
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({
        port: addr.port,
        url: `http://127.0.0.1:${addr.port}`,
        close: () => new Promise((r) => server.close(r)),
      });
    });
  });
}

function runEgoNodeScript(jsCode) {
  return new Promise((resolve, reject) => {
    const proc = spawn('ego-browser', ['nodejs'], { stdio: ['pipe', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    proc.stdout.on('data', (d) => { stdout += d.toString(); });
    proc.stderr.on('data', (d) => { stderr += d.toString(); });
    proc.on('error', reject);
    proc.on('exit', (code) => {
      if (code !== 0) {
        reject(new Error(`ego-browser nodejs exited ${code}: ${stderr}\n${stdout}`));
        return;
      }
      resolve(stdout);
    });
    proc.stdin.write(jsCode);
    proc.stdin.end();
  });
}

async function runUiFrameBench(daemonBin, uiDistDir, scale) {
  const dataDir = createTempDir('sol-bench-ui-');
  const token = crypto.randomBytes(32).toString('hex');
  const daemon = await startDaemon(daemonBin, dataDir, token);
  const agent = new http.Agent({ keepAlive: true, maxSockets: 8 });
  let uiServer = null;

  try {
    const cardsPerCol = scale === 'small' ? 4 : 100;
    const totalCards = cardsPerCol * 5;
    const boardMutations = scale === 'small' ? 20 : 120;
    const termChunks = scale === 'small' ? 200 : 2000;
    const termConcurrentPatches = scale === 'small' ? 5 : 30;

    const repo = await apiJson(daemon.baseUrl, token, 'POST', '/v1/repos', {
      name: 'bench-ui-repo',
      rootPath: dataDir,
      repoKind: 'web',
    }, agent);
    const fac = await apiJson(daemon.baseUrl, token, 'POST', '/v1/factories', {
      repoId: repo.id, name: 'UI Frame Bench', goal: 'Benchmark 500-card Kanban & high-freq terminal',
    }, agent);

    const cardIds = await seedQuickDropCards(daemon.baseUrl, token, repo.id, fac.id, totalCards);
    await daemon.stop();

    // Seed exact 100 cards/column + zh-CN titles + 1 active terminal run directly in SQLite.
    const cols = ['planned', 'building', 'proving', 'needs_you', 'merged'];
    const now = Date.now();
    const runId = 'run_bench_ui_term';
    const buildingCardId = cardIds[cardsPerCol];
    const sqlLines = ['BEGIN;'];
    for (let i = 0; i < cardIds.length; i++) {
      const cid = cardIds[i];
      const col = cols[Math.floor(i / cardsPerCol)];
      const risk = col === 'needs_you' && i % 5 === 0 ? 'high_redline' : 'low';
      const titleZh = `性能压测卡片 #${i + 1}：优化核心事件分发路径`;
      sqlLines.push(
        `UPDATE cards SET column_state='${col}', risk_level='${risk}', title_zh='${titleZh}', translation_status='done', rigor_tier='standard', effective_rigor_tier='standard', updated_at=${now - i} WHERE id='${cid}';`,
      );
    }
    sqlLines.push(
      `INSERT INTO agent_runs (id, factory_id, card_id, role_name, engine, model, effort, status, session_ref, pane_kind, activity, started_at, ended_at) VALUES ('${runId}', '${fac.id}', '${buildingCardId}', 'Builder', 'codex', 'gpt-6.3-astra', 'high', 'running', NULL, 'terminal', 'Streaming terminal output', ${now}, NULL);`,
    );
    sqlLines.push('COMMIT;');
    execFileSync(SQLITE3_BIN, [path.join(dataDir, 'factory.db')], { input: sqlLines.join('\n') });

    const daemon2 = await startDaemon(daemonBin, dataDir, token);
    const wsSender = new RawWsClient(daemon2.port, token);
    await wsSender.connect();

    const triggerBoard = async () => {
      const t0 = nowMs();
      for (let i = 0; i < boardMutations; i++) {
        let cid = cardIds[(i * 3) % cardIds.length];
        if (cid === buildingCardId) cid = cardIds[(i * 3 + 1) % cardIds.length];
        const nextCol = cols[(i + 1) % cols.length];
        await apiJson(daemon2.baseUrl, token, 'PATCH', `/v1/cards/${cid}`, {
          columnState: i % 3 === 0 ? nextCol : undefined,
          title: `Task #${i + 1} updated burst`,
        }, agent);
      }
      return { ok: true, count: boardMutations, serverMs: round2(nowMs() - t0) };
    };

    const chunkPayload = '\x1b[32m[build]\x1b[0m compiling module segment with output bytes ' + 'A'.repeat(190) + '\r\n';
    const triggerTerm = async () => {
      const t0 = nowMs();
      const patchPromise = (async () => {
        for (let p = 0; p < termConcurrentPatches; p++) {
          const cid = cardIds[(cardsPerCol * 2 + p) % cardIds.length];
          await apiJson(daemon2.baseUrl, token, 'PATCH', `/v1/cards/${cid}`, {
            title: `Concurrent card update #${p}`,
          }, agent);
        }
      })();
      for (let i = 0; i < termChunks; i++) {
        wsSender.sendText(JSON.stringify({
          type: 'pty.input',
          runId,
          data: `[${i}] ${chunkPayload}`,
        }));
      }
      wsSender.sendText(JSON.stringify({
        type: 'pty.input',
        runId,
        data: '\r\n__BENCH_TERM_DONE_2000__\r\n',
      }));
      await patchPromise;
      return { ok: true, chunks: termChunks, patches: termConcurrentPatches, serverMs: round2(nowMs() - t0) };
    };

    uiServer = await startUiStaticServer(uiDistDir, {
      '/__bench/trigger-board': triggerBoard,
      '/__bench/trigger-term': triggerTerm,
    });

    const uiUrl = `${uiServer.url}/?baseUrl=${encodeURIComponent(daemon2.baseUrl)}&token=${encodeURIComponent(token)}&locale=zh-CN`;

    const egoScript = `
const spaceName = ${JSON.stringify(TASK_SPACE_NAME)};
const uiUrl = ${JSON.stringify(uiUrl)};
const facId = ${JSON.stringify(fac.id)};
const expectedCards = ${totalCards};
const expectedCardId = ${JSON.stringify(buildingCardId)};
const expectedTermSentinel = "__BENCH_TERM_DONE_2000__";
const boardTriggerUrl = ${JSON.stringify(`${uiServer.url}/__bench/trigger-board`)};
const termTriggerUrl = ${JSON.stringify(`${uiServer.url}/__bench/trigger-term`)};

let task;
const spaces = await listTaskSpaces();
if (spaces.some((s) => s.name === spaceName)) {
  task = await useTaskSpace(spaceName);
} else {
  task = await createTaskSpace(spaceName);
}
const page = task.page("p1");
await page.cdp("egoAutomated.disable").catch(() => {});
await page.cdp("Runtime.enable").catch(() => {});
await page.goto(uiUrl);
await page.waitForSelector('[data-testid="rail-board"]', { timeout: 15000 });
await page.click('[data-testid="rail-board"]');
await page.waitForSelector('[data-col-id="building"]', { timeout: 15000 });
await page.waitForTimeout(400);

const boardData = await page.evaluate(async ({ boardTriggerUrl }) => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const statsOf = (deltas, workDeltas) => {
    const pick = (arr, p) => {
      if (arr.length === 0) return 0;
      const idx = Math.min(arr.length - 1, Math.ceil((p / 100) * arr.length) - 1);
      return Math.round(arr[idx] * 100) / 100;
    };
    const sd = deltas.slice(1).sort((a, b) => a - b);
    const sw = workDeltas.slice(1).sort((a, b) => a - b);
    const over833W = sw.length === 0 ? 0 : sw.filter((d) => d > 8.33).length;
    const over1667 = sd.length === 0 ? 0 : sd.filter((d) => d > 18.0).length;
    return {
      p50: pick(sd, 50),
      p95: pick(sd, 95),
      max: sd.length ? Math.round(sd[sd.length - 1] * 100) / 100 : 0,
      over1667Pct: sd.length ? Math.round((over1667 / sd.length) * 10000) / 100 : 0,
      workP50: pick(sw, 50),
      workP95: pick(sw, 95),
      workMax: sw.length ? Math.round(sw[sw.length - 1] * 100) / 100 : 0,
      workOver833Pct: sw.length ? Math.round((over833W / sw.length) * 10000) / 100 : 0,
      count: sd.length,
    };
  };

  window.__benchConsoleErrors = 0;
  window.__benchPageErrors = 0;
  window.addEventListener('error', () => { window.__benchPageErrors += 1; });
  window.addEventListener('unhandledrejection', () => { window.__benchPageErrors += 1; });
  const origErr = console.error;
  console.error = (...args) => { window.__benchConsoleErrors += 1; origErr.apply(console, args); };

  const colEls = [...document.querySelectorAll('[data-col-id]')];
  let totalBadgeCards = 0;
  for (const col of colEls) {
    const header = col.firstElementChild;
    const badges = [...(header?.querySelectorAll('span.tabular-nums') ?? [])];
    if (badges.length > 0) {
      const txt = badges[badges.length - 1].textContent?.trim() ?? '0';
      const n = Number(txt);
      if (!Number.isNaN(n)) totalBadgeCards += n;
    }
  }

  const ch = new MessageChannel();
  const boardDeltas = [];
  const boardWork = [];
  ch.port1.onmessage = (ev) => {
    boardWork.push(performance.now() - ev.data);
  };
  let boardRunning = true;
  let lastT = performance.now();
  const sampleBoard = (t) => {
    if (!boardRunning) return;
    const start = performance.now();
    boardDeltas.push(t - lastT);
    lastT = t;
    ch.port2.postMessage(start);
    requestAnimationFrame(sampleBoard);
  };
  requestAnimationFrame(sampleBoard);

  const scrollers = [...document.querySelectorAll('[data-col-id] .overflow-y-auto')];
  const scrollTask = (async () => {
    for (let step = 0; step < 12; step++) {
      for (const sc of scrollers) {
        sc.scrollTop = (step % 2 === 0 ? 1800 : 200) + step * 50;
      }
      await wait(40);
    }
  })();
  const boardBurst = await fetch(boardTriggerUrl, { method: 'POST' }).then((r) => r.json());
  await scrollTask;
  await wait(200);
  boardRunning = false;
  ch.port1.close();
  ch.port2.close();

  const bCol = document.querySelector('[data-col-id="building"]');
  const scroller = bCol?.querySelector('.overflow-y-auto');
  if (scroller) scroller.scrollTop = 0;
  await wait(120);
  const targetCard = [...(bCol?.querySelectorAll('[data-col-state="building"]') ?? [])]
    .find((el) => el.textContent?.includes('#${cardsPerCol + 1}')) ?? bCol?.querySelector('[data-col-state="building"]');
  if (targetCard) targetCard.click();
  await wait(350);

  return { totalBadgeCards, boardStats: statsOf(boardDeltas, boardWork), boardBurst };
}, { boardTriggerUrl });

await page.waitForSelector('.xterm', { timeout: 10000 }).catch(() => {});

const termData = await page.evaluate(async ({ termTriggerUrl, expectedTermSentinel }) => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const statsOf = (deltas, workDeltas) => {
    const pick = (arr, p) => {
      if (arr.length === 0) return 0;
      const idx = Math.min(arr.length - 1, Math.ceil((p / 100) * arr.length) - 1);
      return Math.round(arr[idx] * 100) / 100;
    };
    const sd = deltas.slice(1).sort((a, b) => a - b);
    const sw = workDeltas.slice(1).sort((a, b) => a - b);
    const over833W = sw.length === 0 ? 0 : sw.filter((d) => d > 8.33).length;
    const over1667 = sd.length === 0 ? 0 : sd.filter((d) => d > 18.0).length;
    return {
      p50: pick(sd, 50),
      p95: pick(sd, 95),
      max: sd.length ? Math.round(sd[sd.length - 1] * 100) / 100 : 0,
      over1667Pct: sd.length ? Math.round((over1667 / sd.length) * 10000) / 100 : 0,
      workP50: pick(sw, 50),
      workP95: pick(sw, 95),
      workMax: sw.length ? Math.round(sw[sw.length - 1] * 100) / 100 : 0,
      workOver833Pct: sw.length ? Math.round((over833W / sw.length) * 10000) / 100 : 0,
      count: sd.length,
    };
  };

  const hasXterm = Boolean(document.querySelector('.xterm'));
  const ch = new MessageChannel();
  const termDeltas = [];
  const termWork = [];
  ch.port1.onmessage = (ev) => {
    termWork.push(performance.now() - ev.data);
  };
  let termRunning = true;
  let lastTermT = performance.now();
  const sampleTerm = (t) => {
    if (!termRunning) return;
    const start = performance.now();
    termDeltas.push(t - lastTermT);
    lastTermT = t;
    ch.port2.postMessage(start);
    requestAnimationFrame(sampleTerm);
  };
  requestAnimationFrame(sampleTerm);

  const tStream0 = performance.now();
  const termBurst = await fetch(termTriggerUrl, { method: 'POST' }).then((r) => r.json());
  let sentinelFound = false;
  const sDeadline = performance.now() + 12000;
  while (performance.now() < sDeadline) {
    const xtermText = document.querySelector('.xterm')?.textContent ?? '';
    if (xtermText.includes(expectedTermSentinel)) {
      sentinelFound = true;
      break;
    }
    await wait(16);
  }
  const streamWallMs = performance.now() - tStream0;
  await wait(80);
  termRunning = false;
  ch.port1.close();
  ch.port2.close();

  return {
    hasXterm,
    sentinelFound,
    termStats: statsOf(termDeltas, termWork),
    streamWallMs: Math.round(streamWallMs * 100) / 100,
    termBurst,
    consoleErrors: window.__benchConsoleErrors ?? 0,
    pageErrors: window.__benchPageErrors ?? 0,
  };
}, { termTriggerUrl, expectedTermSentinel });

const result = { ...boardData, ...termData };
console.log("__BENCH_JSON__" + JSON.stringify(result));
`;

    const stdout = await runEgoNodeScript(egoScript);
    const marker = '__BENCH_JSON__';
    const idx = stdout.indexOf(marker);
    if (idx === -1) {
      throw new Error(`Missing __BENCH_JSON__ marker from ego-browser stdout:\n${stdout}`);
    }
    const line = stdout.slice(idx + marker.length).split('\n')[0].trim();
    const data = JSON.parse(line);

    let errorCount = 0;
    if (data.totalBadgeCards !== totalCards) errorCount += 1;
    if (!data.hasXterm) errorCount += 1;
    if (!data.sentinelFound) errorCount += 1;
    if ((data.consoleErrors ?? 0) > 0 || (data.pageErrors ?? 0) > 0) errorCount += 1;

    wsSender.close();
    await daemon2.stop();

    return {
      board_p50_ms: data.boardStats.p50,
      board_p95_ms: data.boardStats.p95,
      board_max_ms: data.boardStats.max,
      board_over_16_67ms_pct: data.boardStats.over1667Pct,
      board_work_p50_ms: data.boardStats.workP50,
      board_work_p95_ms: data.boardStats.workP95,
      board_work_over_8_33ms_pct: data.boardStats.workOver833Pct,
      term_p50_ms: data.termStats.p50,
      term_p95_ms: data.termStats.p95,
      term_max_ms: data.termStats.max,
      term_over_16_67ms_pct: data.termStats.over1667Pct,
      term_work_p50_ms: data.termStats.workP50,
      term_work_p95_ms: data.termStats.workP95,
      term_work_over_8_33ms_pct: data.termStats.workOver833Pct,
      over_8_33ms_pct: round2(Math.max(data.boardStats.workOver833Pct, data.termStats.workOver833Pct)),
      stream_wall_ms: data.streamWallMs,
      errorCount,
      workVerified: {
        totalBadgeCards: data.totalBadgeCards,
        expectedCards: totalCards,
        hasXterm: data.hasXterm,
        sentinelFound: data.sentinelFound,
        consoleErrors: data.consoleErrors ?? 0,
        pageErrors: data.pageErrors ?? 0,
        boardFrames: data.boardStats.count,
        termFrames: data.termStats.count,
      },
    };
  } finally {
    if (uiServer) await uiServer.close();
    agent.destroy();
    await daemon.stop();
    rmSafe(dataDir);
  }
}

async function finishEgoTaskSpace() {
  try {
    await runEgoNodeScript(`
const spaces = await listTaskSpaces();
if (spaces.some((s) => s.name === ${JSON.stringify(TASK_SPACE_NAME)})) {
  const task = await useTaskSpace(${JSON.stringify(TASK_SPACE_NAME)});
  await task.finish({ keep: [] });
}
console.log("closed");
`);
  } catch {
    // ignore if never opened
  }
}

async function runOneSide(label, daemonBin, uiDistDir, opts) {
  const out = { label, ts: new Date().toISOString() };
  if (opts.only.includes('http_ws')) {
    out.http_ws = await runHttpWsBench(daemonBin, opts.scale);
    console.error(`[bench]   ${label} http_ws: ${out.http_ws.wall_ms}ms ops/s=${out.http_ws.ops_per_sec} err=${out.http_ws.errorCount}`);
  }
  if (opts.only.includes('sqlite')) {
    out.sqlite = await runSqliteBench(daemonBin, opts.scale);
    console.error(`[bench]   ${label} sqlite: ${out.sqlite.wall_ms}ms w=${out.sqlite.write_ms} r=${out.sqlite.read_ms} err=${out.sqlite.errorCount}`);
  }
  if (opts.only.includes('redline_sm')) {
    out.redline_sm = await runRedlineSmBench(daemonBin, opts.scale);
    console.error(`[bench]   ${label} redline_sm: ${out.redline_sm.wall_ms}ms lines/s=${out.redline_sm.diff_lines_per_sec} err=${out.redline_sm.errorCount}`);
  }
  if (opts.only.includes('ui_frame')) {
    out.ui_frame = await runUiFrameBench(daemonBin, uiDistDir, opts.scale);
    console.error(`[bench]   ${label} ui_frame: boardWorkP95=${out.ui_frame.board_work_p95_ms}ms termWorkP95=${out.ui_frame.term_work_p95_ms}ms boardP95=${out.ui_frame.board_p95_ms}ms termP95=${out.ui_frame.term_p95_ms}ms stream=${out.ui_frame.stream_wall_ms}ms err=${out.ui_frame.errorCount}`);
  }
  return out;
}

function summarizeRuns(runs) {
  const summary = { count: runs.length, totalErrors: 0 };
  const keys = {
    http_ws: ['wall_ms', 'ops_per_sec', 'http_p50_ms', 'http_p95_ms', 'ws_frames_per_sec', 'errorCount'],
    sqlite: ['wall_ms', 'write_ms', 'read_ms', 'factory_detail_p50_ms', 'errorCount'],
    redline_sm: ['wall_ms', 'diff_lines_per_sec', 'errorCount'],
    ui_frame: [
      'board_p50_ms', 'board_p95_ms', 'board_over_16_67ms_pct',
      'board_work_p50_ms', 'board_work_p95_ms', 'board_work_over_8_33ms_pct',
      'term_p50_ms', 'term_p95_ms', 'term_over_16_67ms_pct',
      'term_work_p50_ms', 'term_work_p95_ms', 'term_work_over_8_33ms_pct',
      'over_8_33ms_pct', 'stream_wall_ms', 'errorCount',
    ],
  };
  for (const [wl, fields] of Object.entries(keys)) {
    const present = runs.map((r) => r[wl]).filter(Boolean);
    if (present.length === 0) continue;
    summary[wl] = {};
    for (const f of fields) {
      summary[wl][f] = stats(present.map((p) => p[f]));
      if (f === 'errorCount') {
        summary.totalErrors += present.reduce((a, p) => a + p[f], 0);
      }
    }
    summary[wl].lastWorkVerified = present[present.length - 1].workVerified;
  }
  return summary;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const meta = {
    uptime: readUptime(),
    cpus: os.cpus().length,
    cpuModel: os.cpus()[0]?.model ?? 'unknown',
    nodeVersion: process.version,
    scale: opts.scale,
    rounds: opts.rounds,
    only: opts.only,
    mode: opts.mode,
  };

  let output;
  try {
    if (opts.mode === 'single') {
      if (!opts.daemon || !opts.ui) {
        throw new Error('--single requires --daemon and --ui');
      }
      const runs = [];
      for (let r = 0; r < opts.rounds; r++) {
        console.error(`[bench] round ${r + 1}/${opts.rounds} single...`);
        runs.push(await runOneSide('single', opts.daemon, opts.ui, opts));
      }
      output = { meta, summary: summarizeRuns(runs), runs };
    } else {
      if (!opts.daemonA || !opts.uiA || !opts.daemonB || !opts.uiB) {
        throw new Error('--ab requires --daemon-a --ui-a --daemon-b --ui-b');
      }
      const runsA = [];
      const runsB = [];
      for (let r = 0; r < opts.rounds; r++) {
        console.error(`[bench] round ${r + 1}/${opts.rounds} side A...`);
        runsA.push(await runOneSide('A', opts.daemonA, opts.uiA, opts));
        console.error(`[bench] round ${r + 1}/${opts.rounds} side B...`);
        runsB.push(await runOneSide('B', opts.daemonB, opts.uiB, opts));
      }
      const sumA = summarizeRuns(runsA);
      const sumB = summarizeRuns(runsB);
      output = { meta, A: sumA, B: sumB, runsA, runsB };
    }
  } finally {
    if (opts.only.includes('ui_frame') && !opts.keepTaskSpace) {
      await finishEgoTaskSpace();
    }
  }

  const json = JSON.stringify(output, null, 2);
  if (opts.jsonOut) {
    fs.mkdirSync(path.dirname(opts.jsonOut), { recursive: true });
    fs.writeFileSync(opts.jsonOut, json + '\n');
  }
  console.log(json);
}

main().catch((err) => {
  console.error('[bench] FATAL:', err);
  process.exit(1);
});
