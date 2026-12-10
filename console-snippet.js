// Capturaptor: free Google Meet recorder for captions, chat and screenshots. DevTools console
// snippet, and the source of bookmarklet.html.
// First run: turns captions on (they stay visible as usual) and adds a bar at the top of
// the page: recording light, download, screenshot, folder, pause/resume and x (stop). Saves when you click
// download, run this again, click the red hang-up button, or the call ends.
// Pause leaves out captions said until you resume (chat isn't affected: Meet keeps its history).
// Folder: the folder button (or the first download/screenshot click, if none is chosen yet) opens
// Chrome's folder picker; the folder is remembered and every save (also on hang-up or call end)
// and screenshot is written there.
// Each recording gets its own subfolder there, "<meeting> - <date> <start time>", holding one
// Captions.txt (rewritten on every save, each save has everything so far) and the screenshots.
// Without a folder, or if Chrome doesn't allow writing to it, files go to Downloads.
// Dot left of the buttons: pulsing red while recording captions, gray while paused, amber when
// no captions are on screen (so nothing is being recorded).
// Camera button: saves a .png of the biggest video on the page (the shared screen when someone
// presents, otherwise the main speaker) at full resolution, into the same folder. The notes mark it
// inside the words being said at that moment: "... this chart [screenshot: <file>] shows ...".
// Meet only keeps the last few caption lines on the page, so start it early in the call.
// Chat: read whenever Meet's chat panel is open; when saving, the panel is opened for a moment
// (if closed) so Meet shows the whole chat history, then closed again.
// The x button stops it straight away, without saving or asking: turns captions back off if it
// turned them on, and removes its buttons. Click the bookmark again to start over.
(() => {
  if (window.__meetCaptions) return window.__meetCaptions.save();

  const blocks = [];          // captions: { time, text, updated, marks } in the order they appeared
  const seen = new WeakMap(); // caption element -> block
  const chat = new Map();     // chat message id -> { sender, time, text }, in order first seen
  let changed = false;        // captured something since the last save
  let wasInCall = false, goneSince = 0, ccTries = 0, lastTry = 0;
  let turnedOn = false;       // this script switched captions on, so closing switches them off
  let paused = false;         // pause button: captions said meanwhile are left out

  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const region = () =>
    document.querySelector('[role="region"][aria-label*="aption" i]') ||
    document.querySelector('.vNKgIf');

  // Meet's icons are font ligatures, so their text is the same in every UI language.
  const hasIcon = (b, name) => [...b.querySelectorAll('i, span')].some(i => i.textContent.trim() === name);
  const iconButton = name => [...document.querySelectorAll('button')].find(b => hasIcon(b, name));
  const isLeave = b => b.matches('[aria-label*="Leave call" i]') || hasIcon(b, 'call_end');
  const inCall = () => !!(document.querySelector('button[aria-label*="Leave call" i]') || iconButton('call_end'));

  // One attempt every 2 s, at most 3, until the captions box shows up.
  function turnOnCaptions() {
    if (ccTries >= 3 || Date.now() - lastTry < 2000) return;
    ccTries++;
    lastTry = Date.now();
    turnedOn = true;
    const btn = document.querySelector('button[aria-label*="Turn on captions" i]') || iconButton('closed_caption_off');
    if (btn) btn.click();
    else document.body.dispatchEvent(new KeyboardEvent('keydown',
      { key: 'c', code: 'KeyC', keyCode: 67, which: 67, bubbles: true })); // Meet's "c" shortcut
  }
  function turnOffCaptions() {
    const btn = document.querySelector('button[aria-label*="Turn off captions" i]') || iconButton('closed_caption');
    if (btn) btn.click();
    else if (region()) document.body.dispatchEvent(new KeyboardEvent('keydown',
      { key: 'c', code: 'KeyC', keyCode: 67, which: 67, bubbles: true }));
  }

  function read() {
    const r = region();
    if (!r) return false;
    for (const el of r.children) {
      const full = el.innerText.trim();
      if (!full) continue;
      const known = seen.get(el);
      if (paused) {
        // Said while paused: left out. If this block goes on after resuming, only the rest is kept.
        seen.set(el, { cut: full.length });
        continue;
      }
      const cut = known ? known.cut || 0 : 0;
      const more = full.slice(cut).trim();
      if (!more) continue;
      const text = cut ? `${full.split('\n')[0]}\n${more}` : full; // speaker's name, then the rest
      if (!known || !known.time) {
        const b = { time: new Date(), text, cut, updated: Date.now() };
        seen.set(el, b);
        blocks.push(b);
        changed = true;
      } else if (known.text !== text) { // block is still growing: keep the latest version
        known.text = text;
        known.updated = Date.now();
        changed = true;
      }
    }
    return true;
  }

  // --- Chat ---------------------------------------------------------------------------------
  // Each message carries data-message-id. Sender and time sit in the header of the group of
  // messages they belong to: the nearest surrounding box with a text child that isn't a message.
  function messageText(m) {
    const controls = new Set([...m.querySelectorAll('i, button')].map(e => e.innerText.trim()).filter(Boolean));
    return m.innerText.split('\n').map(l => l.trim()).filter(l => l && !controls.has(l)).join('\n');
  }
  function messageHeader(m) {
    for (let g = m.parentElement; g && g !== document.body; g = g.parentElement) {
      const head = [...g.children].find(c =>
        !c.matches('[data-message-id]') && !c.querySelector('[data-message-id]') && c.innerText.trim());
      if (head) return head.innerText.split('\n').map(s => s.trim()).filter(Boolean);
    }
    return [];
  }
  function readChat() {
    for (const m of document.querySelectorAll('[data-message-id]')) {
      const id = m.getAttribute('data-message-id');
      const text = messageText(m);
      if (!text) continue;
      const known = chat.get(id);
      if (known) {
        if (known.text !== text) { known.text = text; changed = true; } // edited message
        continue;
      }
      const [sender = '', time = ''] = messageHeader(m);
      chat.set(id, { sender, time, text });
      changed = true;
    }
  }
  const chatButton = () =>
    document.querySelector('button[aria-label*="Chat with everyone" i]') ||
    iconButton('chat') || iconButton('chat_bubble');
  const chatOpen = b => b.getAttribute('aria-pressed') === 'true' ||
    !!document.querySelector('textarea[aria-label*="message" i]');

  // Open the chat panel for a moment if it's closed, so the whole history is on the page.
  async function readAllChat() {
    readChat();
    const b = chatButton();
    if (!b || chatOpen(b)) return;
    b.click();
    for (let i = 0; i < 10 && !document.querySelector('[data-message-id]'); i++) await sleep(150);
    await sleep(300); // let the rest of the history render
    readChat();
    const again = chatButton();
    if (again && chatOpen(again)) again.click(); // close it again
  }

  // --- Folder to save into -------------------------------------------------------------------
  // The folder handle is kept in this site's IndexedDB, so it's remembered across calls.
  // Chrome may ask once per visit to allow writing to it (or offer "Allow on every visit").
  const store = (key, value) => new Promise((ok, fail) => {
    const open = indexedDB.open('meetCaptionsSaver', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('kv');
    open.onerror = () => fail(open.error);
    open.onsuccess = () => {
      try {
        const kv = open.result.transaction('kv', value === undefined ? 'readonly' : 'readwrite').objectStore('kv');
        const r = value === undefined ? kv.get(key) : kv.put(value, key);
        r.onsuccess = () => ok(r.result);
        r.onerror = () => fail(r.error);
      } catch (e) { fail(e); } // thrown here it would never reach the promise
    };
  });
  let folder = null; // directory handle, or null: save to Downloads
  const started = new Date(); // names this recording's subfolder
  const folderLoaded = store('folder').then(h => { folder = h || null; })
    .catch(e => console.warn('Capturaptor: could not read the saved folder', e));
  // ask: may show Chrome's permission prompt, so only right after a click.
  async function canWrite(ask) {
    if (!folder) return false;
    const mode = { mode: 'readwrite' };
    if (await folder.queryPermission(mode) === 'granted') return true;
    return ask && await folder.requestPermission(mode) === 'granted';
  }
  async function pickFolder() {
    // Opens in Documents the first time; after that Chrome opens it where you last picked.
    folder = await showDirectoryPicker({ id: 'meet-captions', mode: 'readwrite', startIn: 'documents' });
    // Not remembered for next time if this fails, but still used for this call.
    await store('folder', folder).catch(e => console.warn('Capturaptor: could not remember the folder', e));
  }
  // Download or camera click: pick a folder if none is chosen yet, or allow writing to it.
  // pick: the folder button, always opens the picker.
  async function chooseFolder(pick) {
    try {
      await folderLoaded;
      if (pick || !folder) await pickFolder();
      else await canWrite(true);
    } catch (err) {
      if (err.name !== 'AbortError') console.warn('Capturaptor: folder not available, using Downloads', err);
    }
  }

  // --- Saving -------------------------------------------------------------------------------
  const pad = n => String(n).padStart(2, '0');
  const meetingCode = () => (location.pathname.match(/[a-z]{3,4}-[a-z]{4}-[a-z]{3,4}/i) || ['meet'])[0];
  // Tab title is "Meet - <meeting name>" (hyphen or en dash); without a name it's the code.
  const meetingTitle = () => document.title.replace(/^Meet\s*[-\u2013\u2014]\s*/, '').trim();
  // "<meeting> - 2026-12-10 14-05", safe as a Windows file name; seconds added for screenshots.
  function fileName(d, ext, seconds) { // ext '' gives just the name, for the subfolder
    const name = meetingTitle().replace(/[<>:"\/\\|?*\x00-\x1f]+/g, ' ').replace(/\s+/g, ' ')
      .replace(/[. ]+$/, '').trim().slice(0, 100) || meetingCode();
    return `${name} - ${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ` +
      `${pad(d.getHours())}-${pad(d.getMinutes())}${seconds ? '-' + pad(d.getSeconds()) : ''}${ext && '.' + ext}`;
  }

  // This recording's subfolder in the chosen folder, made on the first save (or again in a newly
  // chosen folder). Named when first needed, so the meeting's name is in the tab title by then.
  let meetingDir = null, meetingDirIn = null;
  async function recordingFolder() {
    if (meetingDirIn !== folder) {
      meetingDir = await folder.getDirectoryHandle(fileName(started, ''), { create: true });
      meetingDirIn = folder;
    }
    return meetingDir;
  }

  // Into this recording's subfolder if Chrome allows it (as inFolder, replacing a file of that
  // name), otherwise a normal download (as file; Downloads can't have subfolders).
  // Returns { where: message for the tooltip, name: the file name it was saved under }.
  async function saveFile(file, blob, inFolder = file) {
    try {
      if (await canWrite(false)) {
        const dir = await recordingFolder();
        const w = await (await dir.getFileHandle(inFolder, { create: true })).createWritable();
        await w.write(blob);
        await w.close();
        return { where: `Saved to ${folder.name} / ${dir.name}`, name: inFolder };
      }
    } catch (e) { console.warn('Capturaptor: could not write to the folder, using Downloads', e); }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = file;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    return { where: 'Saved to Downloads', name: file };
  }

  // The block's text with "[screenshot: <file>]" put in where each screenshot was taken: after the
  // word being said then, never inside the speaker's name. Meet sometimes corrects a few words
  // after showing them, so the spot is accurate to about a word.
  function withMarks(b) {
    let text = b.text;
    for (const m of [...(b.marks || [])].sort((x, y) => y.at - x.at)) { // from the end: offsets stay valid
      const nl = text.indexOf('\n');
      let at = Math.max(Math.min(m.at, text.length), nl < 0 ? text.length : nl + 1);
      while (at < text.length && !/\s/.test(text[at])) at++;
      text = `${text.slice(0, at)} [screenshot: ${m.file}] ${text.slice(at)}`;
    }
    return text;
  }

  async function write() {
    const d = new Date();
    const code = meetingCode(), title = meetingTitle();
    const header = `Meeting: ${title || code}\nCode: ${code}\n` +
      `Saved: ${d.toLocaleString()}\n`;
    const captions = blocks.map(b => {
      const [speaker, ...rest] = withMarks(b).split('\n');
      const time = b.time.toTimeString().slice(0, 8);
      const words = rest.join(' ').replace(/\s+/g, ' ').trim();
      return words ? `[${time}] ${speaker.trim()}: ${words}` : `[${time}] ${speaker.trim()}`;
    }).join('\n') || '(no captions)';
    const messages = [...chat.values()].map(m =>
      `${m.time ? `[${m.time}] ` : ''}${m.sender || 'Unknown'}: ${m.text.replace(/\n/g, '\n    ')}`
    ).join('\n') || '(no chat messages)';
    const text = `${header}\n== Captions ==\n${captions}\n\n== Chat ==\n${messages}\n`;
    return (await saveFile(fileName(d, 'txt'), new Blob([text], { type: 'text/plain;charset=utf-8' }),
      'Captions.txt')).where; // in the meeting's subfolder: one notes file, rewritten on every save
  }

  // --- Screenshot -----------------------------------------------------------------------------
  // Meet's videos are live streams, so a frame can be copied straight off the <video> element:
  // no screen-sharing prompt, full resolution, and without Meet's buttons over it.
  function mainVideo() {
    let best = null, bestArea = 0;
    for (const v of document.querySelectorAll('video')) {
      const r = v.getBoundingClientRect();
      const area = r.width * r.height;
      if (v.videoWidth && v.readyState >= 2 && area > bestArea) { best = v; bestArea = area; }
    }
    return best;
  }
  let lastShot = { stamp: '', n: 1 };
  async function screenshot() {
    const v = mainVideo();
    if (!v) return 'No video on screen to capture';
    // Who is speaking right now: the caption block that changed last, if within 10 s.
    read();
    const live = blocks.reduce((m, b) => (b.updated || 0) > (m ? m.updated : 0) ? b : m, null);
    const spot = live && Date.now() - live.updated < 10000 ? { block: live, at: live.text.length } : null;
    const c = document.createElement('canvas');
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    c.getContext('2d').drawImage(v, 0, 0);
    const blob = await new Promise(ok => c.toBlob(ok, 'image/png'));
    if (!blob) return 'Could not capture the video';
    // In the meeting folder "Screenshot - 14-12-30.png" (Windows allows no ":" in names); in
    // Downloads the meeting and date go in front, as files from many meetings end up together.
    const d = new Date();
    const stamp = `${pad(d.getHours())}-${pad(d.getMinutes())}-${pad(d.getSeconds())}`;
    const extra = stamp === lastShot.stamp ? ` (${++lastShot.n})` : ''; // same second
    if (!extra) lastShot = { stamp, n: 1 };
    const { where, name: file } = await saveFile(fileName(d, 'png', true).replace(/\.png$/, `${extra}.png`),
      blob, `Screenshot - ${stamp}${extra}.png`);
    // Mark it in the words being said, or on its own line if nobody was speaking.
    if (spot) (spot.block.marks ||= []).push({ at: spot.at, file });
    else blocks.push({ time: d, text: `(screenshot: ${file})` });
    changed = true;
    return where;
  }

  let pending = null; // a save in progress: later requests wait for it instead of starting another
  function save() {
    return pending ||= (async () => {
      label('Saving...');
      read();
      try { await readAllChat(); } catch (e) { console.warn('Capturaptor: could not read chat', e); }
      if (!blocks.length && !chat.size) return label('Nothing captured yet');
      const where = await write();
      changed = false;
      label(where);
    })().finally(() => { pending = null; });
  }

  // --- Controls at the top --------------------------------------------------------------------
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;top:12px;left:50%;transform:translateX(-50%);z-index:2147483647;display:flex;gap:6px';
  // Icons built as SVG nodes: Meet's page blocks setting innerHTML.
  const svgNS = 'http://www.w3.org/2000/svg';
  const ICONS = {
    download: 'M5 20h14v-2H5v2zM19 9h-4V3H9v6H5l7 7 7-7z',
    pause: 'M6 19h4V5H6v14zm8-14v14h4V5h-4z',
    play: 'M8 5v14l11-7z',
    folder: 'M10 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2h-8l-2-2z',
    camera: 'M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4zM9 2 7.17 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2h-3.17L15 2H9zm3 15c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5z',
    stop: 'M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.59 17.59 19 19 17.59 13.41 12z',
  };
  const mkBtn = (name, title, onclick) => {
    const b = document.createElement('button');
    b.style.cssText = 'display:flex;align-items:center;padding:6px 10px;border:0;border-radius:6px;background:#3c4043;color:#fff;cursor:pointer';
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', '16');
    svg.setAttribute('height', '16');
    svg.setAttribute('fill', 'currentColor');
    b.icon = document.createElementNS(svgNS, 'path');
    b.icon.setAttribute('d', ICONS[name]);
    svg.append(b.icon);
    b.append(svg);
    b.title = title;
    b.onclick = onclick;
    box.append(b);
    return b;
  };
  // Recording light. Animated with element.animate(): Meet's page may block added <style> tags.
  const light = document.createElement('span');
  light.style.cssText = 'display:flex;align-items:center;padding:0 9px;border-radius:6px;background:#3c4043;cursor:default';
  const dot = document.createElement('span');
  dot.style.cssText = 'width:10px;height:10px;border-radius:50%';
  light.append(dot);
  box.append(light);
  const pulse = dot.animate([{ opacity: 1 }, { opacity: 0.25 }, { opacity: 1 }],
    { duration: 1600, iterations: Infinity, easing: 'ease-in-out' });
  const LIGHT = {
    rec: ['#ea4335', 'Recording captions'],
    paused: ['#9aa0a6', 'Paused - captions are not being recorded'],
    off: ['#fbbc04', 'Not recording: no captions on screen (press c to turn them on)'],
  };
  function showLight() {
    const state = paused ? 'paused' : region() ? 'rec' : 'off';
    if (light.state === state) return;
    light.state = state;
    [dot.style.background, light.title] = LIGHT[state];
    if (state === 'rec') pulse.play(); else { pulse.cancel(); } // cancel: back to full opacity
  }

  const saveBtn = mkBtn('download', '', async () => { await chooseFolder(false); save(); });
  const SHOT_TITLE = 'Screenshot of the shared screen (or main video)';
  let shooting = false;
  const shotBtn = mkBtn('camera', SHOT_TITLE, async e => {
    if (shooting) return;
    shooting = true;
    shotBtn.style.opacity = '0.6';
    let msg;
    try {
      await chooseFolder(false);
      msg = await screenshot();
    } catch (err) {
      console.warn('Capturaptor: screenshot failed', err);
      msg = 'Screenshot failed';
    } finally { shooting = false; shotBtn.style.opacity = ''; }
    shotBtn.title = msg;
    setTimeout(() => { shotBtn.title = SHOT_TITLE; }, 2500);
  });
  // Folder for everything; this recording's subfolder is made there on the next save.
  const folderBtn = mkBtn('folder', '', async () => { await chooseFolder(true); label(); });
  const pauseBtn = mkBtn('pause', 'Pause recording captions', () => {
    read(); // bring captions up to date (or, when resuming, what to leave out) before switching
    paused = !paused;
    pauseBtn.icon.setAttribute('d', ICONS[paused ? 'play' : 'pause']);
    pauseBtn.title = paused ? 'Resume recording captions' : 'Pause recording captions';
    showLight();
  });
  mkBtn('stop', 'Stop recording and remove these buttons', () => close());
  document.body.append(box);

  // Status (saving, saved, captions off) shows in the download button's tooltip.
  let flash = '', flashUntil = 0;
  function label(msg) {
    if (msg) { flash = msg; flashUntil = Date.now() + 2500; }
    const noCaptions = !region() && ccTries >= 3;
    saveBtn.title = pending || Date.now() < flashUntil ? flash
      : noCaptions ? 'Captions are off - press c to turn them on'
      : `Save captions and chat to ${folder ? folder.name : 'Downloads'}`;
    folderBtn.title = folder ? `Saving to: ${folder.name} (click to choose another folder)`
      : 'Saving to Downloads (click to choose a folder)';
    saveBtn.style.opacity = pending ? '0.6' : '';
    showLight();
  }

  // Red hang-up button: hold the click, download (including chat), then let Meet leave the call.
  // Downloads every time, even if the download button was just clicked.
  // On window, in the capture phase, so this runs before Meet's own click handling.
  let letLeave = false;
  function onLeaveClick(e) {
    const b = e.target.closest && e.target.closest('button');
    if (!b || box.contains(b) || !isLeave(b) || letLeave) return;
    if (!blocks.length && !chat.size) return; // nothing recorded, nothing to download
    e.preventDefault();
    e.stopImmediatePropagation();
    save().finally(() => {
      const leave = b.isConnected ? b : [...document.querySelectorAll('button')].find(isLeave);
      letLeave = true;
      try { if (leave) leave.click(); } finally { letLeave = false; }
    });
  }
  window.addEventListener('click', onLeaveClick, true);

  function tick() {
    const call = inCall();
    if (call) { wasInCall = true; goneSince = 0; }
    else if (wasInCall) {
      // Call controls gone for 3 s: removed from the call or it ended. Save what's left.
      goneSince ||= Date.now();
      if (Date.now() - goneSince > 3000) { wasInCall = false; if (changed) save(); }
    }
    if (read()) ccTries = 3; // captions are on: stop trying to turn them on
    else if (call) turnOnCaptions();
    readChat();
    label();
  }

  // x button: stop everything and put Meet back the way it was.
  let closing = false;
  async function close() {
    if (closing) return;
    closing = true;
    try {
      if (pending) await pending;
    } finally {
      clearInterval(timer);
      window.removeEventListener('click', onLeaveClick, true);
      box.remove();
      if (turnedOn) turnOffCaptions();
      delete window.__meetCaptions;
      console.log('Capturaptor closed.');
    }
  }

  const timer = setInterval(tick, 1000);
  window.__meetCaptions = { save, close, timer };
  tick();
  // The bookmark click may count as a click for Chrome: ask now to allow the saved folder.
  folderLoaded.then(() => canWrite(true)).catch(() => {});
  console.log('Capturaptor is recording captions and chat. Use the buttons at the top of the page.');
})();
