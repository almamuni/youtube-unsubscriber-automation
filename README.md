# YouTube Unsubscriber Automation — Chrome Extension

A Chrome/Edge extension (Manifest V3) that bulk-unsubscribes from every channel on your YouTube Subscriptions page (`youtube.com/feed/channels`), using real, trusted mouse clicks (chrome.debugger + Input.dispatchMouseEvent) so YouTube accepts them.

## Features

- Opens on `youtube.com/feed/channels` with a floating control panel at the bottom right.
- Pick a speed, press **Start**, confirm — it unsubscribes channel by channel, handling the Subscribed / Unsubscribe / confirm dialog automatically.
- Uses **real mouse clicks**, not synthetic `element.click()`, which YouTube ignores.
- Stop anytime from the same panel.

## Install (developer mode)

1. Download or clone this repository — or unzip the ready-made `youtube-bulk-unsubscribe-extension.zip` from this repo.
2. Open `chrome://extensions` in Chrome and turn on **Developer mode**.
3. Click **Load unpacked** and select the extension folder (the one containing `manifest.json`).
4. Open the site, and use the extension popup / panel to start.

## Tutorial

**[Installation & presentation tutorial (PDF)](YouTube_Unsubscribe_Automation___Tutorial.pdf)** — click the link to preview the tutorial in your browser (no download needed): screenshots and step-by-step setup.

## Files

| File | Role |
|---|---|
| `manifest.json` | MV3 manifest — `debugger` permission, YouTube host access, background service worker |
| `background.js` | Service worker — trusted click engine via the debugger API |
| `content.js` | Panel UI + page automation on the Subscriptions page |

## Notes

- Unsubscribing is done on **your own account** and cannot be undone in bulk — YouTube offers no "re-subscribe all". Use it only when you really want a clean slate.
- Settings and progress stay in your browser. Nothing is sent to any third-party server.
- The packed build (`youtube-bulk-unsubscribe-extension.zip`), the tutorial PDF and the skill file in this repository are the author's own distribution files.
- `youtube-unsubscribe-Automation.skill` — the matching skill file.

## License

MIT — see `LICENSE`.
