#!/usr/bin/env node
import { createHash, randomBytes } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import net from "node:net";
import { dirname } from "node:path";
import tls from "node:tls";

const args = parseArgs(process.argv.slice(2));
const port = Number(args.port || 9222);
const label = String(args.label || "custom");
const durationMs = Number(args["duration-ms"] || 30000);
const out = String(args.out || "/tmp/codex-low-gpu-audit.json");
const targetFilter = String(args.target || "app://-/index.html");
const connectTimeoutMs = Number(args["connect-timeout-ms"] || 5000);
const commandTimeoutMs = Number(args["command-timeout-ms"] || 5000);
const includePageMetadata = args["include-page-metadata"] === true || args["include-page-metadata"] === "true";

if (!Number.isFinite(port) || port <= 0) {
  fail("--port must be a positive number");
}
if (!Number.isFinite(durationMs) || durationMs <= 0) {
  fail("--duration-ms must be a positive number");
}
if (!Number.isFinite(connectTimeoutMs) || connectTimeoutMs <= 0) {
  fail("--connect-timeout-ms must be a positive number");
}
if (!Number.isFinite(commandTimeoutMs) || commandTimeoutMs <= 0) {
  fail("--command-timeout-ms must be a positive number");
}

try {
  await runAudit();
} catch (error) {
  fail(error?.message || String(error));
}

async function runAudit() {
  const targets = await fetchJson(`http://localhost:${port}/json`, connectTimeoutMs);
  const page = selectTarget(targets, targetFilter);
  if (!page?.webSocketDebuggerUrl) {
    fail(`Matched Codex target has no webSocketDebuggerUrl on port ${port}`);
  }

  const client = await connectCdp(page.webSocketDebuggerUrl, { connectTimeoutMs, commandTimeoutMs });
  try {
    await client.send("Runtime.enable");
    const expression = `(${pageAuditSource.toString()})(${JSON.stringify({
      label,
      durationMs,
      includePageMetadata,
    })})`;
    const result = await client.send(
      "Runtime.evaluate",
      {
        expression,
        awaitPromise: true,
        returnByValue: true,
      },
      durationMs + commandTimeoutMs + 1500
    );

    if (result.result?.exceptionDetails) {
      fail(`CDP Runtime.evaluate failed: ${result.result.exceptionDetails.text || "unknown exception"}`);
    }

    const value = result.result?.result?.value;
    if (!value || typeof value !== "object") {
      fail("CDP audit returned no JSON object");
    }

    value.cdpTarget = {
      id: page.id || null,
      type: page.type || null,
      targetFilter,
      url: includePageMetadata ? page.url || null : "redacted",
      metadataRedacted: !includePageMetadata,
    };

    await mkdir(dirname(out), { recursive: true });
    await writeFile(out, `${JSON.stringify(value, null, 2)}\n`, "utf8");
    console.log(`Wrote ${out}`);
  } finally {
    client.close();
  }
}

function parseArgs(argv) {
  const parsed = {};
  for (let index = 0; index < argv.length; index += 1) {
    const item = argv[index];
    if (!item.startsWith("--")) continue;
    const key = item.slice(2);
    const next = argv[index + 1];
    if (!next || next.startsWith("--")) {
      parsed[key] = true;
    } else {
      parsed[key] = next;
      index += 1;
    }
  }
  return parsed;
}

async function fetchJson(url, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let response;
  try {
    response = await fetch(url, { signal: controller.signal });
  } catch (error) {
    if (error?.name === "AbortError") fail(`HTTP target discovery timed out after ${timeoutMs}ms`);
    throw error;
  } finally {
    clearTimeout(timer);
  }
  if (!response.ok) fail(`HTTP ${response.status} from ${url}`);
  return withTimeout(response.json(), timeoutMs, `HTTP target JSON parse timed out after ${timeoutMs}ms`);
}

function selectTarget(targets, filter) {
  const pages = targets.filter((target) => target.type === "page" && String(target.url || "").startsWith("app://"));
  const matches = pages.filter((target) => targetMatches(target, filter));
  if (matches.length === 0) {
    const available = pages.map((target) => redactUrlForLog(target.url)).join(", ") || "none";
    fail(`No Codex page target matched --target ${JSON.stringify(filter)}. Available app:// pages: ${available}`);
  }
  if (matches.length > 1) {
    const matched = matches.map((target) => `${target.id || "unknown"} ${redactUrlForLog(target.url)}`).join("; ");
    fail(`Ambiguous Codex page targets for --target ${JSON.stringify(filter)}: ${matched}`);
  }
  return matches[0];
}

