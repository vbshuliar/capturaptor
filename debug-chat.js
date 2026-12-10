// Chat diagnostic: how Meet's in-call chat is put together. Changes nothing on the page.
// Reports tags, classes, labels and text LENGTHS only (no message text or names) and copies it.
(() => {
  const short = v => String(v).slice(0, 50);
  const desc = (el, depth = 0) => {
    if (!el || depth > 7) return undefined;
    const t = el.innerText || '';
    return {
      tag: el.tagName.toLowerCase(),
      cls: typeof el.className === 'string' ? el.className.slice(0, 60) : '',
      attrs: Object.fromEntries([...el.attributes]
        .filter(a => /^(role|aria-(label|live|pressed|expanded)|jsname|data-)/.test(a.name))
        .map(a => [a.name, /name|sender/i.test(a.name) ? `(len ${a.value.length})` : short(a.value)])),
      textLen: t.length,
      lines: t ? t.split('\n').length : 0,
      kids: el.children.length,
      children: [...el.children].slice(0, 4).map(c => desc(c, depth + 1)),
    };
  };
  const label = e => short(e.getAttribute('aria-label') || '');
  const icon = b => [...b.querySelectorAll('i')].map(i => i.textContent.trim()).filter(Boolean).join('|');
  const msgs = [...document.querySelectorAll('[data-message-id]')];
  // Smallest box holding every message, or the box around the message input.
  let list = msgs[0] || null;
  while (list && !msgs.every(m => list.contains(m))) list = list.parentElement;
  const input = document.querySelector('textarea, [contenteditable="true"]');
  let panel = input;
  for (let i = 0; panel && i < 6; i++) panel = panel.parentElement;
  const report = {
    chat_buttons: [...document.querySelectorAll('button')]
      .filter(b => /chat|message/i.test(b.getAttribute('aria-label') || '') || /chat/.test(icon(b)))
      .map(b => `${label(b)} | icon=${icon(b)} | pressed=${b.getAttribute('aria-pressed')} expanded=${b.getAttribute('aria-expanded')}`),
    input: input ? `${input.tagName.toLowerCase()} label="${label(input)}"` : null,
    message_id_count: msgs.length,
    sender_attr_count: document.querySelectorAll('[data-sender-name], [data-sender-id]').length,
    aria_live: [...document.querySelectorAll('[aria-live]')]
      .map(e => `${e.tagName.toLowerCase()}.${short(e.className)} live=${e.getAttribute('aria-live')} textLen=${(e.innerText || '').length}`),
    list: list && list.parentElement ? desc(list.parentElement) : null,
    panel_from_input: list ? undefined : desc(panel),
  };
  const json = JSON.stringify(report, null, 1);
  copy(json);
  console.log(json);
  console.log('Report copied to clipboard - paste it back to Claude.');
})();
