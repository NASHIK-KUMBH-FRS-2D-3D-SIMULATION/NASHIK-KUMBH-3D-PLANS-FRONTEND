/**
 * Minimal headless-Chrome driver over the DevTools protocol (no extra packages), used to take
 * the user-guide screenshots from the running dev server (`npm run dev`).
 */
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function launch({ width = 1600, height = 900, port = 9339 } = {}) {
  const profile = mkdtempSync(join(tmpdir(), 'nk-guide-'));
  const chrome = spawn(
    process.env.CHROME ?? '/usr/bin/google-chrome',
    [
      '--headless=new',
      `--remote-debugging-port=${port}`,
      `--user-data-dir=${profile}`,
      `--window-size=${width},${height}`,
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      '--ignore-gpu-blocklist',
      '--no-first-run',
      '--hide-scrollbars',
      '--force-color-profile=srgb',
      'about:blank',
    ],
    { stdio: 'ignore' }
  );
  let wsUrl;
  for (let i = 0; i < 100 && !wsUrl; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
      wsUrl = list.find((t) => t.type === 'page')?.webSocketDebuggerUrl;
    } catch {
      // not up yet
    }
    if (!wsUrl) await sleep(150);
  }
  if (!wsUrl) throw new Error('Chrome did not start');
  const sock = new WebSocket(wsUrl);
  await new Promise((r, j) => {
    sock.onopen = r;
    sock.onerror = j;
  });
  let id = 0;
  const pending = new Map();
  sock.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.id && pending.has(m.id)) {
      const { resolve, reject } = pending.get(m.id);
      pending.delete(m.id);
      if (m.error) reject(new Error(m.error.message));
      else resolve(m.result);
    }
  };
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const i = ++id;
      pending.set(i, { resolve, reject });
      sock.send(JSON.stringify({ id: i, method, params }));
    });

  await send('Page.enable');
  await send('Runtime.enable');

  const page = {
    send,
    sleep,
    async viewport(w, h, mobile = false) {
      await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile });
    },
    /** Evaluate an expression in the page (awaits promises) and return its value. */
    async eval(expression) {
      const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
      return r.result?.value;
    },
    async goto(url) {
      await send('Page.navigate', { url });
      await page.waitFor('document.readyState === "complete"', 30000);
    },
    async waitFor(expression, timeout = 60000) {
      const t0 = Date.now();
      while (Date.now() - t0 < timeout) {
        try {
          if (await page.eval(expression)) return true;
        } catch {
          // page navigating
        }
        await sleep(200);
      }
      throw new Error(`Timed out waiting for: ${expression}`);
    },
    /** Click the first element matching a CSS selector (or whose aria-label / text matches). */
    async click(selector) {
      const ok = await page.eval(`(() => { const el = ${finder(selector)}; if (!el) return false; el.scrollIntoView({ block: 'nearest' }); el.click(); return true; })()`);
      if (!ok) throw new Error(`Not found: ${JSON.stringify(selector)}`);
      await sleep(250);
    },
    /** Real mouse click at the centre of an element (for pointer-event handlers). */
    async mouseClick(selector) {
      const r = await page.eval(`(() => { const el = ${finder(selector)}; if (!el) return null; const b = el.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; })()`);
      if (!r) throw new Error(`Not found: ${JSON.stringify(selector)}`);
      for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x: r[0], y: r[1], button: 'left', clickCount: 1 });
      await sleep(250);
    },
    async type(selector, text) {
      await page.eval(`(() => { const el = ${finder(selector)}; el.focus(); const set = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value').set; set.call(el, ${JSON.stringify(text)}); el.dispatchEvent(new Event('input', { bubbles: true })); })()`);
      await sleep(250);
    },
    /** Numbered callout badges next to elements: [{ sel, n, pos, at?, ring? }] (pos: 'left' | 'right' | 'top' | 'bottom' | 'inside'; at: fixed [x, y]). */
    async callouts(list) {
      await page.eval(`(() => {
        document.getElementById('guide-callouts')?.remove();
        const host = document.createElement('div');
        host.id = 'guide-callouts';
        host.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2147483647';
        for (const c of ${JSON.stringify(list)}) {
          const el = (${finderFn})(c.sel);
          if (!el) continue;
          const b = el.getBoundingClientRect();
          const ring = document.createElement('div');
          ring.style.cssText = 'position:fixed;border:2.5px solid #f97316;border-radius:10px;box-shadow:0 0 0 3px rgba(249,115,22,.18)';
          ring.style.left = (b.left - 4) + 'px'; ring.style.top = (b.top - 4) + 'px';
          ring.style.width = (b.width + 8) + 'px'; ring.style.height = (b.height + 8) + 'px';
          if (c.ring !== false) host.appendChild(ring);
          const d = document.createElement('div');
          d.textContent = c.n;
          d.style.cssText = 'position:fixed;width:26px;height:26px;border-radius:50%;background:#f97316;color:#fff;font:700 14px/26px system-ui,sans-serif;text-align:center;box-shadow:0 2px 6px rgba(0,0,0,.35);border:2px solid #fff';
          const pos = c.pos || 'top';
          let x = b.left + b.width / 2 - 13, y = b.top - 34;
          if (pos === 'bottom') y = b.bottom + 8;
          if (pos === 'left') { x = b.left - 36; y = b.top + b.height / 2 - 13; }
          if (pos === 'right') { x = b.right + 10; y = b.top + b.height / 2 - 13; }
          if (pos === 'inside') { x = b.left + 4; y = b.top + 4; }
          if (c.at) { x = c.at[0]; y = c.at[1]; }
          d.style.left = Math.max(2, Math.min(innerWidth - 30, x)) + 'px';
          d.style.top = Math.max(2, Math.min(innerHeight - 30, y)) + 'px';
          host.appendChild(d);
        }
        document.body.appendChild(host);
      })()`);
    },
    async clearCallouts() {
      await page.eval(`document.getElementById('guide-callouts')?.remove()`);
    },
    /** Rect of an element, padded, for a cropped screenshot. */
    async rect(selector, pad = 8) {
      return page.eval(`(() => { const el = ${finder(selector)}; if (!el) return null; const b = el.getBoundingClientRect(); return { x: Math.max(0, b.left - ${pad}), y: Math.max(0, b.top - ${pad}), width: Math.min(innerWidth, b.width + ${pad * 2}), height: Math.min(innerHeight, b.height + ${pad * 2}) }; })()`);
    },
    /** Screenshot (whole viewport or a clip rect) to a PNG file. */
    async shot(file, clip) {
      const params = { format: 'png', captureBeyondViewport: false };
      if (clip) params.clip = { ...clip, scale: 1 };
      const { data } = await send('Page.captureScreenshot', params);
      writeFileSync(file, Buffer.from(data, 'base64'));
      console.log('  shot', file.split('/').pop());
    },
    async close() {
      try {
        sock.close();
      } catch {
        // already closed
      }
      chrome.kill();
      await sleep(300);
      rmSync(profile, { recursive: true, force: true });
    },
  };
  return page;
}

/** In-page element finder: CSS selector, or { label } (aria-label / title prefix), or { text }. */
const finderFn = `(s) => {
  if (typeof s === 'string') return document.querySelector(s);
  const all = [...document.querySelectorAll(s.within ? s.within + ' *' : 'button, a, [role], input, li, label, span, div')];
  if (s.label) return all.find((e) => (e.getAttribute('aria-label') || e.getAttribute('title') || '').startsWith(s.label)) || null;
  if (s.text) {
    // The clickable element whose text is, or starts with, the words (the shortest such one)
    const hits = [...document.querySelectorAll('button, a, [role=button], [role=tab], [role=radio], label, li')].filter((e) => e.textContent.trim().startsWith(s.text));
    hits.sort((a, b) => a.textContent.length - b.textContent.length);
    return hits[0] || null;
  }
  return null;
}`;
const finder = (s) => `(${finderFn})(${JSON.stringify(s)})`;