function targetMatches(target, filter) {
  const value = String(filter || "");
  if (!value) return false;
  const url = String(target.url || "");
  return target.id === value || url === value || url.startsWith(value) || url.includes(value);
}

function redactUrlForLog(url) {
  if (!url) return "unknown";
  try {
    const parsed = new URL(url);
    return `${parsed.protocol}//${parsed.host}${parsed.pathname}`;
  } catch {
    return String(url).split("?")[0].slice(0, 120);
  }
}

async function connectCdp(url, options) {
  const connect = process.versions?.node ? connectNodeWebSocket : connectBrowserWebSocket;
  return withTimeout(
    connect(url, options),
    options.connectTimeoutMs,
    `CDP WebSocket connection timed out after ${options.connectTimeoutMs}ms`
  );
}

function withTimeout(promise, timeoutMs, message) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(message)), timeoutMs);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      }
    );
  });
}

function connectBrowserWebSocket(url, { commandTimeoutMs }) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    let nextId = 0;
    const pending = new Map();
    let opened = false;

    ws.addEventListener("open", () => {
      opened = true;
      resolve({
        send(method, params = {}, timeoutMs = commandTimeoutMs) {
          const id = ++nextId;
          ws.send(JSON.stringify({ id, method, params }));
          return new Promise((res, rej) => {
            const timer = setTimeout(() => {
              pending.delete(id);
              rej(new Error(`CDP ${method} timed out after ${timeoutMs}ms`));
            }, timeoutMs);
            pending.set(id, {
              res(value) {
                clearTimeout(timer);
                res(value);
              },
              rej(error) {
                clearTimeout(timer);
                rej(error);
              },
            });
          });
        },
        close() {
          ws.close();
        },
      });
    });

    ws.addEventListener("message", (event) => {
      const message = JSON.parse(event.data);
      if (!message.id || !pending.has(message.id)) return;
      const { res, rej } = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) rej(new Error(message.error.message || "CDP error"));
      else res(message);
    });

    ws.addEventListener("error", () => reject(new Error(`Failed to connect to ${url}`)));
    ws.addEventListener("close", () => {
      if (!opened) reject(new Error(`CDP socket closed before open for ${url}`));
      for (const { rej } of pending.values()) rej(new Error("CDP socket closed"));
      pending.clear();
    });
  });
}

