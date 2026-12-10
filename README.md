# Meet captions saver

A bookmarklet for Google Meet in Chrome that saves the call's captions, chat and screenshots
to a folder on your computer. Nothing is installed and nothing leaves your browser.

## What it does

Click the bookmark during a call. It turns captions on and adds a small bar at the top of the page:

- **Recording light**: pulsing red while recording, gray while paused, amber when no captions are
  on screen (so nothing is being recorded).
- **Download**: saves the captions and chat now. It also saves automatically when you click the
  red hang-up button or the call ends.
- **Screenshot**: saves a PNG of the biggest video on the page (the shared screen when someone
  presents), at full resolution and without Meet's buttons over it.
- **Folder**: choose where everything is saved. It's remembered for next time.
- **Pause / resume**: leaves out the captions said while paused.
- **Stop**: removes the bar and turns captions back off. Nothing is saved.

Each recording gets its own folder:

```
Documents/
  Weekly sync - 2026-12-10 14-05/
    Captions.txt
    Screenshot - 14-12-30.png
    Screenshot - 14-20-07.png
```

`Captions.txt` has timestamped captions, then the chat. Screenshots are marked inside the words
being said when they were taken:

```
[14:12:21] Alice: so if you look at this chart [screenshot: Screenshot - 14-12-30.png] revenue went up in Q3
```

Without a chosen folder (or if Chrome doesn't allow it), files go to Downloads instead.

## Install

Pick one:

- Open `bookmarklet.html` and drag the button to your bookmarks bar.
- Or import `bookmark-import.html` in Chrome (`chrome://bookmarks` → ⋮ → *Import bookmarks*). This
  version has a red-circle icon.

### Install with an AI coding agent

Paste this into your agent (Claude Code, Codex, Cursor, ...):

```
Install the "Meet captions saver" bookmarklet for me from
https://github.com/vbshuliar/meet-captions-saver and then teach me how to use it.

1. Clone the repository into a folder on my computer and read README.md. Don't build or change
   anything: bookmark-import.html is ready to use. Don't install anything else.
2. Give me the full path to bookmark-import.html in a form I can paste into Chrome's file picker.
   If you're running in WSL and Chrome is on Windows, use the \\wsl$\<distro>\... form.
3. Walk me through importing it, one step at a time:
   - If I already have an older version of this bookmark, delete it first.
   - Open chrome://bookmarks, click the three-dot menu at the top right, choose
     "Import bookmarks" and pick that file.
   - The bookmark is a red circle with no name. Chrome may put it inside a folder called
     "Imported": drag it straight onto the bookmarks bar. Ctrl+Shift+B (Cmd+Shift+B on Mac)
     shows the bar if it's hidden.
4. Explain how to use it in plain, non-technical words, using the README:
   - click it early in a Meet call, because captions said before that can't be recovered
   - what the recording light's colours mean
   - what each button does: download, screenshot, folder, pause, stop
   - the first save asks for a folder (it opens in Documents) and Chrome may ask to allow
     saving there; "Allow on every visit" stops it asking again
   - every meeting gets its own folder with Captions.txt and the screenshots, and screenshots
     are marked in the captions where they were taken
   - it saves by itself on hang-up or when the call ends, but reloading the tab loses
     anything not saved yet
5. Finish by asking me to try it in a test call, and help if something doesn't work.
```

## Limitations

- Meet only keeps the last few caption lines on the page, so start it early in the call. Captions
  from before you clicked it can't be recovered.
- Reloading the tab loses anything not saved yet.
- Saving to a folder uses Chrome's File System Access API (Chrome and Edge). Chrome may ask once
  per visit to allow it; choose *Allow on every visit* if offered.
- It reads Meet's page, so a Meet redesign can break it.

## Build

`console-snippet.js` is the source. After editing it, run:

```
node build-bookmarklet.js
```

This regenerates `bookmarklet.html`, `bookmark-import.html` and `red-circle.png`. The snippet can
also be pasted into the DevTools console on a Meet tab.

## Other files

- `manifest.json`, `background.js`, `content.js`: an earlier Chrome extension version that saves
  captions only. The bookmarklet replaced it.
- `debug-*.js`: diagnostics used while building it, run in the DevTools console during a call to
  inspect Meet's page structure. They report structure only, no caption or chat text.

## License

MIT
