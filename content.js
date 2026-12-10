// Runs inside every Google Meet tab.
// 1. Once you are in a call, turns captions on (once per call, so you can still turn them off).
// 2. Every second, reads the caption blocks and remembers them, even after Meet removes them.
// 3. Sends the transcript to background.js, which writes the file when the call ends
//    (or right away when the toolbar icon is clicked).

(() => {
  const MEETING_CODE = /^\/([a-z]{3,4}-[a-z]{4}-[a-z]{3,4})/i;

  let session = null;   // { id, code, title, startedAt, blocks: [{el, time, text}], seen: Map }
  let lastSent = '';
  let missingSince = 0; // when the "in call" toolbar disappeared
  let justLeft = false;  // ignore the last second of the call screen after clicking leave

  // Meet's icons are font ligatures, so their text is the same in every UI language.
  const iconButton = (...names) =>
    [...document.querySelectorAll('button')].find(b =>
      [...b.querySelectorAll('i, span')].some(i => names.includes(i.textContent.trim())));

  const inCall = () =>
    !!(document.querySelector('button[aria-label*="Leave call" i]') || iconButton('call_end'));

  const captionsRegion = () =>
    document.querySelector('[role="region"][aria-label*="aption" i]') ||
    document.querySelector('.vNKgIf');

  function turnOnCaptions() {
    if (captionsRegion()) return true;
    const btn =
      document.querySelector('button[aria-label*="Turn on captions" i]') ||
      iconButton('closed_caption_off');
    if (btn) { btn.click(); return true; }
    return false;
  }

  function startSession(code) {
    session = {
      id: `${code}-${Date.now()}`,
      code,
      title: document.title.replace(/^Meet\s*[-–]\s*/, ''),
      startedAt: new Date().toISOString(),
      blocks: [],
      seen: new Map(),
      captionsTried: false,
    };
    lastSent = '';
  }

  function readCaptions() {
    const region = captionsRegion();
    if (!region) return;
    for (const el of region.children) {
      const text = el.innerText.trim();
      if (!text) continue;
      const known = session.seen.get(el);
      if (known) known.text = text;          // block is still growing: keep the latest version
      else {
        const block = { time: new Date(), text };
        session.seen.set(el, block);
        session.blocks.push(block);
      }
    }
  }

  function transcript() {
    return session.blocks.map(b => {
      const hhmm = b.time.toTimeString().slice(0, 5);
      const [speaker, ...rest] = b.text.split('\n');
      return rest.length ? `[${hhmm}] ${speaker}: ${rest.join(' ')}` : `[${hhmm}] ${speaker}`;
    }).join('\n');
  }

  function send(type) {
    if (!session || !session.blocks.length) return;
    const body = transcript();
    if (type === 'update' && body === lastSent) return;
    lastSent = body;
    chrome.runtime.sendMessage({
      type,
      session: { id: session.id, code: session.code, title: session.title, startedAt: session.startedAt },
      transcript: body,
    }).catch(() => {});
  }

  function endSession() {
    send('end');
    session = null;
  }

  function tick() {
    const code = (location.pathname.match(MEETING_CODE) || [])[1];

    // Switched to another meeting in the same tab.
    if (session && session.code !== code) endSession();

    if (!code) return;

    if (inCall()) {
      missingSince = 0;
      if (justLeft) return;
      if (!session) startSession(code);
      if (!session.captionsTried) session.captionsTried = turnOnCaptions();
      readCaptions();
      send('update');
    } else {
      justLeft = false;
      if (!session) return;
      // Toolbar gone for 3 seconds = you left the call (or got removed / it ended).
      missingSince ||= Date.now();
      if (Date.now() - missingSince > 3000) endSession();
    }
  }

  // Save right away when the red "leave call" button is clicked.
  document.addEventListener('click', e => {
    const btn = e.target.closest('button');
    if (btn && session && (btn.matches('[aria-label*="Leave call" i]') ||
        [...btn.querySelectorAll('i, span')].some(i => i.textContent.trim() === 'call_end'))) {
      readCaptions();
      endSession();
      justLeft = true;
    }
  }, true);

  // Toolbar icon clicked: hand the transcript so far to background.js.
  chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
    if (msg.type !== 'download') return;
    if (session) readCaptions();
    if (!session || !session.blocks.length) { reply(null); return; }
    reply({
      session: { id: session.id, code: session.code, title: session.title, startedAt: session.startedAt },
      transcript: transcript(),
    });
  });

  setInterval(tick, 1000);
})();
