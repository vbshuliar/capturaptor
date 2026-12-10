// Keeps the latest transcript of each Meet tab in chrome.storage.local and
// writes it to Downloads/Meet captions/ when the call ends, the tab closes,
// or (if Chrome was closed mid-call) the next time Chrome starts.
// Clicking the toolbar icon saves what has been captured so far without ending anything.

const key = tabId => `tab:${tabId}`;

async function save(entry, suffix = '') {
  if (!entry || !entry.transcript) return;
  const start = new Date(entry.session.startedAt);
  const pad = n => String(n).padStart(2, '0');
  const stamp = `${start.getFullYear()}-${pad(start.getMonth() + 1)}-${pad(start.getDate())}_${pad(start.getHours())}${pad(start.getMinutes())}`;
  const header =
    `Meeting: ${entry.session.title || entry.session.code}\n` +
    `Code: ${entry.session.code}\n` +
    `Started: ${start.toLocaleString()}\n` +
    `Saved: ${new Date().toLocaleString()}\n\n`;
  await chrome.downloads.download({
    url: 'data:text/plain;charset=utf-8,' + encodeURIComponent(header + entry.transcript),
    filename: `Meet captions/${stamp}_${entry.session.code}${suffix}.txt`,
    conflictAction: 'uniquify',
    saveAs: false,
  });
}

async function saveAndForget(tabId) {
  const k = key(tabId);
  const { [k]: entry } = await chrome.storage.local.get(k);
  await chrome.storage.local.remove(k);
  await save(entry);
}

chrome.runtime.onMessage.addListener((msg, sender) => {
  const tabId = sender.tab?.id;
  if (tabId == null) return;
  (async () => {
    const k = key(tabId);
    const { [k]: old } = await chrome.storage.local.get(k);
    // A new call started in this tab before the old one was saved.
    if (old && old.session.id !== msg.session.id) await saveAndForget(tabId);

    const entry = { session: msg.session, transcript: msg.transcript };
    if (msg.type === 'end') {
      await chrome.storage.local.remove(k);
      await save(entry);
    } else {
      await chrome.storage.local.set({ [k]: entry });
    }
  })();
});

chrome.tabs.onRemoved.addListener(tabId => { saveAndForget(tabId); });

// Chrome was closed during a call: save whatever was left over.
chrome.runtime.onStartup.addListener(async () => {
  const all = await chrome.storage.local.get(null);
  for (const [k, entry] of Object.entries(all)) {
    if (!k.startsWith('tab:')) continue;
    await chrome.storage.local.remove(k);
    await save(entry);
  }
});

// Toolbar icon: save the captions captured so far in this tab.
chrome.action.onClicked.addListener(async tab => {
  let entry = null;
  try {
    entry = await chrome.tabs.sendMessage(tab.id, { type: 'download' });
  } catch {
    // Not a Meet tab, or the tab was open before the extension was installed/reloaded.
  }
  if (entry?.transcript) {
    const now = new Date();
    const pad = n => String(n).padStart(2, '0');
    await save(entry, `_until-${pad(now.getHours())}${pad(now.getMinutes())}`);
    return;
  }
  await chrome.action.setBadgeBackgroundColor({ tabId: tab.id, color: '#d93025' });
  await chrome.action.setBadgeText({ tabId: tab.id, text: '!' });
  await chrome.action.setTitle({
    tabId: tab.id,
    title: 'No captions captured yet. Join a Meet call with captions on ' +
      '(reload the Meet tab if it was open before the extension was installed).',
  });
  setTimeout(() => {
    chrome.action.setBadgeText({ tabId: tab.id, text: '' });
    chrome.action.setTitle({ tabId: tab.id, title: 'Save Meet captions now' });
  }, 5000);
});
