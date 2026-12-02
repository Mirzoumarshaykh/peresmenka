const $ = s => document.querySelector(s);
const ti = $("#t"), fi = $("#f"), ui = $("#u"), go = $("#go"), msg = $("#m");
ti.focus();

function submit() {
  const title = ti.value.trim();
  if (!title) { msg.className = "msg err"; msg.textContent = "Введите название."; ti.focus(); return; }
  go.disabled = true; msg.className = "msg"; msg.textContent = "Создаю…";
  chrome.runtime.sendMessage({ type: "createTask", payload: { title, first: fi.value.trim(), urgent: ui.checked } }, resp => {
    if (chrome.runtime.lastError) { go.disabled = false; msg.className = "msg err"; msg.textContent = "Расширение не ответило."; return; }
    if (resp && resp.ok) { msg.className = "msg ok"; msg.textContent = "Готово — задание создано."; ti.value = ""; fi.value = ""; ui.checked = false; setTimeout(() => window.close(), 800); }
    else if (resp && resp.status === 401) { go.disabled = false; msg.className = "msg err"; msg.innerHTML = 'Сначала войди на сайте: <a href="https://peresmenka.astrotms.com" target="_blank">открыть</a>'; }
    else { go.disabled = false; msg.className = "msg err"; msg.textContent = (resp && resp.error) || "Не удалось создать."; }
  });
}
go.onclick = submit;
ti.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); submit(); } });
fi.addEventListener("keydown", e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submit(); } });
