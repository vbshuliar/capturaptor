// Video-area diagnostic: what changes in Meet's layout when captions are turned on/off?
// Changes nothing on the page. Run it once with captions ON, turn captions OFF, run it again:
// the second run prints only what changed and copies that to the clipboard.
// Reports sizes, classes and styles only (no names, no caption or chat text).
(() => {
  const tile = document.querySelector('[data-participant-id]') || document.querySelector('video');
  if (!tile) return console.log('No video tile found - are you in a call?');
  const props = ['position', 'top', 'bottom', 'left', 'right', 'height', 'max-height', 'padding-bottom',
    'margin-bottom', 'inset', 'transform', 'grid-template-rows', 'flex-basis'];
  const snap = el => {
    const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
    return {
      cls: typeof el.className === 'string' ? el.className.trim() : '',
      rect: [r.left, r.top, r.width, r.height].map(Math.round).join(','),
      inline: el.getAttribute('style') || '',
      ...Object.fromEntries(props.map(p => [p, cs.getPropertyValue(p)])),
    };
  };
  const chain = [];
  for (let el = tile; el; el = el.parentElement) chain.push(el);
  const name = el => `${el.tagName.toLowerCase()}${el.getAttribute('jsname') ? `[jsname=${el.getAttribute('jsname')}]` : ''}`;
  const now = chain.map(el => ({ el, s: snap(el) }));
  const captionsOn = !!document.querySelector('[role="region"][aria-label*="aption" i]');
  const prev = window.__stageSnap;
  window.__stageSnap = { now, captionsOn };
  if (!prev) {
    console.log(`Saved layout with captions ${captionsOn ? 'ON' : 'OFF'} (${chain.length} boxes). ` +
      `Now turn captions ${captionsOn ? 'OFF' : 'ON'} and run this again.`);
    return;
  }
  const lines = [`captions ${prev.captionsOn ? 'ON' : 'OFF'} -> ${captionsOn ? 'ON' : 'OFF'}, viewport ${innerWidth}x${innerHeight}`];
  now.forEach(({ el, s }, depth) => {
    const old = prev.now.find(p => p.el === el);
    if (!old) return lines.push(`#${depth} ${name(el)} is new`);
    const diffs = Object.keys(s).filter(k => s[k] !== old.s[k]).map(k => `  ${k}: "${old.s[k]}" -> "${s[k]}"`);
    if (diffs.length) lines.push(`#${depth} ${name(el)} .${old.s.cls.replace(/\s+/g, '.')}`, ...diffs);
  });
  if (lines.length === 1) lines.push('nothing changed in the boxes around the video');
  const out = lines.join('\n');
  delete window.__stageSnap;
  copy(out);
  console.log(out + '\n(copied to clipboard - paste it back to Claude)');
})();
