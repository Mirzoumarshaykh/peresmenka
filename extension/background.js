// Фоновый воркер: ходит в API пересменки под сессией пользователя (кука отправляется
// автоматически благодаря host_permissions). Секреты не хранит.
const BASE = "https://peresmenka.astrotms.com";

async function api(path, method, body) {
  const res = await fetch(BASE + "/api" + path, {
    method: method || "GET",
    credentials: "include",
    headers: { "content-type": "application/json", "x-ps": "1" },
    body: body ? JSON.stringify(body) : undefined
  });
  let data = {};
  try { data = await res.json(); } catch (e) {}
  return { ok: res.ok, status: res.status, data };
}

// Внедряем content-скрипт в уже открытые вкладки (при установке/обновлении и запуске),
// иначе горячая клавиша не работает на вкладках, открытых до установки, — пока их не перезагрузят.
function injectExisting() {
  if (!chrome.scripting || !chrome.tabs) return;
  chrome.tabs.query({}, tabs => {
    for (const t of tabs || []) {
      if (!t.id || !t.url || !/^https?:/.test(t.url)) continue;
      chrome.scripting.executeScript({ target: { tabId: t.id }, files: ["content.js"] }).catch(() => {});
    }
  });
}
chrome.runtime.onInstalled.addListener(injectExisting);
chrome.runtime.onStartup.addListener(injectExisting);

// Глобальная горячая клавиша (работает даже когда Chrome свёрнут / на новой вкладке):
// открываем отдельное маленькое окно создания задания.
function openQuickWindow() {
  chrome.windows.create({ url: chrome.runtime.getURL("popup.html"), type: "popup", width: 420, height: 400, focused: true });
}
if (chrome.commands && chrome.commands.onCommand) {
  chrome.commands.onCommand.addListener(cmd => { if (cmd === "open_quick_task") openQuickWindow(); });
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg && msg.type === "whoami") {
    api("/state", "GET").then(r => {
      sendResponse(r.ok ? { ok: true, me: r.data.me } : { ok: false, status: r.status });
    }).catch(e => sendResponse({ ok: false, error: String(e) }));
    return true;
  }
  if (msg && msg.type === "createTask") {
    api("/tasks", "POST", msg.payload).then(r => {
      sendResponse(r.ok ? { ok: true, id: r.data.id } : { ok: false, status: r.status, error: (r.data && r.data.error) || ("Ошибка " + r.status) });
    }).catch(e => sendResponse({ ok: false, error: String(e) }));
    return true;
  }
});