function connectNodeWebSocket(url, { connectTimeoutMs, commandTimeoutMs }) {
  return new Promise((resolve, reject) => {
    const endpoint = new URL(url);
    const secure = endpoint.protocol === "wss:";
    const port = Number(endpoint.port || (secure ? 443 : 80));
    const host = endpoint.hostname;
    const key = randomBytes(16).toString("base64");
    const expectedAccept = createHash("sha1")
      .update(`${key}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`)
      .digest("base64");
    const socket = secure
      ? tls.connect({ host, port, servername: host })
      : net.connect({ host, port });

    let nextId = 0;
    let buffer = Buffer.alloc(0);
    let connected = false;
    let settled = false;
    const pending = new Map();
    const connectTimer = setTimeout(() => {
      failConnect(new Error(`CDP WebSocket upgrade timed out after ${connectTimeoutMs}ms`));
      socket.destroy();
    }, connectTimeoutMs);

    const failConnect = (error) => {
      if (!settled) {
        settled = true;
        clearTimeout(connectTimer);
        reject(error);
      }
    };

    const rejectPending = (error) => {
      for (const { rej } of pending.values()) rej(error);
      pending.clear();
    };

    const sendFrame = (payloadText, opcode = 0x1) => {
      const payload = Buffer.from(payloadText);
      const mask = randomBytes(4);
      let header;
      if (payload.length < 126) {
        header = Buffer.alloc(2);
        header[1] = 0x80 | payload.length;
      } else if (payload.length <= 0xffff) {
        header = Buffer.alloc(4);
        header[1] = 0x80 | 126;
        header.writeUInt16BE(payload.length, 2);
      } else {
        header = Buffer.alloc(10);
        header[1] = 0x80 | 127;
        header.writeBigUInt64BE(BigInt(payload.length), 2);
      }
      header[0] = 0x80 | opcode;

      const masked = Buffer.alloc(payload.length);
      for (let index = 0; index < payload.length; index += 1) {
        masked[index] = payload[index] ^ mask[index % 4];
      }
      socket.write(Buffer.concat([header, mask, masked]));
    };

    const client = {
      send(method, params = {}, timeoutMs = commandTimeoutMs) {
        const id = ++nextId;
        sendFrame(JSON.stringify({ id, method, params }));
        return new Promise((res, rej) => {
          const timer = setTimeout(() => {
            pending.delete(id);
            rej(new Error(`CDP ${method} timed out after ${timeoutMs}ms`));
          }, timeoutMs);
          pending.set(id, {
            res(value) {
              clearTimeout(timer);
              res(value);
            },
            rej(error) {
              clearTimeout(timer);
              rej(error);
            },
          });
        });
      },
      close() {
        if (!socket.destroyed) {
          try {
            sendFrame("", 0x8);
          } catch {}
          socket.end();
        }
      },
    };

    const handleMessage = (payload) => {
      let message;
      try {
        message = JSON.parse(payload.toString("utf8"));
      } catch {
        return;
      }
      if (!message.id || !pending.has(message.id)) return;
      const { res, rej } = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) rej(new Error(message.error.message || "CDP error"));
      else res(message);
    };

    const parseFrames = () => {
      while (buffer.length >= 2) {
        const first = buffer[0];
        const second = buffer[1];
        const opcode = first & 0x0f;
        const masked = (second & 0x80) !== 0;
        let length = second & 0x7f;
        let offset = 2;

        if (length === 126) {
          if (buffer.length < offset + 2) return;
          length = buffer.readUInt16BE(offset);
          offset += 2;
        } else if (length === 127) {
          if (buffer.length < offset + 8) return;
          length = Number(buffer.readBigUInt64BE(offset));
          offset += 8;
        }

        const maskOffset = offset;
        if (masked) offset += 4;
        if (buffer.length < offset + length) return;

        let payload = buffer.subarray(offset, offset + length);
        if (masked) {
          const mask = buffer.subarray(maskOffset, maskOffset + 4);
          payload = Buffer.from(payload);
          for (let index = 0; index < payload.length; index += 1) {
            payload[index] ^= mask[index % 4];
          }
        }
        buffer = buffer.subarray(offset + length);

        if (opcode === 0x1) handleMessage(payload);
        else if (opcode === 0x8) socket.end();
        else if (opcode === 0x9) sendFrame(payload.toString("utf8"), 0xA);
      }
    };

    socket.on("connect", () => {
      const path = `${endpoint.pathname}${endpoint.search}`;
      socket.write(
        [
          `GET ${path} HTTP/1.1`,
          `Host: ${host}:${port}`,
          "Upgrade: websocket",
          "Connection: Upgrade",
          `Sec-WebSocket-Key: ${key}`,
          "Sec-WebSocket-Version: 13",
          "\r\n",
        ].join("\r\n")
      );
    });

    socket.on("data", (chunk) => {
      buffer = Buffer.concat([buffer, chunk]);
      if (!connected) {
        const headerEnd = buffer.indexOf("\r\n\r\n");
        if (headerEnd === -1) return;
        const header = buffer.subarray(0, headerEnd).toString("utf8");
        buffer = buffer.subarray(headerEnd + 4);
        if (!/^HTTP\/1\.1 101\b/i.test(header) || !header.toLowerCase().includes(`sec-websocket-accept: ${expectedAccept.toLowerCase()}`)) {
          failConnect(new Error("CDP WebSocket upgrade failed"));
          socket.destroy();
          return;
        }
        connected = true;
        if (!settled) {
          settled = true;
          clearTimeout(connectTimer);
          resolve(client);
        }
      }
      parseFrames();
    });

    socket.on("error", (error) => {
      failConnect(error);
      rejectPending(error);
    });
    socket.on("close", () => {
      rejectPending(new Error("CDP socket closed"));
    });
  });
}

function fail(message) {
  console.error(message);
  process.exit(1);
}

