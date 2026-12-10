// Builds from console-snippet.js:  node build-bookmarklet.js
//  - bookmarklet.html: page with a button to drag to the bookmarks bar
//  - bookmark-import.html: the same bookmark with a red-circle icon, for Chrome's bookmark import
//    (dragging can't set an icon on a javascript: bookmark; importing a bookmarks file can carry one)
const fs = require('fs');
const zlib = require('zlib');
const path = require('path');
const src = fs.readFileSync(path.join(__dirname, 'console-snippet.js'), 'utf8');
// Drop full-line and trailing // comments (the script has no "//" inside strings).
const code = src.split('\n')
  .map(l => l.replace(/(^|\s)\/\/.*$/, '').trimEnd())
  .filter(l => l.trim()).join('\n');
new Function(code); // syntax check of what goes into the bookmark
const url = 'javascript:' + encodeURIComponent(code);
const html = `<!doctype html><meta charset="utf-8"><title>Capturaptor</title>
<body style="font:15px sans-serif;max-width:640px;margin:40px auto;line-height:1.5">
<h2>Capturaptor</h2>
<p>Free Google Meet recorder: saves Meet's own captions, chat and screenshots to a folder on your computer.</p>
<p>Drag this button to your bookmarks bar (Ctrl+Shift+B shows the bar). If you already have an older one, delete it first.</p>
<p><a href="${url}" style="display:inline-block;padding:8px 14px;background:#1a73e8;color:#fff;border-radius:6px;text-decoration:none">&#x1F534;</a></p>
<ol>
<li>Join the Meet call and click the red circle bookmark in the bookmarks bar, early in the call.</li>
<li>It turns captions on (they stay on screen as usual) and shows three gray buttons at the top
of the page: download <b>&#x2B07;</b>, screenshot <b>&#x1F4F7;</b>, folder <b>&#x1F4C1;</b>, pause <b>&#x23F8;</b> and stop <b>&#x2715;</b>.
Hover over the download button to see its status (saving, saved, captions off).</li>
<li>The dot to the left of the buttons shows what it's doing: <b style="color:#ea4335">pulsing red</b> while
recording captions, <b style="color:#9aa0a6">gray</b> while paused, and <b style="color:#e3a700">amber</b> when there are no
captions on screen, so nothing is being recorded (press c to turn them back on).</li>
<li>The screenshot button saves a .png of the biggest video on the page: the shared screen when someone
is presenting, otherwise the main speaker. It's taken from the video itself, at full resolution and
without Meet's buttons over it, and saved into the same folder. The notes mark each screenshot inside
the words being said when you took it, e.g. <i>[14:52:10] Alice: so if you look at this chart
[screenshot: Screenshot - 14-52-30.png] revenue went up</i>. If nobody was speaking, it gets
its own line. Screenshots are named by the time they were taken (<i>Screenshot - 14-52-30.png</i>),
and caption times include seconds to match.</li>
<li>Pause leaves out the captions said until you click it again (it shows <b>&#x25B6;</b> while paused).
The chat isn't paused: Meet keeps the whole chat history anyway.</li>
<li>Click the folder button to choose where everything is saved (notes and screenshots). The picker opens
in Documents, so to save there just click <i>Select folder</i>. It's remembered
for next time; hover over the button to see the current folder, click it again to change it. If you haven't
chosen one yet, the first download or screenshot click asks for it.
Each recording gets its own folder inside it, named after the meeting and when you started recording
(e.g. <i>Weekly sync - 2026-12-10 14-05</i>), with the notes (<i>Captions.txt</i>, captions and chat) and the screenshots together.
The notes file is updated on every save. (In Downloads, without a chosen folder, files sit loose as before.)
Chrome may ask once per call to allow saving there (choose "Allow on every visit" if offered).
Without a folder, files go to Downloads.</li>
<li>A .txt file is saved when you click the red hang-up button, when the call ends,
or whenever you click the download button. The file has the captions, then the chat
(the chat panel opens for a moment while saving so Meet shows the whole history).</li>
<li>To stop it, click <b>&#x2715;</b>. It stops straight away without saving or asking, turns
captions back off (if it turned them on) and removes its buttons. Click the bookmark again to restart.</li>
</ol>
<p>Meet only keeps the last few lines on screen, so it can't recover captions from before you clicked it,
and reloading the tab clears what it collected.</p>
</body>`;
fs.writeFileSync(path.join(__dirname, 'bookmarklet.html'), html);
console.log('bookmarklet.html written, bookmark length', url.length);

// --- Red-circle icon (32x32 PNG, anti-aliased) ---------------------------------------------
function png(size, pixel) {
  const crcTable = [...Array(256)].map((_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const crc = buf => { let c = ~0; for (const b of buf) c = crcTable[(c ^ b) & 255] ^ (c >>> 8); return ~c >>> 0; };
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const c = Buffer.alloc(4); c.writeUInt32BE(crc(td));
    return Buffer.concat([len, td, c]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6; // 8-bit RGBA
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    pixel(x, y).forEach((v, i) => { raw[y * (size * 4 + 1) + 1 + x * 4 + i] = v; });
  }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
const SIZE = 32, R = 13;
const icon = png(SIZE, (x, y) => {
  // 4x4 supersampling for a smooth edge.
  let cover = 0;
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    const dx = x + (i + 0.5) / 4 - SIZE / 2, dy = y + (j + 0.5) / 4 - SIZE / 2;
    if (dx * dx + dy * dy <= R * R) cover++;
  }
  return [229, 57, 53, Math.round(255 * cover / 16)]; // #e53935
});
fs.writeFileSync(path.join(__dirname, 'red-circle.png'), icon);

// Netscape bookmarks file, the format Chrome imports. No title, so the bar shows only the icon.
const importHtml = `<!DOCTYPE NETSCAPE-Bookmark-file-1>
<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">
<TITLE>Bookmarks</TITLE>
<H1>Bookmarks</H1>
<DL><p>
    <DT><H3 PERSONAL_TOOLBAR_FOLDER="true">Bookmarks bar</H3>
    <DL><p>
        <DT><A HREF="${url}" ICON="data:image/png;base64,${icon.toString('base64')}"></A>
    </DL><p>
</DL><p>
`;
fs.writeFileSync(path.join(__dirname, 'bookmark-import.html'), importHtml);
console.log('bookmark-import.html and red-circle.png written');
