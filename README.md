# Capturaptor 🦖

For quick start - Paste this into your AI coding agent (Claude Code, Codex, Cursor, ...):

```
Install the "Capturaptor" bookmarklet for me from
https://github.com/vbshuliar/capturaptor and then teach me how to use it.
It's a bookmark for Google Meet in Chrome that saves the call's captions, chat and
screenshots to a folder on my computer. It costs nothing and needs nothing: it just reuses
Meet's own free captions, with no transcription service, AI, server, account or extension.
It never records audio (or video): it only copies the caption text Meet already shows on screen.

1. Clone the repository into a folder on my computer. Don't build or change anything:
   bookmark-import.html is ready to use. Don't install anything else.
2. Give me the full path to bookmark-import.html in a form I can paste into Chrome's file picker.
   If you're running in WSL and Chrome is on Windows, use the \\wsl$\<distro>\... form.
3. Walk me through importing it, one step at a time:
   - If I already have an older version of this bookmark, delete it first.
   - Open chrome://bookmarks, click the three-dot menu at the top right, choose
     "Import bookmarks" and pick that file.
   - The bookmark is a red circle with no name. Chrome may put it inside a folder called
     "Imported": drag it straight onto the bookmarks bar. Ctrl+Shift+B (Cmd+Shift+B on Mac)
     shows the bar if it's hidden.
4. Explain how to use it in plain, non-technical words:
   - Make clear it never records audio: it only saves the text of Meet's captions.
   - Click it early in a Meet call: it turns captions on and adds a small bar at the top of
     the page. Captions said before you click it can't be recovered.
   - The dot on the bar: pulsing red = recording, gray = paused, amber = no captions on
     screen, so nothing is being recorded (press c to turn captions back on).
   - Buttons: download (save now), screenshot (saves the shared screen, or the biggest video,
     at full quality), folder (choose where to save), pause/resume, stop (removes the bar,
     saves nothing).
   - The first save asks for a folder (the picker opens in Documents). Chrome may ask to
     allow saving there; "Allow on every visit" stops it asking again.
   - Every meeting gets its own folder with Captions.txt (captions with times, then the chat)
     and the screenshots.
   - Screenshots are linked to the captions: Captions.txt marks each one inside the words
     being said when it was taken, e.g.
     [14:12:21] Alice: look at this chart [screenshot: Screenshot - 14-12-30.png] it went up
     so you can see what was being discussed on each screenshot.
   - It saves by itself when you hang up or the call ends, but reloading the tab loses
     anything not saved yet.
5. Finish by asking me to try it in a test call, and help if something doesn't work.
```

## Important

- **It never records audio.** No microphone, no sound, no video recording. It works purely with
  the captions Google Meet already shows on screen, copying their text as it appears.
  Screenshots are single still images, taken only when you click the button.
- **Free, and nothing to run.** No subscription, no AI, no transcription service, no server, no
  extension, no account. Meet already makes the captions for free; this just saves them, plus the
  chat and screenshots, from your own browser tab. That's it.
- **Private:** everything stays on your computer. Nothing is sent anywhere.
- **Start early:** Meet only keeps the last few caption lines on the page, so earlier captions
  can't be recovered.
- **Chrome or Edge** on a computer. Saving to a folder needs Chrome's file access; without it,
  files go to Downloads.
- **Tell people** you're saving the captions, where that's expected or required.
- It reads Meet's page, so a Meet redesign can break it.

Source: `console-snippet.js`. Rebuild the bookmarks after editing it with `node build-bookmarklet.js`.
License: MIT.
