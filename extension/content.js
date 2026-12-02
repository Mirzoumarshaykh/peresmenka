// Ловит двойное нажатие Ctrl и показывает ПЛАВАЮЩУЮ (перетаскиваемую, не блокирующую страницу)
// мини-панель создания задания. Защита от дублей — общий маркер в DOM.
(() => {
  if (window.__peresmenkaQuick) return;
  window.__peresmenkaQuick = true;

  const BASE = "https://peresmenka.astrotms.com";
  const MARK = "data-peresmenka-panel";
  let lastCtrl = 0;

  document.addEventListener("keydown", e => {
    if (e.key === "Control" && !e.repeat) {
      const now = Date.now();
      if (now - lastCtrl < 500) { lastCtrl = 0; toggle(e); }
      else lastCtrl = now;
    } else if (e.key === "Escape") {
      const p = document.querySelector("[" + MARK + "]"); if (p) p.remove();
    } else if (e.key !== "Control") {
      lastCtrl = 0;
    }
  }, true);

  // Дедуп между несколькими копиями расширения: один keydown = одно действие (по timeStamp события).
  function toggle(e) {
    const ts = String(e.timeStamp);
    if (document.documentElement.dataset.pmToggle === ts) return;
    document.documentElement.dataset.pmToggle = ts;
    const existing = document.querySelector("[" + MARK + "]");
    if (existing) existing.remove();
    else show();
  }

  function show() {
    if (document.querySelector("[" + MARK + "]")) return;
    const host = document.createElement("div");
    host.setAttribute(MARK, "1");
    host.style.cssText = "position:fixed;top:0;left:0;width:0;height:0;z-index:2147483647;";
    const shadow = host.attachShadow({ mode: "open" });
    shadow.innerHTML = `
      <style>
        :host{all:initial}
        *{box-sizing:border-box;font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif}
        .panel{position:fixed;top:84px;right:24px;width:360px;max-width:92vw;background:#1b1e24;color:#eef1f5;border:1px solid #2c3139;border-radius:14px;box-shadow:0 20px 50px rgba(0,0,0,.5);overflow:hidden}
        .hd{display:flex;align-items:center;gap:8px;padding:12px 14px;background:#20242c;cursor:move;user-select:none}
        .dot{width:9px;height:9px;border-radius:50%;background:#ffc93c}
        .ttl{font-size:14px;font-weight:700}
        .x{margin-left:auto;cursor:pointer;color:#8a93a0;background:0;border:0;font-size:20px;line-height:1;padding:0 2px}
        .bd{padding:14px}
        label{display:block;font-size:12px;color:#8a93a0;margin:8px 0 4px}
        label:first-child{margin-top:0}
        input[type=text],textarea{width:100%;background:#12151a;border:1px solid #2c3139;border-radius:10px;color:#eef1f5;padding:9px 11px;font-size:14px;outline:none}
        input[type=text]:focus,textarea:focus{border-color:#ffc93c}
        textarea{resize:vertical;min-height:58px}
        .row{display:flex;align-items:center;gap:8px;margin-top:12px}
        .chk{display:flex;align-items:center;gap:7px;font-size:13px;color:#cfd5dd;cursor:pointer}
        .btn{margin-left:auto;background:#ffc93c;color:#14161b;border:0;border-radius:10px;padding:9px 16px;font-size:14px;font-weight:700;cursor:pointer}
        .btn[disabled]{opacity:.6;cursor:default}
        .msg{font-size:13px;margin-top:10px;min-height:16px}
        .msg.ok{color:#58d6a8}.msg.err{color:#ff7a7a}
        .hint{font-size:11px;color:#6a727e;margin-top:10px}
        a{color:#ffc93c}
      </style>
      <div class="panel">
        <div class="hd"><span class="dot"></span><span class="ttl">новое задание</span><button class="x" title="Закрыть">×</button></div>
        <div class="bd">
          <label>Название задания *</label>
          <input id="t" type="text" placeholder="Что случилось / что нужно сделать" autocomplete="off">
          <label>Первый апдейт (необязательно)</label>
          <textarea id="f" placeholder="Детали, трак/трейлер, кто водитель, локация…"></textarea>
          <div class="row">
            <label class="chk"><input id="u" type="checkbox"> срочное</label>
            <button class="btn" id="go">Создать</button>
          </div>
          <div class="msg" id="m"></div>
          <div class="hint">Enter — создать · Shift+Enter — перенос · Esc — закрыть · тяни за шапку, чтобы двигать</div>
        </div>
      </div>`;
    document.documentElement.appendChild(host);
    const $ = s => shadow.querySelector(s);
    const panel = $(".panel"), ti = $("#t"), fi = $("#f"), ui = $("#u"), go = $("#go"), msg = $("#m");
    const remove = () => { window.removeEventListener("mousemove", onMove, true); window.removeEventListener("mouseup", onUp, true); host.remove(); };
    $(".x").onclick = remove;
    ti.focus();

    // перетаскивание за шапку
    let dragging = false, sx = 0, sy = 0, startL = 0, startT = 0;
    $(".hd").addEventListener("mousedown", e => {
      if (e.target.closest(".x")) return;
      const r = panel.getBoundingClientRect();
      dragging = true; sx = e.clientX; sy = e.clientY; startL = r.left; startT = r.top;
      panel.style.left = startL + "px"; panel.style.top = startT + "px"; panel.style.right = "auto";
      e.preventDefault();
    });
    function onMove(e) {
      if (!dragging) return;
      let nl = startL + (e.clientX - sx), nt = startT + (e.clientY - sy);
      nl = Math.max(0, Math.min(window.innerWidth - 80, nl));
      nt = Math.max(0, Math.min(window.innerHeight - 40, nt));
      panel.style.left = nl + "px"; panel.style.top = nt + "px";
    }
    function onUp() { dragging = false; }
    window.addEventListener("mousemove", onMove, true);
    window.addEventListener("mouseup", onUp, true);

    async function submit() {
      const title = ti.value.trim();
      if (!title) { msg.className = "msg err"; msg.textContent = "Введите название."; ti.focus(); return; }
      go.disabled = true; msg.className = "msg"; msg.textContent = "Создаю…";
      chrome.runtime.sendMessage({ type: "createTask", payload: { title, first: fi.value.trim(), urgent: ui.checked } }, resp => {
        if (chrome.runtime.lastError) { go.disabled = false; msg.className = "msg err"; msg.textContent = "Расширение не ответило. Перезагрузи его."; return; }
        if (resp && resp.ok) { msg.className = "msg ok"; msg.textContent = "Готово — задание создано."; setTimeout(remove, 900); }
        else if (resp && resp.status === 401) {
          go.disabled = false; msg.className = "msg err"; msg.innerHTML = "Сначала войди на сайте пересменки. ";
          const a = document.createElement("a"); a.textContent = "Открыть"; a.href = BASE; a.target = "_blank"; msg.appendChild(a);
        } else { go.disabled = false; msg.className = "msg err"; msg.textContent = (resp && resp.error) || "Не удалось создать."; }
      });
    }
    go.onclick = submit;
    ti.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); submit(); } });
    fi.addEventListener("keydown", e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submit(); } });
  }
})();