async function pageAuditSource({ label, durationMs, includePageMetadata }) {
  const startedAt = new Date().toISOString();
  const before = collectSummary();
  const frameTiming = await collectFrameTiming(durationMs);
  const after = collectSummary();
  const codexVersion =
    window.__codexVersion ||
    window.codexVersion ||
    document.querySelector('meta[name="version"]')?.getAttribute("content") ||
    null;

  return {
    schemaVersion: 1,
    label,
    startedAt,
    durationMs,
    page: includePageMetadata
      ? {
          url: location.href,
          title: document.title || null,
          userAgent: navigator.userAgent,
          codexVersion,
          metadataRedacted: false,
        }
      : {
          url: "redacted",
          title: "redacted",
          userAgent: "redacted",
          codexVersion,
          metadataRedacted: true,
        },
    visibility: {
      state: document.visibilityState,
      hidden: document.hidden,
      hasFocus: typeof document.hasFocus === "function" ? document.hasFocus() : null,
    },
    lowGpuMotion: {
      state: window.__codexppLowGpuMotion || null,
      observer: window.__codexppLowGpuMotionObserver || null,
    },
    before,
    after,
    frameTiming,
    recommendations: recommend({ animations: after.animations, styles: after.styles, frameTiming }),
  };

  function collectSummary() {
    return {
      collectedAt: new Date().toISOString(),
      animations: collectAnimationSummary(),
      styles: collectStyleSummary(),
    };
  }

  function collectAnimationSummary() {
    const summary = {
      total: 0,
      running: 0,
      edgeFadeRunning: 0,
      visibleContinuous: 0,
      offscreenContinuous: 0,
      byCategory: {},
      byName: {},
    };

    if (typeof document.getAnimations !== "function") return summary;
    for (const animation of document.getAnimations()) {
      const target = animation.effect?.target;
      if (!(target instanceof Element)) continue;
      const timing = safeTiming(animation);
      const category = classifyAnimation(animation, target);
      const name = sanitizeName(safeAnimationName(target));
      const continuous = isContinuousTiming(timing);
      const running = animation.playState === "running";
      summary.total += 1;
      if (running) summary.running += 1;
      if (running && category === "edge-fade") summary.edgeFadeRunning += 1;
      if (continuous) {
        if (isNearViewport(target)) summary.visibleContinuous += 1;
        else summary.offscreenContinuous += 1;
      }
      summary.byCategory[category] = (summary.byCategory[category] || 0) + 1;
      if (name) summary.byName[name] = (summary.byName[name] || 0) + 1;
    }
    return summary;
  }

  function collectStyleSummary() {
    const nodes = [
      ...document.querySelectorAll(
        '[class*="mask"], [class*="blur"], [class*="filter"], [class*="will-change"], [style]'
      ),
    ].slice(0, 3000);
    let maskCount = 0;
    let backdropFilterCount = 0;
    let filterCount = 0;
    let willChangeCount = 0;
    let scrollFadeCandidates = 0;

    for (const node of nodes) {
      if (!(node instanceof Element)) continue;
      const classText = elementClassText(node).toLowerCase();
      if (classText.includes("scroll-fade-mask")) scrollFadeCandidates += 1;
      const shouldInspect =
        classText.includes("mask") ||
        classText.includes("blur") ||
        classText.includes("filter") ||
        classText.includes("will-change") ||
        node.hasAttribute("style");
      if (!shouldInspect) continue;

      let style;
      try {
        style = getComputedStyle(node);
      } catch {
        continue;
      }

      if (style.maskImage !== "none" || style.webkitMaskImage !== "none") maskCount += 1;
      if (style.backdropFilter !== "none" || style.webkitBackdropFilter !== "none") backdropFilterCount += 1;
      if (style.filter !== "none") filterCount += 1;
      if (style.willChange && style.willChange !== "auto") willChangeCount += 1;
    }

    return {
      scannedElements: nodes.length,
      maskCount,
      scrollFadeCandidates,
      backdropFilterCount,
      filterCount,
      willChangeCount,
    };
  }

  async function collectFrameTiming(ms) {
    const intervals = [];
    let frames = 0;
    let last = null;
    const started = performance.now();

    await new Promise((resolve) => {
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        clearTimeout(watchdog);
        resolve();
      };
      const watchdog = setTimeout(finish, ms + 1000);
      const step = (time) => {
        if (done) return;
        if (last !== null) intervals.push(time - last);
        last = time;
        frames += 1;
        if (performance.now() - started >= ms) {
          finish();
          return;
        }
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });

    const sorted = [...intervals].sort((a, b) => a - b);
    const elapsedSeconds = Math.max(1, (performance.now() - started) / 1000);
    const hidden = document.hidden || document.visibilityState !== "visible";
    const sampleCount = intervals.length;
    const valid = !hidden && sampleCount >= 10;
    const invalidReason = valid ? null : hidden ? "page-hidden" : "insufficient-samples";
    return {
      frames,
      sampleCount,
      valid,
      invalidReason,
      fps: frames / elapsedSeconds,
      p50: percentile(sorted, 0.5),
      p95: percentile(sorted, 0.95),
      max: sorted.length ? sorted[sorted.length - 1] : 0,
      droppedFrames: intervals.filter((interval) => interval > 24).length,
    };
  }

  function recommend(metrics) {
    const recommendations = [];
    if (metrics.animations.edgeFadeRunning > 0) {
      recommendations.push({ id: "static-scroll-fades", reason: "edge-fade animations are running" });
    }
    if (metrics.styles.maskCount > 10) {
      recommendations.push({ id: "active-scroll-fades-only", reason: "mask count is high" });
    }
    if (metrics.styles.backdropFilterCount > 0) {
      recommendations.push({ id: "replace-backdrop-blur", reason: "backdrop blur surfaces exist" });
    }
    if (metrics.frameTiming.valid && metrics.frameTiming.p95 > 33) {
      recommendations.push({ id: "balanced-profile", reason: "p95 frame interval is above 33ms" });
    }
    return recommendations;
  }

  function safeTiming(animation) {
    try {
      return animation.effect?.getTiming?.() || {};
    } catch {
      return {};
    }
  }

  function isContinuousTiming(timing) {
    const iterations = timing.iterations;
    const duration = Number(timing.duration) || 0;
    return iterations === Infinity || iterations === "Infinity" || Number(iterations) > 1 || duration >= 900;
  }

  function classifyAnimation(animation, target) {
    const classText = ancestorClassText(target, 5).toLowerCase();
    const name = safeAnimationName(target);
    const combined = `${classText} ${name}`;

    if (combined.includes("scroll-fade-mask") || combined.includes("edge-fade")) return "edge-fade";
    if (combined.includes("animate-spin") || combined.includes("spin")) return "spinner";
    if (
      combined.includes("shimmer") ||
      combined.includes("pulse") ||
      combined.includes("skeleton") ||
      combined.includes("animate-ping") ||
      combined.includes("cadenced") ||
      combined.includes("thinking")
    ) {
      return "shimmer";
    }
    return "other";
  }

  function elementClassText(element) {
    if (!element) return "";
    const value = element.className;
    if (typeof value === "string") return value;
    if (value && typeof value.baseVal === "string") return value.baseVal;
    return "";
  }

  function ancestorClassText(element, maxDepth = 8) {
    const parts = [];
    let node = element;
    let depth = 0;
    while (node instanceof Element && depth < maxDepth) {
      const classText = elementClassText(node);
      if (classText) parts.push(classText);
      node = node.parentElement;
      depth += 1;
    }
    return parts.join(" ");
  }

  function safeAnimationName(element) {
    try {
      return getComputedStyle(element).animationName.toLowerCase();
    } catch {
      return "";
    }
  }

  function sanitizeName(name) {
    return String(name || "")
      .replace(/[^a-z0-9_, -]/gi, "")
      .slice(0, 80);
  }

  function isNearViewport(element) {
    if (!element.isConnected || element.getClientRects().length === 0) return false;
    const rect = element.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return false;
    const buffer = 280;
    const width = window.innerWidth || document.documentElement.clientWidth || 0;
    const height = window.innerHeight || document.documentElement.clientHeight || 0;
    return rect.bottom >= -buffer && rect.top <= height + buffer && rect.right >= -buffer && rect.left <= width + buffer;
  }

  function percentile(sorted, percent) {
    if (sorted.length === 0) return 0;
    const index = Math.min(sorted.length - 1, Math.max(0, Math.ceil(sorted.length * percent) - 1));
    return sorted[index];
  }
}
