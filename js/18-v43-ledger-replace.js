/* TTESPL ERP module: 18-v43-ledger-replace.js
   Data Backup & Import > "Ledger from Excel (JSON file)": add bills from a JSON file, or REPLACE the old imported ledger.
   Uses the existing importLedgerFromJson() for the actual import, so the customer matching / totals / paid / due logic is unchanged. */
(function () {
  'use strict';
  var mode = 'add';
  function inr(n) { return '₹' + Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 }); }
  function isImported(o) {
    if (!o) return false;
    if (String(o.payMode || '') === 'Imported') return true;
    return (o.auditTrail || []).some(function (a) { return /Imported from Excel ledger/i.test(String(a && a.note || '')); });
  }
  window.ttLedgerPick = function (m) {
    if (!isAdminUser()) { alert('Permission denied: only an Admin can import or replace the ledger.'); return; }
    mode = m; var f = document.getElementById('ttLedgerJsonFile'); if (!f) return; f.value = ''; f.click();
  };
  window.ttLedgerFileChosen = function (ev) {
    var file = ev.target.files && ev.target.files[0]; if (!file) return;
    var rd = new FileReader();
    rd.onload = function () {
      var data; try { data = JSON.parse(rd.result); } catch (e) { alert('This file is not a valid JSON file.'); return; }
      var rows = Array.isArray(data) ? data : (data && (data.rows || data.data || data.ledger)) || [];
      if (!rows.length) { alert('No rows found in the file.'); return; }
      if (mode === 'replace') replaceLedger(data, rows); else importLedgerFromJson(data);
    };
    rd.readAsText(file);
  };

  async function replaceLedger(data, rows) {
    var bills = {}; rows.forEach(function (r) { var k = String(r['Invoice Number'] || r.invoice || '').trim(); if (k) bills[k] = 1; });
    var old = ordersData.filter(isImported);
    var kept = ordersData.length - old.length;
    var oldTotal = old.reduce(function (s, o) { return s + (Number(o.totalAmount) || 0); }, 0);
    var oldDue = old.reduce(function (s, o) { return s + (Number(o.dueAmount) || 0); }, 0);
    var msg = '♻️ REPLACE LEDGER\n\n' +
      'Will be REMOVED (old imported bills): ' + old.length + ' bills, total ' + inr(oldTotal) + ', due ' + inr(oldDue) + '\n' +
      'Will be KEPT (bills made inside the app, pending orders etc.): ' + kept + '\n' +
      'Customers, stock and staff are NOT touched.\n\n' +
      'Will be ADDED from the file: ' + Object.keys(bills).length + ' bills (' + rows.length + ' rows).\n\n' +
      'A backup of the removed bills is downloaded first. This cannot be undone from the app.\n\nType  REPLACE  to continue:';
    var typed = prompt(msg, '');
    if (typed === null || String(typed).trim().toUpperCase() !== 'REPLACE') { alert('Cancelled. Nothing was changed.'); return; }

    // 1) backup of what is going to be removed
    try {
      var bk = JSON.stringify({ app: 'TTESPL-ERP', type: 'ledger-before-replace', exportedAt: new Date().toISOString(), orders: old }, null, 1);
      downloadFile(bk, 'ledger-before-replace-' + ttToday() + '.json', 'application/json');
    } catch (e) { if (!confirm('The backup file could not be created. Continue WITHOUT a backup?')) return; }

    // 2) remove old imported bills (this phone + cloud)
    var gone = {}; old.forEach(function (o) { gone[String(o.id)] = 1; });
    ordersData = ordersData.filter(function (o) { return !gone[String(o.id)]; });
    setStored('ORDERS', ordersData);
    try { if (window.cloudSync && window.cloudSync.deleteItem) await Promise.all(old.map(function (o) { return window.cloudSync.deleteItem('ORDERS', o.id); })); } catch (e) { console.warn('replace: cloud delete', e); }

    // 3) add the new ledger from the file
    await importLedgerFromJson(data, true);
  }

  var oOpen = window.openBackupModal;
  if (typeof oOpen === 'function') window.openBackupModal = function () {
    var r = oOpen.apply(this, arguments);
    var b = document.getElementById('ttLedgerJsonBox'); if (b) b.style.display = (typeof isAdminUser === 'function' && isAdminUser()) ? 'block' : 'none';
    return r;
  };
})();
