/**
 * Builds the user guide: docs/USER_GUIDE.md → docs/guide/User_Guide.html → User_Guide.pdf
 * (headless Chrome). Only the plain Markdown the guide uses is supported: headings, paragraphs,
 * lists (one nested level), tables, images (own line, alt text becomes the caption), quotes
 * starting "Tip:" / "Note:" (shown as boxes), rules, bold / italic / code / links, inline HTML.
 *
 *   npm run guide          (add --html for the HTML only)
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const SRC = join(ROOT, 'docs/USER_GUIDE.md');
const OUT_DIR = join(ROOT, 'docs/guide');
const HTML = join(OUT_DIR, 'User_Guide.html');
const PDF = join(OUT_DIR, 'User_Guide.pdf');
/** The app's own typeface (from the HTML in docs/guide, relative). */
const FONT_URL = '../../src/assets/fonts/PlusJakartaSans-VariableFont_wght.ttf';

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const slug = (s) =>
  s
    .toLowerCase()
    .replace(/<[^>]+>/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/** Inline Markdown: code, images, links, bold, italic (inline HTML such as <kbd> passes through). */
function inline(s) {
  const codes = [];
  s = s.replace(/`([^`]+)`/g, (_, c) => `\u0000${codes.push(`<code>${esc(c)}</code>`) - 1}\u0000`);
  s = s.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_, a, src) => `<img src="${src}" alt="${a}">`);
  s = s.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, t, href) => `<a href="${href}">${t}</a>`);
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>');
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => codes[+i]);
}

function convert(md) {
  const lines = md.replace(/\r/g, '').split('\n');
  const out = [];
  const toc = [];
  let i = 0;
  const isBlank = (l) => !l || !l.trim();
  while (i < lines.length) {
    const line = lines[i];
    if (isBlank(line)) {
      i++;
      continue;
    }
    let m;
    if ((m = line.match(/^(#{1,4})\s+(.*)$/))) {
      const level = m[1].length;
      const text = m[2].trim();
      const id = slug(text);
      if (level === 2 || level === 3) toc.push({ level, text, id });
      out.push(`<h${level} id="${id}">${inline(text)}</h${level}>`);
      i++;
    } else if (/^---+\s*$/.test(line)) {
      out.push('<hr>');
      i++;
    } else if ((m = line.match(/^!\[([^\]]*)\]\(([^)]+)\)\s*$/))) {
      out.push(`<figure><img src="${m[2]}" alt="${esc(m[1])}"><figcaption>${inline(m[1])}</figcaption></figure>`);
      i++;
    } else if (/^>\s?/.test(line)) {
      const buf = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) buf.push(lines[i++].replace(/^>\s?/, ''));
      const text = buf.join(' ');
      const kind = /^\*\*Tip/i.test(text) ? 'tip' : /^\*\*(Note|Important)/i.test(text) ? 'note' : 'quote';
      out.push(`<div class="box ${kind}">${inline(text)}</div>`);
    } else if (/^\|/.test(line)) {
      const rows = [];
      while (i < lines.length && /^\|/.test(lines[i])) rows.push(lines[i++]);
      const cells = (r) =>
        r
          .trim()
          .replace(/^\||\|$/g, '')
          .split('|')
          .map((c) => c.trim());
      const head = cells(rows[0]);
      const body = rows.slice(2).map(cells);
      out.push(
        `<table><thead><tr>${head.map((h) => `<th>${inline(h)}</th>`).join('')}</tr></thead><tbody>${body
          .map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`)
          .join('')}</tbody></table>`
      );
    } else if (/^(\s*)([-*]|\d+\.)\s+/.test(line)) {
      // List with one nested level (indented by 2+ spaces)
      const ordered = /^\s*\d+\./.test(line);
      const items = [];
      while (i < lines.length && (/^(\s*)([-*]|\d+\.)\s+/.test(lines[i]) || (/^\s{2,}\S/.test(lines[i]) && items.length))) {
        const l = lines[i];
        const mm = l.match(/^(\s*)([-*]|\d+\.)\s+(.*)$/);
        if (mm && mm[1].length < 2) items.push({ text: mm[3], sub: [], subOrdered: false });
        else if (mm) {
          items[items.length - 1].sub.push(mm[3]);
          items[items.length - 1].subOrdered = /\d+\./.test(mm[2]);
        } else items[items.length - 1].text += ' ' + l.trim();
        i++;
      }
      const tag = ordered ? 'ol' : 'ul';
      out.push(
        `<${tag}>${items
          .map((it) => {
            const st = it.subOrdered ? 'ol' : 'ul';
            const sub = it.sub.length ? `<${st}>${it.sub.map((s) => `<li>${inline(s)}</li>`).join('')}</${st}>` : '';
            return `<li>${inline(it.text)}${sub}</li>`;
          })
          .join('')}</${tag}>`
      );
    } else {
      const buf = [];
      while (i < lines.length && !isBlank(lines[i]) && !/^(#{1,4}\s|>|\||---|!\[|(\s*)([-*]|\d+\.)\s)/.test(lines[i])) buf.push(lines[i++].trim());
      out.push(`<p>${inline(buf.join(' '))}</p>`);
    }
  }
  return { body: out.join('\n'), toc };
}

