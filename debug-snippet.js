// Diagnostic for Meet Captions Saver. Run in the DevTools console during a call, with captions on
// and someone speaking. Prints the page structure around the captions (tags, classes, text LENGTHS
// only - no caption text or names) and copies the report to the clipboard.
(() => {
  const short = v => String(v).slice(0, 40);
  const desc = (el, depth = 0) => {
    if (!el || depth > 6) return undefined;
    const t = el.innerText || '';
    return {
      tag: el.tagName.toLowerCase(),
      cls: typeof el.className === 'string' ? el.className : '',
      attrs: Object.fromEntries([...el.attributes]
        .filter(a => /^(role|aria-(label|live)|jsname|data-)/.test(a.name))
        .map(a => [a.name, short(a.value)])),
      textLen: t.length,
      lines: t ? t.split('\n').length : 0,
      kids: el.children.length,
      children: [...el.children].slice(0, 5).map(c => desc(c, depth + 1)),
    };
  };
  const region =
    document.querySelector('[role="region"][aria-label*="aption" i]') ||
    document.querySelector('.vNKgIf');
  const report = {
    url_has_meeting_code: /^\/[a-z]{3,4}-[a-z]{4}-[a-z]{3,4}/i.test(location.pathname),
    leave_button_by_label: !!document.querySelector('button[aria-label*="Leave call" i]'),
    leave_button_by_icon: [...document.querySelectorAll('button i, button span')]
      .some(i => i.textContent.trim() === 'call_end'),
    regions: [...document.querySelectorAll('[role="region"]')].map(r => short(r.getAttribute('aria-label'))),
    caption_labels: [...document.querySelectorAll('[aria-label*="aption" i]')]
      .map(e => `${e.tagName.toLowerCase()}: ${short(e.getAttribute('aria-label'))}`),
    aria_live: [...document.querySelectorAll('[aria-live]')]
      .map(e => `${e.tagName.toLowerCase()}.${short(e.className)} live=${e.getAttribute('aria-live')} textLen=${(e.innerText || '').length}`),
    region_found: !!region,
    region: desc(region),
  };
  const json = JSON.stringify(report, null, 1);
  copy(json);
  console.log(json);
  console.log('Report copied to clipboard - paste it back to Claude.');
})();
