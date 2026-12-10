// Test: does Meet give the space back if the captions boxes are shrunk to zero height?
// Run in the DevTools console during a call, with the bookmarklet running and set to "Show".
// Reload the tab to undo.
(() => {
  const r = document.querySelector('[role="region"][aria-label*="aption" i]');
  if (!r) return console.log('Captions box not found - are captions on?');
  // Same rule as the bookmarklet: stop below any box that holds video, participant tiles,
  // call controls or another Meet panel.
  const outside = p =>
    p.querySelector('video, [data-participant-id], [role="region"]:not([aria-label*="aption" i])') ||
    p.querySelector('button[aria-label*="Leave call" i]') ||
    [...p.querySelectorAll('i')].some(i => i.textContent.trim() === 'call_end');
  const chain = [r];
  for (let p = r.parentElement; p && p !== document.body && !outside(p); p = p.parentElement) chain.push(p);
  for (const el of chain) {
    for (const [p, v] of [['height', '0px'], ['min-height', '0px'], ['overflow', 'hidden']]) {
      el.style.setProperty(p, v, 'important');
    }
  }
  const top = chain[chain.length - 1];
  console.log(`Shrunk ${chain.length} boxes, outermost: ${top.tagName.toLowerCase()}.${top.className}`);
  console.log('Did the empty space go away? Does "Save captions (N)" still go up?');
})();