const md = readFileSync(SRC, 'utf8');
// The Markdown links images as guide/img/…; the HTML sits in docs/guide, next to img/
const { body, toc } = convert(md.replace(/\]\(guide\/img\//g, '](img/'));
const tocHtml = `<nav class="toc"><h2>Contents</h2><ol>${toc
  .filter((t) => t.level === 2 && !/^contents$/i.test(t.text))
  .map((t) => `<li><a href="#${t.id}">${inline(t.text)}</a></li>`)
  .join('')}</ol></nav>`;

const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>User Guide — Kumbh Railway Stations CCTV Plans</title>
<style>
  @page { size: A4; margin: 16mm 15mm 18mm; }
  @font-face { font-family: "Plus Jakarta Sans"; src: url("${FONT_URL}") format("truetype"); font-weight: 200 800; }
  :root { --ink: #0f172a; --ink2: #475569; --line: #dbe1e8; --accent: #1d4ed8; --navy: #13285c; }
  * { box-sizing: border-box; }
  body { margin: 0; font: 11pt/1.55 "Plus Jakarta Sans", "Segoe UI", Roboto, Arial, sans-serif; color: var(--ink); }
  main { max-width: 820px; margin: 0 auto; padding: 24px 20px 60px; }
  .cover { padding: 56px 40px 44px; margin: 0 0 28px; border-radius: 18px; color: #fff; background: linear-gradient(135deg, #13285c, #0b1838); }
  .cover small { display: block; color: #fbbf24; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; font-size: 9.5pt; margin-bottom: 14px; }
  .cover h1 { margin: 0 0 10px; font-size: 30pt; line-height: 1.1; letter-spacing: -.02em; }
  .cover p { margin: 0; color: #c7d0f0; font-size: 12pt; max-width: 560px; }
  h1 { font-size: 22pt; }
  h2 { font-size: 17pt; margin: 30px 0 10px; padding-bottom: 6px; border-bottom: 2px solid var(--navy); color: var(--navy); break-after: avoid; }
  h3 { font-size: 13pt; margin: 22px 0 6px; color: var(--ink); break-after: avoid; }
  h4 { font-size: 11pt; margin: 16px 0 4px; break-after: avoid; }
  p { margin: 0 0 10px; }
  ul, ol { margin: 0 0 12px; padding-left: 22px; }
  li { margin: 3px 0; }
  li > ul, li > ol { margin: 4px 0 4px; }
  a { color: var(--accent); text-decoration: none; }
  code { font: 9.5pt ui-monospace, Consolas, monospace; background: #f1f5f9; padding: 1px 5px; border-radius: 4px; }
  kbd { display: inline-block; min-width: 20px; padding: 0 6px; font: 600 9pt ui-monospace, Consolas, monospace; text-align: center; color: var(--ink); background: #fff; border: 1px solid #cbd5e1; border-bottom-width: 2px; border-radius: 5px; }
  figure { margin: 12px 0 18px; break-inside: avoid; }
  /* Full-screen pictures fill the width; small close-ups keep their own size */
  figure img { display: block; max-width: 100%; height: auto; margin: 0 auto; border: 1px solid var(--line); border-radius: 10px; }
  figcaption { margin-top: 6px; font-size: 9.5pt; color: var(--ink2); text-align: center; }
  td img { display: block; width: 100%; border: 1px solid var(--line); border-radius: 10px; }
  table { width: 100%; border-collapse: collapse; margin: 6px 0 16px; font-size: 10pt; break-inside: auto; }
  th, td { border: 1px solid var(--line); padding: 6px 8px; text-align: left; vertical-align: top; }
  th { background: #eef2ff; }
  tr { break-inside: avoid; }
  .box { margin: 10px 0 16px; padding: 10px 14px; border-radius: 10px; border-left: 4px solid; break-inside: avoid; }
  .box.tip { background: #ecfdf5; border-color: #10b981; }
  .box.note { background: #fff7ed; border-color: #f97316; }
  .box.quote { background: #f8fafc; border-color: #94a3b8; }
  hr { border: 0; border-top: 1px solid var(--line); margin: 24px 0; }
  .toc { padding: 16px 22px; border: 1px solid var(--line); border-radius: 12px; background: #f8fafc; }
  .toc h2 { margin: 0 0 8px; border: 0; padding: 0; font-size: 14pt; break-before: auto; }
  .toc ol { margin: 0; columns: 2; column-gap: 28px; }
  .toc li { break-inside: avoid; }
  @media print { main { padding: 0; } a { color: inherit; } }
</style></head>
<body><main>
<header class="cover">
  <small>Nashik Simhastha Kumbh Mela 2027 · Tender BSL-N-SNT-20-2026-27</small>
  <h1>User Guide</h1>
  <p>Kumbh Railway Stations CCTV Plans: the 2D plans and 3D digital twin of the five stations, explained step by step for everyday use.</p>
</header>
${tocHtml}
${body.replace(/^<h1[^>]*>.*?<\/h1>\n?/, '')}
</main></body></html>`;

writeFileSync(HTML, html);
console.log('HTML', HTML);
if (!process.argv.includes('--html')) {
  const chrome = ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find((p) => existsSync(p));
  if (!chrome) throw new Error('No Chrome / Chromium found for the PDF; use --html');
  execFileSync(chrome, ['--headless=new', '--disable-gpu', '--no-pdf-header-footer', `--print-to-pdf=${PDF}`, `file://${HTML}`], { stdio: 'ignore' });
  console.log('PDF ', PDF);
}
