(() => {
  if (window.__ytUnsubAllLoaded) return;
  window.__ytUnsubAllLoaded = true;

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const isVisible = (el) => !!el && el.getClientRects().length > 0;
  const txt = (el) => ((el.innerText || el.textContent || "") + " " + (el.getAttribute?.("aria-label") || "")).trim();
  const labelOf = (b) => {
    const t = (b.innerText || b.textContent || "").trim();
    return t || (b.getAttribute("aria-label") || "").trim();
  };

  let running = false;
  let count = 0;
  const GAPS = { normal: 500, fast: 200, turbo: 50 }; // ms between channels
  let speed = "fast";

  // ---------- UI panel ----------
  const panel = document.createElement("div");
  panel.style.cssText =
    "position:fixed;right:16px;bottom:16px;z-index:999999;background:#212121;color:#fff;" +
    "padding:12px 14px;border-radius:12px;font:14px Roboto,Arial,sans-serif;" +
    "box-shadow:0 4px 16px rgba(0,0,0,.5);display:none;min-width:210px";
  panel.innerHTML = `
    <div style="font-weight:600;margin-bottom:6px">Unsubscribe All</div>
    <div id="yua-status" style="margin-bottom:8px;opacity:.85;white-space:pre-line">Ready</div>
    <select id="yua-speed" style="width:100%;margin-bottom:8px;padding:6px;border-radius:8px;background:#333;color:#fff;border:0">
      <option value="normal">Speed: Normal (safe)</option>
      <option value="fast" selected>Speed: Fast</option>
      <option value="turbo">Speed: Turbo (risky)</option>
    </select>
    <button id="yua-btn" style="width:100%;padding:8px;border:0;border-radius:18px;background:#cc0000;color:#fff;font-weight:600;cursor:pointer">Start</button>`;
  document.documentElement.appendChild(panel);
  const statusEl = panel.querySelector("#yua-status");
  const btn = panel.querySelector("#yua-btn");
  const speedSel = panel.querySelector("#yua-speed");
  speedSel.addEventListener("change", () => (speed = speedSel.value));
  const setStatus = (s) => (statusEl.textContent = s);

  const onChannelsPage = () => location.pathname.startsWith("/feed/channels");
  setInterval(() => {
    panel.style.display = onChannelsPage() ? "block" : "none";
    if (!onChannelsPage() && running) stop("Stopped (page changed)");
  }, 1000);

  function stop(msg) {
    running = false;
    btn.textContent = "Start";
    setStatus(msg || `Stopped. Unsubscribed: ${count}`);
    try { chrome.runtime.sendMessage({ type: "detach" }); } catch (_) {}
  }

  btn.addEventListener("click", () => {
    if (running) return stop();
    if (!confirm("Ei page-er SOB channel unsubscribe hobe. Ei kaj undo kora jabe na. Continue?")) return;
    running = true;
    count = 0;
    btn.textContent = "Stop";
    run();
  });

  // ---------- trusted (real) click via background/debugger ----------
  async function trustedClick(el) {
    const r = el.getBoundingClientRect();
    const x = Math.round(r.left + r.width / 2);
    const y = Math.round(r.top + r.height / 2);
    try {
      const res = await chrome.runtime.sendMessage({ type: "click", x, y });
      if (res && res.ok) return true;
      console.warn("[YUA] trusted click failed:", res && res.error);
    } catch (e) {
      console.warn("[YUA] message error:", e);
    }
    el.click(); // fallback
    return false;
  }

  // ---------- helpers ----------
  const getRows = () => [...document.querySelectorAll("ytd-channel-renderer")].filter((r) => !r.dataset.yuaSkip);

  const findSubscribedButton = (row) =>
    [...row.querySelectorAll("button")].find((b) => /subscribed/i.test(txt(b)) && isVisible(b)) || null;

  const findMenuItem = () =>
    [...document.querySelectorAll(
      "ytd-menu-service-item-renderer, tp-yt-paper-item, yt-list-item-view-model, [role='menuitem'], [role='option'], tp-yt-paper-listbox *"
    )].find((el) => isVisible(el) && /^unsubscribe$/i.test((el.innerText || el.textContent || "").trim())) || null;

  // "Cancel" + "Unsubscribe" ek sathe thakle seta confirm dialog
  function findConfirm() {
    const all = [...document.querySelectorAll("button, [role='button']")].filter(isVisible);
    const unsubs = all.filter((b) => /^unsubscribe$/i.test(labelOf(b)) && !b.closest("ytd-channel-renderer"));
    for (const u of unsubs.reverse()) {
      let el = u.parentElement;
      for (let i = 0; i < 8 && el; i++, el = el.parentElement) {
        const hasCancel = [...el.querySelectorAll("button, [role='button']")].some(
          (c) => c !== u && isVisible(c) && /^cancel$/i.test(labelOf(c))
        );
        if (hasCancel) return u;
      }
    }
    return null;
  }

  async function waitFor(fn, timeout = 3000, step = 25) {
    const end = Date.now() + timeout;
    while (Date.now() < end) {
      const v = fn();
      if (v) return v;
      await sleep(step);
    }
    return null;
  }

  async function unsubscribeRow(row) {
    row.scrollIntoView({ block: "center" });
    await sleep(80);

    const subBtn = findSubscribedButton(row);
    if (!subBtn) return false;
    await trustedClick(subBtn);

    // 1) dropdown menu -> "Unsubscribe"
    const menuItem = await waitFor(findMenuItem, 2500);
    if (!menuItem) {
      await trustedClick(document.body.querySelector("#masthead") || document.body);
      return false;
    }
    await sleep(120); // menu animation
    await trustedClick(findMenuItem() || menuItem);

    // 2) confirm dialog -> "Unsubscribe"
    if (!(await waitFor(findConfirm, 3000))) return false;
    await sleep(250); // dialog animation

    for (let attempt = 0; attempt < 4; attempt++) {
      const b = findConfirm();
      if (!b) break;
      await trustedClick(b);
      await waitFor(() => !findConfirm(), 900);
    }
    if (findConfirm()) return false;

    // 3) row gayeb / unsubscribed hoyeche kina
    await waitFor(() => !document.body.contains(row) || !findSubscribedButton(row), 2000);
    return true;
  }

  async function run() {
    let emptyTries = 0;
    while (running) {
      const rows = getRows();
      if (rows.length === 0) {
        window.scrollTo(0, document.documentElement.scrollHeight);
        await sleep(1000);
        emptyTries++;
        setStatus(`Loading more...\nUnsubscribed: ${count}`);
        if (emptyTries >= 5) break;
        continue;
      }
      emptyTries = 0;

      const row = rows[0];
      const name = row.querySelector("#text, #channel-title, h3")?.textContent?.trim() || "channel";
      setStatus(`Unsubscribing: ${name.slice(0, 22)}\nDone: ${count}`);
      let ok = false;
      try {
        ok = await unsubscribeRow(row);
      } catch (e) {
        console.warn("[YUA]", e);
      }
      if (ok) count++;
      else row.dataset.yuaSkip = "1"; // fail hole skip kore porerta-te jao
      await sleep(GAPS[speed]);
    }
    if (running) stop(`Finished. Unsubscribed: ${count}`);
  }
})();
