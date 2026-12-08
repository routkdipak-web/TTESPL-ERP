/* TTESPL ERP v45.8 - LEDGER: "Delete All Ledger" + "Import Ledger (JSON)"  (Admin only)
   Ledger tab > Financial Tools has two new buttons:
     1. 🗑️ Delete All Ledger   - removes every bill / order from this phone AND from the cloud (backup is downloaded first, you must type DELETE)
     2. 📤 Import Ledger (JSON) - adds the bills from a file made from the Excel sale data (new customers are added, existing ones are not duplicated)
   The JSON format is: { app, type:'ledger-import', version:1, data:{ ORDERS:[...], CUSTOMERS:[...] } }  (same shape as the normal backup file) */
(function () {
  'use strict';
  var X = window.ttx; if (!X) return;
  var H = X.H, DID = 'ttLdDel', IID = 'ttLdImp', backedUp = false, busy = false, PENDING = null;
  function $(i) { return document.getElementById(i); }
  function N(x) { var v = parseFloat(x); return isNaN(v) ? 0 : v; }
  function inr(n) { return '₹' + N(n).toLocaleString('en-IN', { maximumFractionDigits: 2 }); }
  function orders() { try { return ordersData || []; } catch (e) { return []; } }
  function custs() { try { return customerDatabase || []; } catch (e) { return []; } }
  function adm() { try { return !!isAdminUser(); } catch (e) { return false; } }
  function act(a, o) { try { var A = window.ttActivity; if (A && A[a]) A[a].apply(A, o); } catch (e) {} }
  function refresh() {
    try { window.ordersData = ordersData; } catch (e) {}
    try { window.customerDatabase = customerDatabase; } catch (e) {}
    ['renderBilling:all', 'renderDashboard', 'renderOrders', 'renderCustomers'].forEach(function (s) { var p = s.split(':'); try { if (typeof window[p[0]] === 'function') window[p[0]](p[1]); } catch (e) {} });
  }
  function sums(list) { var t = 0, r = 0; list.forEach(function (o) { t += N(o.totalAmount); r += N(o.recvAmount); }); return { total: t, recv: r, due: Math.max(0, t - r) }; }
  function chunks(a, n) { var o = []; for (var i = 0; i < a.length; i += n) o.push(a.slice(i, i + n)); return o; }

  /* ================= DELETE ALL ================= */
  function openDelete() {
    if (!adm()) return X.toast('Only an Admin can do this');
    var list = orders(), s = sums(list); backedUp = false;
    var h = '<div class="ttx-note" style="border:1px solid #dc2626;background:#fef2f2;color:#991b1b"><b>⚠️ This deletes EVERY bill in the Ledger</b> – from this phone and from the cloud (all phones). It cannot be undone.</div>' +
      '<div class="ttx-note"><b>' + list.length + '</b> bills · Total ' + inr(s.total) + ' · Received ' + inr(s.recv) + ' · Due ' + inr(s.due) + '<br><small>Customers, stock, leads and services are NOT touched.</small></div>' +
      '<button class="ttx-b" data-a="bk" style="width:100%;margin-bottom:8px">⬇️ Step 1: Download backup (JSON)</button>' +
      '<div id="ldBk" class="ttx-note" style="font-size:12px">Backup not downloaded yet.</div>' +
      '<label class="ttx-f"><span>Step 2: type <b>DELETE</b> to confirm</span><input id="ldWord" autocomplete="off" autocapitalize="characters" placeholder="DELETE"></label>' +
      '<div id="ldProg" class="ttx-note" style="display:none;font-weight:700"></div>' +
      '<div class="ttx-btns"><button class="ttx-b pri" data-a="go" id="ldGo" style="flex:1;background:#dc2626;border-color:#dc2626" disabled>🗑️ Delete all ledger</button><button class="ttx-b" data-a="no">Cancel</button></div>';
    X.sheet(DID, '🗑️ Delete All Ledger', h, { z: 3950 });
    var box = $(DID), upd = function () { var g = $('ldGo'); if (g) g.disabled = busy || !(backedUp && ($('ldWord') || {}).value === 'DELETE'); };
    if (box) { box.__upd = upd; if (!box.__in) { box.__in = 1; box.addEventListener('input', function () { box.__upd && box.__upd(); }); } }
    X.bind(DID, { click: {
      bk: function () { try { downloadFullBackup(); backedUp = true; var e = $('ldBk'); if (e) { e.textContent = '✅ Backup downloaded (check your Downloads). Keep it safe.'; e.style.color = '#15803d'; } upd(); } catch (e) { X.toast('Backup failed – nothing deleted'); } },
      no: function () { if (!busy) X.close(DID); },
      go: function () { runDelete(); }
    } });
    upd();
  }
  function runDelete() {
    if (busy || !adm()) return; var ids = orders().map(function (o) { return o && o.id; }).filter(function (i) { return i != null; });
    if (!ids.length) { X.close(DID); return X.toast('Ledger is already empty'); }
    busy = true; var g = $('ldGo'); if (g) g.disabled = true;
    var pr = $('ldProg'); if (pr) pr.style.display = 'block';
    act('start', ['led', { icon: '🗑️', label: 'Deleting ledger', sub: ids.length + ' bills' }]);
    var done = 0, fail = 0, cs = window.cloudSync, parts = chunks(ids, 15);
    function say() { if (pr) pr.textContent = 'Deleting… ' + done + ' / ' + ids.length + (fail ? ' (' + fail + ' failed)' : ''); }
    say();
    parts.reduce(function (p, part) {
      return p.then(function () {
        return Promise.all(part.map(function (id) {
          if (!cs || !cs.deleteItem) { done++; return null; }
          return Promise.resolve(cs.deleteItem('ORDERS', id)).then(function () { done++; }, function () { fail++; done++; });
        })).then(say);
      });
    }, Promise.resolve()).then(function () {
      try { ordersData = []; window.ordersData = ordersData; setStored('ORDERS', []); } catch (e) { console.error(e); }
      refresh(); busy = false; act('end', ['led']); X.close(DID);
      X.toast(fail ? 'Ledger cleared on this phone. ' + fail + ' bills could not be removed from the cloud – check internet and run again' : '✅ All ledger deleted');
    }).catch(function (e) { busy = false; act('end', ['led']); X.toast('Delete stopped: ' + (e && e.message || e)); });
  }

  /* ================= IMPORT JSON ================= */
  function openImport() {
    if (!adm()) return X.toast('Only an Admin can do this');
    PENDING = null;
    var h = '<div class="ttx-note">Choose the ledger <b>JSON file</b> (made from the Excel sale data). Bills are added; a bill with the same ID is replaced; new customers are added, existing customers (same name) are not duplicated.</div>' +
      '<input type="file" id="ldFile" accept=".json,application/json" style="display:none">' +
      '<button class="ttx-b pri" data-a="pick" style="width:100%">📂 Choose JSON file</button>' +
      '<div id="ldSum" style="margin-top:10px"></div>';
    X.sheet(IID, '📤 Import Ledger (JSON)', h, { z: 3950 });
    var f = $('ldFile'); if (f) f.addEventListener('change', function () { var fl = f.files && f.files[0]; f.value = ''; if (fl) readFile(fl); });
    X.bind(IID, { click: {
      pick: function () { var e = $('ldFile'); if (e) e.click(); },
      go: function () { runImport(); },
      no: function () { if (!busy) X.close(IID); }
    } });
  }
  function readFile(fl) {
    var sum = $('ldSum'); if (sum) sum.innerHTML = '<div class="ttx-note">Reading…</div>';
    fl.text().then(function (t) {
      var j = JSON.parse(t), d = j && j.data; if (!d || !Array.isArray(d.ORDERS)) throw new Error('This is not a ledger file (ORDERS not found)');
      var bad = d.ORDERS.filter(function (o) { return !o || o.id == null || !Array.isArray(o.items); });
      if (bad.length) throw new Error(bad.length + ' bills in the file are broken (no id / items) – nothing imported');
      var have = {}; orders().forEach(function (o) { have[String(o.id)] = 1; });
      var replace = d.ORDERS.filter(function (o) { return have[String(o.id)]; }).length, s = sums(d.ORDERS);
      var dates = d.ORDERS.map(function (o) { return o.orderDate || ''; }).filter(Boolean).sort();
      PENDING = d;
      if (sum) sum.innerHTML = '<div class="ttx-note"><b>' + H(fl.name) + '</b><br><b>' + d.ORDERS.length + '</b> bills · ' + (d.CUSTOMERS || []).length + ' customers in file<br>Total ' + inr(s.total) + ' · Received ' + inr(s.recv) + ' · <b>Due ' + inr(s.due) + '</b>' +
        (dates.length ? '<br>Dates: ' + H(dates[0]) + ' → ' + H(dates[dates.length - 1]) : '') + '</div>' +
        (orders().length ? '<div class="ttx-note" style="border:1px solid #d97706;background:#fffbeb;color:#92400e;font-size:12px">Ledger already has <b>' + orders().length + '</b> bills' + (replace ? ' (' + replace + ' have the same ID and will be replaced)' : '') + '. To start fresh, use <b>Delete All Ledger</b> first.</div>' : '') +
        '<div class="ttx-btns"><button class="ttx-b pri" data-a="go" style="flex:1">✅ Import now</button><button class="ttx-b" data-a="no">Cancel</button></div><div id="ldProg2" class="ttx-note" style="display:none;font-weight:700"></div>';
    }).catch(function (e) { PENDING = null; if (sum) sum.innerHTML = '<div class="ttx-note" style="color:#b91c1c">❌ ' + H(e.message || e) + '</div>'; });
  }
  function runImport() {
    if (busy || !PENDING || !adm()) return; busy = true;
    var d = PENDING, pr = $('ldProg2'); if (pr) pr.style.display = 'block';
    act('start', ['led', { icon: '📤', label: 'Importing ledger', sub: d.ORDERS.length + ' bills' }]);
    try {
      /* orders: add / replace by id */
      var cur = orders().slice(), idx = {}; cur.forEach(function (o, i) { idx[String(o.id)] = i; });
      var emp = (typeof registeredEmployees !== 'undefined' && registeredEmployees) || [];
      d.ORDERS.forEach(function (o) {
        var c = JSON.parse(JSON.stringify(o)); c.importedAt = new Date().toISOString();
        /* "Dipak" in the file -> the registered employee "DIPAK KUMAR ROUT" (first-name match) so staff filters/reports line up */
        var b = String(c.bookedBy || '').trim().toLowerCase();
        if (b) { var m = emp.filter(function (e) { return String(e.name || '').trim().toLowerCase() === b; })[0] || emp.filter(function (e) { return String(e.name || '').trim().toLowerCase().split(/\s+/)[0] === b; })[0]; if (m) c.bookedBy = m.name; }
        var p = idx[String(c.id)]; if (p === undefined) { idx[String(c.id)] = cur.length; cur.push(c); } else cur[p] = c;
      });
      cur.sort(function (a, b) { return String(b.orderDate || '').localeCompare(String(a.orderDate || '')); });
      ordersData = cur; window.ordersData = cur; setStored('ORDERS', cur);
      /* customers: add only if no customer with the same name exists */
      var cc = custs().slice(), names = {}; cc.forEach(function (c) { names[String(c.name || '').trim().toLowerCase()] = 1; });
      var addC = 0; (d.CUSTOMERS || []).forEach(function (c) { var k = String(c && c.name || '').trim().toLowerCase(); if (!k || names[k]) return; names[k] = 1; cc.unshift(c); addC++; });
      if (addC) { customerDatabase = cc; window.customerDatabase = cc; setStored('CUSTOMERS', cc); }
      if (pr) pr.textContent = 'Saved on this phone. Syncing to cloud…';
      var cs = window.cloudSync, sync = (cs && cs.pushKey) ? Promise.all([cs.pushKey('ORDERS', cur)].concat(addC ? [cs.pushKey('CUSTOMERS', cc)] : [])) : Promise.resolve();
      Promise.resolve(sync).then(function () { return null; }, function (e) { return e || new Error('cloud'); }).then(function (err) {
        refresh(); busy = false; PENDING = null; act('end', ['led']); X.close(IID);
        X.toast(err ? '✅ Imported ' + d.ORDERS.length + ' bills on this phone. Cloud sync did not finish – open the app with internet and it will retry' : '✅ Imported ' + d.ORDERS.length + ' bills' + (addC ? ' + ' + addC + ' new customers' : ''));
      });
    } catch (e) { busy = false; act('end', ['led']); var s = $('ldSum'); if (s) s.innerHTML = '<div class="ttx-note" style="color:#b91c1c">❌ ' + H(e.message || e) + '</div>'; }
  }

  window.ttLedgerDeleteAll = openDelete; window.ttLedgerImportJson = openImport;
  function vis() { ['ttLedDelBtn', 'ttLedImpBtn'].forEach(function (i) { var b = $(i); if (b) b.style.display = adm() ? '' : 'none'; }); }
  vis(); document.addEventListener('DOMContentLoaded', vis); setInterval(vis, 3000);
})();
