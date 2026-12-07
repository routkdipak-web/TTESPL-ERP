/* Top-level helper functions that other modules call while loading (kept first so load order works). */

/* v42 (B1): local (IST) calendar date. toISOString() is UTC, which is YESTERDAY between 00:00 and 05:30 IST. */
function ttYmd(d) { d = d || new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function ttToday() { return ttYmd(new Date()); }


function openQuotationModal() {
  openQuotationModalBase();
  var e = document.getElementById('quotEditId');
  if (e) e.value = '';
  ttUpdateQuotSerialLabel();
}

/* v42 (A2/A3): ids like ORD-4821 / LEAD-7305 / SRV-1190. 4 digits = 9000 slots (was 900) and a number that already exists is never reused. */
function ttUniqueId(prefix, list) {
  var used = {}; (list || []).forEach(function (o) { if (o && o.id != null) used[String(o.id).toLowerCase()] = 1; });
  for (var i = 0; i < 200; i++) { var id = prefix + Math.floor(1000 + Math.random() * 9000); if (!used[id.toLowerCase()]) return id; }
  for (var n = 10000; n < 10000000; n++) { var id2 = prefix + n; if (!used[id2.toLowerCase()]) return id2; }
  return prefix + Date.now();
}
/* v42 (B2): put the stock back when a Delivered bill is deleted */
function ttRestoreStockForOrder(o) {
  try {
    if (!o || o.status !== 'Delivered' || o.stockRestored || typeof sampleInventory === 'undefined') return;
    var used = Array.isArray(o.stockUsed) ? o.stockUsed : (o.items || []).map(function (it) { var p = sampleInventory.find(function (x) { return x.id === it.id; }) || sampleInventory.find(function (x) { return x.name === it.name; }); return p ? { id: p.id, qty: Number(it.qty) || 0 } : null; }).filter(Boolean);
    var n = 0;
    used.forEach(function (u) { var p = sampleInventory.find(function (x) { return x.id === u.id; }); if (p) { p.stock = (Number(p.stock) || 0) + (Number(u.qty) || 0); n++; } });
    if (n) { setStored('INVENTORY', sampleInventory); if (typeof renderStockList === 'function') renderStockList(); }
    o.stockRestored = true;
  } catch (e) { console.warn('ttRestoreStockForOrder', e); }
}
