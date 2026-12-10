// Dry run of debug-collapse.js: reports which boxes it WOULD shrink. Changes nothing on the page.
(() => {
  const r = document.querySelector('[role="region"][aria-label*="aption" i]');
  if (!r) return console.log('Captions box not found - are captions on?');
  const why = p =>
    (p.querySelector('video') && 'video') ||
    (p.querySelector('[data-participant-id]') && 'participant tile') ||
    (p.querySelector('[role="region"]:not([aria-label*="aption" i])') && 'other region: ' +
      p.querySelector('[role="region"]:not([aria-label*="aption" i])').getAttribute('aria-label')) ||
    (p.querySelector('button[aria-label*="Leave call" i]') && 'leave button') ||
    ([...p.querySelectorAll('i')].some(i => i.textContent.trim() === 'call_end') && 'call_end icon') || '';
  const desc = el => {
    const b = el.getBoundingClientRect();
    return `${el.tagName.toLowerCase()}.${String(el.className).trim().replace(/\s+/g, '.')} ` +
      `[${[b.left, b.top, b.width, b.height].map(Math.round)}] pos=${getComputedStyle(el).position}`;
  };
  const lines = ['would shrink: ' + desc(r)];
  let p = r.parentElement;
  for (; p && p !== document.body; p = p.parentElement) {
    const stop = why(p);
    if (stop) { lines.push(`STOP at ${desc(p)} because: ${stop}`); break; }
    lines.push('would shrink: ' + desc(p));
  }
  if (p === document.body) lines.push('reached <body> without stopping');
  const out = lines.join('\n');
  copy(out);
  console.log(out + '\n(copied to clipboard - paste it back to Claude)');
})();
