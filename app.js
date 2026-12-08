const $ = (id) => document.getElementById(id);
const STORAGE_KEY = "dns-price-tracker-v1";
let products = loadProducts();
let activeProductId = null;

function loadProducts() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]"); }
  catch { return []; }
}
function save() { localStorage.setItem(STORAGE_KEY, JSON.stringify(products)); }
function money(value) {
  return new Intl.NumberFormat("ru-RU", {maximumFractionDigits: 2}).format(value) + " ₽";
}
function safeUrl(value) {
  try {
    const u = new URL(value);
    return ["http:", "https:"].includes(u.protocol) ? u.href : "";
  } catch { return ""; }
}
function render() {
  $("totalCount").textContent = products.length;
  $("downCount").textContent = products.filter(p => p.history.length > 1 && p.history.at(-1).price < p.history[0].price).length;
  const allPrices = products.flatMap(p => p.history.map(h => h.price));
  $("lowestPrice").textContent = allPrices.length ? money(Math.min(...allPrices)) : "—";
  $("productCountLabel").textContent = `${products.length} ${products.length === 1 ? "товар" : "товаров"}`;
  $("emptyState").hidden = products.length > 0;
  $("productList").innerHTML = "";
  products.forEach(p => {
    const first = p.history[0].price, current = p.history.at(-1).price;
    const delta = current - first;
    const article = document.createElement("article");
    article.className = "product-card";
    const info = document.createElement("div");
    const name = document.createElement("div"); name.className = "product-name"; name.textContent = p.name;
    const url = document.createElement("a"); url.className = "product-url"; url.textContent = p.url || "Ссылка не указана";
    if (p.url) { url.href = p.url; url.target = "_blank"; url.rel = "noopener noreferrer"; }
    const line = document.createElement("div"); line.className = "price-line";
    const price = document.createElement("span"); price.className = "price"; price.textContent = money(current);
    const change = document.createElement("span"); change.className = "change" + (delta > 0 ? " up" : "");
    change.textContent = delta === 0 ? "Без изменений" : `${delta < 0 ? "↓ " : "↑ "}${money(Math.abs(delta))} с первой записи`;
    line.append(price, change); info.append(name, url, line);
    const actions = document.createElement("div"); actions.className = "product-actions";
    const historyBtn = document.createElement("button"); historyBtn.className = "secondary-btn"; historyBtn.textContent = "История цен"; historyBtn.onclick = () => openHistory(p.id);
    const deleteBtn = document.createElement("button"); deleteBtn.className = "danger-btn"; deleteBtn.textContent = "Удалить"; deleteBtn.onclick = () => removeProduct(p.id);
    actions.append(historyBtn, deleteBtn); article.append(info, actions); $("productList").append(article);
  });
}
$("addForm").addEventListener("submit", e => {
  e.preventDefault();
  const name = $("productName").value.trim(), urlRaw = $("productUrl").value.trim(), price = Number($("productPrice").value);
  if (!name || !Number.isFinite(price) || price <= 0) return;
  if (urlRaw && !safeUrl(urlRaw)) { alert("Укажи корректную ссылку с http:// или https://"); return; }
  products.unshift({id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()), name, url: safeUrl(urlRaw), history: [{date: new Date().toISOString(), price}]});
  save(); render(); e.target.reset();
});
function removeProduct(id) {
  const p = products.find(x => x.id === id);
  if (!p || !confirm(`Удалить «${p.name}» и всю историю цен?`)) return;
  products = products.filter(x => x.id !== id); save(); render();
  if (activeProductId === id) $("historyDialog").close();
}
function openHistory(id) {
  activeProductId = id;
  const p = products.find(x => x.id === id); if (!p) return;
  $("dialogTitle").textContent = p.name;
  $("newPrice").value = p.history.at(-1).price;
  drawChart(p.history);
  const values = p.history.map(x => x.price);
  $("historySummary").innerHTML = `<span>Текущая<b>${money(values.at(-1))}</b></span><span>Минимум<b>${money(Math.min(...values))}</b></span><span>Максимум<b>${money(Math.max(...values))}</b></span><span>Записей<b>${values.length}</b></span>`;
  $("historyRows").innerHTML = [...p.history].reverse().map(h => `<div class="history-row"><span>${new Date(h.date).toLocaleString("ru-RU")}</span><b>${money(h.price)}</b></div>`).join("");
  $("historyDialog").showModal();
}
function drawChart(history) {
  const svg = $("priceChart"), ns = "http://www.w3.org/2000/svg";
  svg.replaceChildren();
  const vals = history.map(x => x.price), min = Math.min(...vals), max = Math.max(...vals);
  const range = max - min || 1, x0 = 42, x1 = 615, y0 = 18, y1 = 205;
  const points = vals.map((v,i) => [x0 + (history.length === 1 ? (x1-x0)/2 : i*(x1-x0)/(history.length-1)), y1 - ((v-min)/range)*(y1-y0)]);
  for (let i=0;i<4;i++) {
    const y = y0 + i*(y1-y0)/3, line = document.createElementNS(ns,"line");
    line.setAttribute("x1",x0); line.setAttribute("x2",x1); line.setAttribute("y1",y); line.setAttribute("y2",y); line.setAttribute("stroke","#293a53"); line.setAttribute("stroke-dasharray","4 5"); svg.append(line);
  }
  const path = document.createElementNS(ns,"polyline");
  path.setAttribute("points",points.map(p=>p.join(",")).join(" ")); path.setAttribute("fill","none"); path.setAttribute("stroke","#80aaff"); path.setAttribute("stroke-width","4"); path.setAttribute("stroke-linecap","round"); path.setAttribute("stroke-linejoin","round"); svg.append(path);
  points.forEach((p,i) => { const c=document.createElementNS(ns,"circle"); c.setAttribute("cx",p[0]); c.setAttribute("cy",p[1]); c.setAttribute("r",history.length===1?6:4); c.setAttribute("fill","#53dda0"); svg.append(c); });
  const labels = [money(max), money(min)];
  labels.forEach((t,i)=>{const tx=document.createElementNS(ns,"text");tx.textContent=t;tx.setAttribute("x",x0);tx.setAttribute("y",i===0?12:232);tx.setAttribute("fill","#91a4bd");tx.setAttribute("font-size","11");svg.append(tx);});
}
$("updateForm").addEventListener("submit", e => {
  e.preventDefault();
  const p = products.find(x => x.id === activeProductId), price = Number($("newPrice").value);
  if (!p || !Number.isFinite(price) || price <= 0) return;
  p.history.push({date:new Date().toISOString(),price}); save(); render(); openHistory(p.id);
});
$("closeDialog").onclick = () => $("historyDialog").close();
$("historyDialog").addEventListener("click", e => { if (e.target === $("historyDialog")) $("historyDialog").close(); });
render();
