// Layout diagnostic: which box keeps the empty captions space open?
// Run in the DevTools console during a call, with the bookmarklet running and captions hidden.
// Reports sizes, classes and styles of the boxes around the captions (no caption text or names)
// and copies the report to the clipboard.
(() => {
  const region = document.querySelector('[role="region"][aria-label*="aption" i]');
  if (!region) return console.log('Captions box not found - are captions on?');
  const box = el => {
    const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
    return {
      tag: el.tagName.toLowerCase(),
      cls: typeof el.className === 'string' ? el.className.slice(0, 60) : '',
      role: el.getAttribute('role') || undefined,
      label: (el.getAttribute('aria-label') || '').slice(0, 30) || undefined,
      jsname: el.getAttribute('jsname') || undefined,
      rect: [r.left, r.top, r.width, r.height].map(Math.round).join(','),
      pos: cs.position, display: cs.display,
      size: `h=${cs.height} minh=${cs.minHeight} pb=${cs.paddingBottom} mb=${cs.marginBottom}`,
      inline: (el.getAttribute('style') || '').slice(0, 160) || undefined,
      hasCaptions: el.contains(region) || undefined,
      hasVideo: !!el.querySelector('video') || undefined,
    };
  };
  const chain = [];
  for (let a = region.parentElement; a && a !== document.documentElement; a = a.parentElement) {
    chain.push({ ...box(a), kids: [...a.children].slice(0, 10).map(box) });
  }
  const report = JSON.stringify({ viewport: `${innerWidth}x${innerHeight}`, region: box(region), ancestors: chain }, null, 1);
  copy(report);
  console.log(report);
  console.log('Report copied to clipboard - paste it back to Claude.');
})();
