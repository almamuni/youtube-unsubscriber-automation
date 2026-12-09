// Chrome DevTools Protocol diye asol (trusted) mouse click pathay.
const attached = new Set();

async function ensureAttached(tabId) {
  if (attached.has(tabId)) return;
  try {
    await chrome.debugger.attach({ tabId }, "1.3");
  } catch (e) {
    if (!String(e).includes("Already attached")) throw e;
  }
  attached.add(tabId);
}

const cdp = (tabId, method, params) => chrome.debugger.sendCommand({ tabId }, method, params);

chrome.debugger.onDetach.addListener((src) => attached.delete(src.tabId));
chrome.tabs.onRemoved.addListener((id) => attached.delete(id));

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  const tabId = sender.tab && sender.tab.id;
  if (tabId == null) return;

  if (msg.type === "click") {
    (async () => {
      try {
        await ensureAttached(tabId);
        const { x, y } = msg;
        await cdp(tabId, "Input.dispatchMouseEvent", { type: "mouseMoved", x, y });
        await cdp(tabId, "Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "left", buttons: 1, clickCount: 1 });
        await cdp(tabId, "Input.dispatchMouseEvent", { type: "mouseReleased", x, y, button: "left", buttons: 0, clickCount: 1 });
        sendResponse({ ok: true });
      } catch (e) {
        attached.delete(tabId);
        sendResponse({ ok: false, error: String(e) });
      }
    })();
    return true; // async response
  }

  if (msg.type === "detach") {
    attached.delete(tabId);
    chrome.debugger.detach({ tabId }).catch(() => {});
    sendResponse({ ok: true });
  }
});
