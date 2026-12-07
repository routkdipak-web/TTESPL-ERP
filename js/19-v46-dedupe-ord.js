/* TTESPL ERP module: 19-v46-dedupe-ord.js
   Data Backup & Import > "Remove duplicate old app bills (ORD-xxxx)".
   After the Excel ledger is imported, bills that were made inside the app (ORD-xxxx) show twice: once as the imported bill, once as ORD-xxxx.
   For every ORD-xxxx bill that has ONE clear twin in the imported ledger (same date + same amount + same customer):
     1) the delivery / payment details the twin is missing are copied onto the twin (nothing the twin already has is overwritten, amounts never change),
     2) the ORD-xxxx copy is removed (this phone + cloud). Stock is NOT touched (the sale really happened; the Excel import never deducts stock).
   Unclear ones (no twin, several twins, or payment receipts that would be lost) are left exactly as they are. A backup of every removed bill is downloaded first. */
(function () {
  'use strict';
  function isImported(o) {
    if (!o) return false;
    if (String(o.payMode || '') === 'Imported') return true;
    return (o.auditTrail || []).some(function (a) { return /Imported from Excel ledger/i.test(String(a && a.note || '')); });
  }
  function nk(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]/g, ''); }
  function l10(p) { return String(p || '').replace(/\D/g, '').slice(-10); }
  var STOP = { car: 1, care: 1, spa: 1, wash: 1, service: 1, centre: 1, center: 1, auto: 1, motors: 1, the: 1, private: 1, limited: 1, detailing: 1, shine: 1 };
  function toks(s) { return (String(s || '').toLowerCase().match(/[a-z0-9]+/g) || []).filter(function (t) { return t.length > 2 && !STOP[t]; }); }
  function sameCustomer(a, b) {
    var pa = l10(a.phone), pb = l10(b.phone);
    if (pa.length === 10 && pa === pb) return true;
    var ka = nk(a.customerName), kb = nk(b.customerName);
    if (!ka || !kb) return false;
    if (ka === kb || ka.indexOf(kb) >= 0 || kb.indexOf(ka) >= 0) return true;
    var ta = toks(a.customerName), tb = toks(b.customerName);
    return ta.some(function (t) { return tb.indexOf(t) >= 0; });
  }
  function dset(o) { return [o.orderDate, o.deliveredDate, o.deliveryDate].filter(Boolean); }
  function sameDate(a, b) { var s = dset(b); return dset(a).some(function (d) { return s.indexOf(d) >= 0; }); }
  function sameAmount(ord, twin) {
    var t = Number(twin.totalAmount) || 0, o = Number(ord.totalAmount) || 0, c = Number(ord.courierCharge) || 0;
    return Math.abs(t - o) <= 1 || (c > 0 && Math.abs(t - (o - c)) <= 1);
  }
  function paySum(o) { return (Array.isArray(o.payments) ? o.payments : []).reduce(function (s, p) { return s + (Number(p && p.amount) || 0); }, 0); }
  function empty(v) { return v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length); }

  var FILL = ['deliveredBy', 'deliveredAt', 'deliveryProofPhoto', 'deliveryProofPhotos', 'invMeta', 'invoiceNo', 'billType', 'needBillNo',
    'payFollowupDate', 'payFollowupNote', 'prevDueOn', 'prevDueAmt', 'pubToken', 'mergeFlag'];
  var PAYF = ['payments', 'payProofs', 'lastPaymentDate', 'lastPaymentProof', 'lastPaymentProofs'];

  function plan() {
    var ords = ordersData.filter(function (o) { return o && o.status === 'Delivered' && /^ORD-/.test(String(o.id)) && !isImported(o); });
    var twins = ordersData.filter(function (o) { return o && o.status === 'Delivered' && isImported(o); });
    var cand = new Map(), rev = new Map();
    ords.forEach(function (o) {
      var l = twins.filter(function (t) { return sameDate(o, t) && sameAmount(o, t) && sameCustomer(o, t); });
      cand.set(o.id, l);
      l.forEach(function (t) { rev.set(t.id, (rev.get(t.id) || 0) + 1); });
    });
    var pairs = [], noTwin = 0, unclear = [], payLeft = [];
    ords.forEach(function (o) {
      var l = cand.get(o.id);
      if (!l.length) { noTwin++; return; }
      if (l.length > 1 || rev.get(l[0].id) > 1) { unclear.push(o); return; }
      var t = l[0], pays = paySum(o), hasPay = Array.isArray(o.payments) && o.payments.length;
      var twinPays = Array.isArray(t.payments) && t.payments.length;
      if (hasPay && !twinPays && Math.abs(pays - (Number(t.recvAmount) || 0)) > 1) { payLeft.push(o); return; }
      pairs.push({ ord: o, twin: t });
    });
    return { pairs: pairs, noTwin: noTwin, unclear: unclear, payLeft: payLeft };
  }

  function mergeInto(t, o) {
    FILL.forEach(function (k) { if (empty(t[k]) && !empty(o[k])) t[k] = o[k]; });
    if (!empty(o.deliveredDate)) t.deliveredDate = o.deliveredDate;
    if (!empty(o.deliveryDate)) t.deliveryDate = o.deliveryDate;
    if (String(t.payMode || '') === 'Imported' && !empty(o.payMode)) t.payMode = o.payMode;
    if (!(Array.isArray(t.payments) && t.payments.length)) PAYF.forEach(function (k) { if (empty(t[k]) && !empty(o[k])) t[k] = o[k]; });
    if (Array.isArray(o.auditTrail) && o.auditTrail.length) {
      var have = {}; (t.auditTrail || []).forEach(function (a) { have[(a.time || '') + '|' + (a.note || '')] = 1; });
      var add = o.auditTrail.filter(function (a) { return !have[(a.time || '') + '|' + (a.note || '')]; });
      t.auditTrail = add.concat(t.auditTrail || []);
    }
    t.auditTrail = (t.auditTrail || []).concat([{ by: (currentUser && currentUser.name ? currentUser.name : 'Admin') + ' (Admin)', time: getNowStr(), note: 'Details merged from duplicate ' + o.id + ' (copy removed)' }]);
  }


  /* v47: called by the JSON import with the exact pairs written in the file ("Remove Old Bill"). Same safety checks, same merge, same backup. */
  window.ttRemoveListedDuplicates = async function (pairsIn) {
    if (!isAdminUser()) return;
    var pairs = [], skippedN = 0;
    pairsIn.forEach(function (pr) {
      var o = ordersData.find(function (x) { return String(x.id) === pr.ordId; });
      var t = ordersData.find(function (x) { return String(x.id) === pr.twinId; });
      if (!o || !t || o === t || o.status !== 'Delivered' || !/^ORD-/.test(String(o.id)) || isImported(o) || !isImported(t) || !sameAmount(o, t) || !sameDate(o, t)) { skippedN++; return; }
      var hasPay = Array.isArray(o.payments) && o.payments.length, twinPays = Array.isArray(t.payments) && t.payments.length;
      if (hasPay && !twinPays && Math.abs(paySum(o) - (Number(t.recvAmount) || 0)) > 1) { skippedN++; return; }
      pairs.push({ ord: o, twin: t });
    });
    if (!pairs.length) return;
    var typed = prompt('🧹 DUPLICATE APP BILLS\n\nThe file says ' + pairs.length + ' old app bills (ORD-xxxx) are the same sales as the imported bills:\n' +
      pairs.slice(0, 8).map(function (x) { return x.ord.id + '  =  ' + x.twin.id + '  (' + x.twin.customerName + ')'; }).join('\n') + (pairs.length > 8 ? '\n... +' + (pairs.length - 8) + ' more' : '') +
      '\n\nThe ORD copies will be REMOVED (their details are merged into the imported bill first; stock is not changed). A backup is downloaded first.' + (skippedN ? '\n(' + skippedN + ' listed bills are left because they no longer match safely.)' : '') +
      '\n\nType  DELETE  to remove them, or Cancel to keep both:', '');
    if (typed === null || String(typed).trim().toUpperCase() !== 'DELETE') { alert('Duplicates NOT removed. Nothing was changed.'); return; }
    try { downloadFile(JSON.stringify({ app: 'TTESPL-ERP', type: 'duplicate-ord-before-remove', exportedAt: new Date().toISOString(), orders: pairs.map(function (x) { return x.ord; }) }, null, 1), 'duplicate-ord-backup-' + ttToday() + '.json', 'application/json'); }
    catch (e) { if (!confirm('The backup file could not be created. Continue WITHOUT a backup?')) return; }
    var gone = {};
    pairs.forEach(function (x) { mergeInto(x.twin, x.ord); gone[String(x.ord.id)] = 1; });
    ordersData = ordersData.filter(function (o) { return !gone[String(o.id)]; });
    window.ordersData = ordersData;
    setStored('ORDERS', ordersData);
    var note = '';
    try {
      if (window.cloudSync && window.cloudSync.deleteItem) await Promise.all(pairs.map(function (x) { return window.cloudSync.deleteItem('ORDERS', x.ord.id); }));
      if (window.cloudSync && window.cloudSync.pushKey) await window.cloudSync.pushKey('ORDERS', pairs.map(function (x) { return x.twin; }));
      note = '\n☁️ Saved to the cloud.';
    } catch (e) { note = '\n⚠️ Cloud save failed (' + e.message + '). Import the same file again with internet.'; }
    alert('🧹 ' + pairs.length + ' duplicate ORD bills removed.' + note);
  };

  window.ttDedupeOrd = async function () {
    if (!isAdminUser()) { alert('Permission denied: only an Admin can do this.'); return; }
    var p = plan();
    if (!p.pairs.length) {
      alert('No duplicate ORD bills found.\n\nLeft as they are: ' + (p.noTwin + p.unclear.length + p.payLeft.length) + ' ORD bills (no twin / unclear / payments differ).');
      return;
    }
    var names = p.pairs.slice(0, 10).map(function (x) { return x.ord.id + '  =  ' + x.twin.id + '  (' + x.twin.customerName + ')'; }).join('\n');
    var msg = '🧹 REMOVE DUPLICATE ORD BILLS\n\n' +
      'Will be REMOVED: ' + p.pairs.length + ' ORD bills that already exist in the imported ledger (same date, amount, customer).\n' +
      'Their extra details (delivery by / proof / delivery note / payments) are copied to the imported bill first.\n' +
      'Stock is NOT changed. Amounts of the imported bills are NOT changed.\n\n' +
      'Left untouched: ' + (p.noTwin + p.unclear.length + p.payLeft.length) + ' ORD bills (no twin: ' + p.noTwin + ', unclear: ' + p.unclear.length + ', payment receipts differ: ' + p.payLeft.length + ').\n\n' +
      'Examples:\n' + names + (p.pairs.length > 10 ? '\n... +' + (p.pairs.length - 10) + ' more' : '') +
      '\n\nA backup of the removed bills is downloaded first.\nType  DELETE  to continue:';
    var typed = prompt(msg, '');
    if (typed === null || String(typed).trim().toUpperCase() !== 'DELETE') { alert('Cancelled. Nothing was changed.'); return; }

    try {
      var bk = JSON.stringify({ app: 'TTESPL-ERP', type: 'duplicate-ord-before-remove', exportedAt: new Date().toISOString(), orders: p.pairs.map(function (x) { return x.ord; }) }, null, 1);
      downloadFile(bk, 'duplicate-ord-backup-' + ttToday() + '.json', 'application/json');
    } catch (e) { if (!confirm('The backup file could not be created. Continue WITHOUT a backup?')) return; }

    var gone = {};
    p.pairs.forEach(function (x) { mergeInto(x.twin, x.ord); gone[String(x.ord.id)] = 1; });
    ordersData = ordersData.filter(function (o) { return !gone[String(o.id)]; });
    window.ordersData = ordersData;
    setStored('ORDERS', ordersData);
    var cloudNote = '';
    try {
      if (window.cloudSync && window.cloudSync.deleteItem) await Promise.all(p.pairs.map(function (x) { return window.cloudSync.deleteItem('ORDERS', x.ord.id); }));
      if (window.cloudSync && window.cloudSync.pushKey) await window.cloudSync.pushKey('ORDERS', p.pairs.map(function (x) { return x.twin; }));
      cloudNote = '\n☁️ Saved to the cloud.';
    } catch (e) { console.warn('dedupe: cloud', e); cloudNote = '\n⚠️ Cloud save failed (' + e.message + '). Open this screen again with internet and tap the button once more.'; }
    if (typeof renderBilling === 'function') renderBilling('all');
    if (typeof renderDashboard === 'function') renderDashboard();
    if (typeof renderOrders === 'function') renderOrders();
    if (typeof updateGlobalReminders === 'function') updateGlobalReminders();
    alert('Done.\n🧹 ' + p.pairs.length + ' duplicate ORD bills removed, details merged into the imported bills.\n↩️ ' + (p.noTwin + p.unclear.length + p.payLeft.length) + ' ORD bills left as they are.' + cloudNote);
  };
})();
