// fees.js - manage fees receipts in localStorage
var FEES_KEY = 'sc_fees_receipts_v1';
var FEES_STRUCTURE_KEY = 'sc_fees_structure_v1';
var FEES_BALANCE_KEY = 'sc_fees_balance_v1';
function _getReceipts(){ try{ return JSON.parse(localStorage.getItem(FEES_KEY) || '[]'); }catch(e){ return []; } }
function _saveReceipts(list){ localStorage.setItem(FEES_KEY, JSON.stringify(list || [])); }

function _getFeesStructures(){ try{ return JSON.parse(localStorage.getItem(FEES_STRUCTURE_KEY) || '[]'); }catch(e){ return []; } }
function _saveFeesStructures(list){ localStorage.setItem(FEES_STRUCTURE_KEY, JSON.stringify(list || [])); }

function _getFeesBalances(){ try{ return JSON.parse(localStorage.getItem(FEES_BALANCE_KEY) || '[]'); }catch(e){ return []; } }
function _saveFeesBalances(list){ localStorage.setItem(FEES_BALANCE_KEY, JSON.stringify(list || [])); }

function addReceipt(payload){ var cur = getCurrentUser(); if(!cur || cur.role !== 'Admin') { alert('Permission denied. Only Admins can upload receipts'); return {ok:false, msg:'Permission denied'}; }
  var receipts = _getReceipts(); payload.id = 'r_'+Date.now() + '_' + Math.floor(Math.random()*999); payload.date = payload.date || new Date().toISOString(); receipts.push(payload); _saveReceipts(receipts);
  try{ // after adding a receipt, sync fees structure paid flags for matching months
    var structs = _getFeesStructures(); var changed=false; structs.forEach(function(s){ var wasMap = Object.assign({}, s.paid || {}); try{ (s.months||[]).forEach(function(m){ var found = _getReceipts().some(function(r){ return String(r.regno) === String(s.regno) && String(r.month) === String(m); }); s.paid = s.paid || {}; s.paid[m] = !!found; }); }catch(e){ /* ignore individual errors */ }
      // detect change
      var changedLocal = false; var keys = Object.keys(s.paid || {}); for(var k=0;k<keys.length;k++){ if(String((wasMap[keys[k]]||false)) !== String(!!s.paid[keys[k]])){ changedLocal = true; break; } }
      if(changedLocal) changed = true;
    }); if(changed) _saveFeesStructures(structs);
  }catch(e){ /* ignore sync errors */ }
  return {ok:true, data:payload}; }

function getReceiptsForStudent(regno){ var receipts = _getReceipts(); return receipts.filter(r => r.regno === regno); }
function getReceiptsForClass(className){ var receipts = _getReceipts(); return receipts.filter(r => r.class === className); }

function getReceiptById(id){ var receipts=_getReceipts(); return receipts.find(r=> r.id === id); }

function exportReceiptsCSV(receipts, filename){ if(!receipts || !receipts.length) { alert('No receipts to export'); return; }
  var cols = ['ReceiptID','StudentName','RegNo','Class','Date','AmountPaid','Balance','PaymentMode'];
  var rows = receipts.map(function(r){ return [r.id || '', r.name || '', r.regno || '', r.class || '', r.date || '', r.amount || '', r.balance || '', r.mode || '']; });
  var csv = cols.join(',') + '\n' + rows.map(function(row){ return row.map(function(c){ if(typeof c=='string' && c.indexOf(',')>-1) return '"'+c.replace(/"/g,'""')+'"'; return c; }).join(','); }).join('\n');
  var link = document.createElement('a'); link.setAttribute('href', 'data:text/csv;charset=utf-8,' + encodeURIComponent(csv)); link.setAttribute('download', filename || 'receipts.csv'); document.body.appendChild(link); link.click(); document.body.removeChild(link);
}

// Fees Structure helpers
function addFeesStructure(payload){ var cur = getCurrentUser(); if(!cur || cur.role !== 'Admin') { alert('Permission denied. Only Admins can upload'); return {ok:false}; }
  var list = _getFeesStructures(); payload.id = 'fs_'+Date.now() + '_' + Math.floor(Math.random()*999);
  // normalize months to array
  payload.months = Array.isArray(payload.months) ? payload.months : (payload.month ? [payload.month] : []);
  // initialize per-month paid map
  payload.paid = payload.paid || {};
  // set dueDates for each month to the 3rd of that month (use academicYear if provided)
  payload.dueDates = payload.dueDates || {};
  try{
    var year = payload.academicYear || (new Date()).getFullYear();
    var monthIndexMap = { 'January':1,'February':2,'March':3,'April':4,'May':5,'June':6,'July':7,'August':8,'September':9,'October':10,'November':11,'December':12 };
    (payload.months||[]).forEach(function(m){ try{ var mi = monthIndexMap[m]; if(mi){ var mm = (mi<10? '0'+mi : ''+mi); var dateStr = year + '-' + mm + '-03'; payload.dueDates[m] = dateStr; } else { payload.dueDates[m] = ''; } }catch(e){ payload.dueDates[m] = ''; } });
  }catch(e){ /* ignore */ }
  try{
    var receipts = _getReceipts();
    payload.months.forEach(function(m){ try{ var found = receipts.some(function(r){ return String(r.regno) === String(payload.regno) && String(r.month) === String(m); }); payload.paid[m] = !!found; }catch(e){ payload.paid[m] = false; } });
  }catch(e){ payload.months.forEach(function(m){ payload.paid[m] = false; }); }
  list.push(payload); _saveFeesStructures(list); return {ok:true, data:payload}; }

function getFeesStructuresForClass(className){ var list = _getFeesStructures(); if(!className) return list; return list.filter(x=> x.class === className); }

function getAllFeesStructures(){ return _getFeesStructures(); }

function deleteFeesStructure(id){ var cur = getCurrentUser(); if(!cur || cur.role !== 'Admin') { alert('Permission denied'); return {ok:false}; } var list = _getFeesStructures(); var idx = list.findIndex(function(x){ return x.id === id; }); if(idx === -1) return {ok:false, msg:'Not found'}; list.splice(idx,1); _saveFeesStructures(list); return {ok:true}; }

// Fees Balance helpers
function addFeesBalance(payload){ var cur = getCurrentUser(); if(!cur || cur.role !== 'Admin') { alert('Permission denied. Only Admins can upload'); return {ok:false}; }
  var list = _getFeesBalances(); payload.id = 'fb_'+Date.now() + '_' + Math.floor(Math.random()*999); list.push(payload); _saveFeesBalances(list); return {ok:true, data:payload}; }

function getFeesBalancesForClass(className){ var list = _getFeesBalances(); if(!className) return list; return list.filter(x=> x.class === className); }

function getAllFeesBalances(){ return _getFeesBalances(); }

// Render helpers (return HTML string)
function renderFeesStructureTable(list){ if(!list || !list.length) return '<p>No fees structure records</p>';
  var rows = list.map(function(r){ var monthsHtml = (r.months||[]).map(function(m){ var p = (r.paid && r.paid[m]) ? 'Yes' : 'No'; var due = (r.dueDates && r.dueDates[m]) ? r.dueDates[m] : ''; // show day only if ISO date
    var dueDay = '';
    try{ if(due && typeof due === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(due)){ dueDay = due.split('-')[2]; } else if(due && typeof due === 'string'){ // fallback, try to extract number
        var m2 = due.match(/(\d{1,2})$/); if(m2) dueDay = (m2[1].length===1? '0'+m2[1]: m2[1]);
      }
    }catch(e){ dueDay = ''; }
      var dateFormatted = '';
      try{
        if(due && typeof due === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(due)){
          var parts = due.split('-'); // [YYYY,MM,DD]
          dateFormatted = parts[2] + '/' + parts[1] + '/' + parts[0];
        } else if(due && typeof due === 'string'){
          var m2 = due.match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
          if(m2) dateFormatted = (m2[3].length===1? '0'+m2[3]: m2[3]) + '/' + (m2[2].length===1? '0'+m2[2]: m2[2]) + '/' + m2[1];
        }
      }catch(e){ dateFormatted = ''; }
      var paidTxt = (r.paid && r.paid[m]) ? '<span style="color:green;font-size:12px">Paid</span>' : '<span style="color:#b00;font-size:12px">Unpaid</span>';
      return '<div style="white-space:nowrap;">'+ m + (dateFormatted ? ' — Due: '+dateFormatted : '') + ' — ' + paidTxt + '</div>'; }).join('');
    var status = (r.months && r.months.length && Object.values(r.paid || {}).every(Boolean)) ? 'All Paid' : 'Partial/Not Paid';
    return '<tr data-id="'+ (r.id||'') +'">'
      + '<td>'+ (r.id||'') +'</td>'
      + '<td>'+ (r.title||'') +'</td>'
      + '<td>'+ (r.name||'') +'</td>'
      + '<td>'+ (r.regno||'') +'</td>'
      + '<td>'+ (r.class||'') +'</td>'
      + '<td>'+ (r.academicYear||'') +'</td>'
      + '<td>'+ monthsHtml +'</td>'
      + '<td>'+ (r.monthFee||'') +'</td>'
      + '<td>'+ status +'</td>'
      + '<td>'+(r.dueDate||'')+'</td>'
      + '<td><button class="deleteStructureBtn" data-id="'+ (r.id||'') +'">Delete</button></td>'
      + '</tr>'; }).join('');
  return '<table border="1" style="border-collapse:collapse;width:100%"><thead><tr><th>ID</th><th>Title</th><th>Name</th><th>RegNo</th><th>Class</th><th>Year</th><th>Months (Paid?)</th><th>Each Month Fee</th><th>Status</th><th>Due Date</th><th>Actions</th></tr></thead><tbody>'+ rows +'</tbody></table>';
}

function renderFeesBalanceTable(list){ if(!list || !list.length) return '<p>No fees balance records</p>';
  var rows = list.map(function(r){ return '<tr><td>'+ (r.id||'') +'</td><td>'+ (r.name||'') +'</td><td>'+ (r.regno||'') +'</td><td>'+ (r.class||'') +'</td><td>'+ (r.totalTuition||'') +'</td><td>'+ (r.amountPaid||'') +'</td><td>'+ (r.balance||'') +'</td></tr>'; }).join('');
  return '<table border="1" style="border-collapse:collapse;width:100%"><thead><tr><th>ID</th><th>Name</th><th>RegNo</th><th>Class</th><th>Total Tuition</th><th>Amount Paid</th><th>Balance</th></tr></thead><tbody>'+ rows +'</tbody></table>';
}

function printReceipts(receipts){ if(!receipts || !receipts.length) return alert('No receipts to print'); 
   var html = '<div class="receipt-template">';
  html += '<div class="receipt-header"><div class="receipt-left"><div class="brand-title">SCIENTIA</div><div class="brand-sub">THE COMPLETE EDUCATION POINT</div></div><div class="receipt-meta"><div class="r-d">Date: '+(receipt.date? (new Date(receipt.date).toLocaleDateString()) : '')+'</div></div></div>';
  html += '<div class="receipt-body">';
  html += '<div class="r-student"><div>Student Name : <strong>'+(receipt.name||'')+'</strong></div><div>Register Number: <strong>'+(receipt.regno||'')+'</strong></div><div>Class : <strong>'+(receipt.class||'')+'</strong></div><div>Receipt ID : <strong>'+(receipt.id||'')+'</strong></div></div>';
  html += '<h3 class="receipt-title">Monthly Receipt</h3>';
  html += '<div class="r-line"><span>Amount Paid : </span><strong>'+(receipt.amount||'')+'</strong></div>';
  html += '<div class="r-line"><span>Month : </span><strong>'+(receipt.month||'')+'</strong></div>';
  html += '<div class="r-line"><span>Payment Mode : </span><strong>'+(receipt.mode||'')+'</strong></div>';
  html += '<div class="r-line"><span>Total Balance : </span><strong>'+(receipt.balance||'')+'</strong></div>';
  html += '<div class="receipt-footer"><div class="stamp"><img src="../assets/hm_sign.png" alt="HM Sign"/></div></div>';
  html += '</div></div>';
  return html;
}

function renderReceiptHTML(receipt){ if(!receipt) return '<p>Not found</p>'; 
  var html = '<div class="receipt-template" data-id="'+ (receipt.id || '') +'">';
  html += '<div class="receipt-header"><div class="receipt-left"><div class="brand-title">SCIENTIA</div><div class="brand-sub">THE COMPLETE EDUCATION POINT</div></div><div class="receipt-meta"><div class="r-d">Date: '+(receipt.date? (new Date(receipt.date).toLocaleDateString()) : '')+'</div></div></div>';
  html += '<div class="receipt-body">';
  html += '<div class="r-student"><div>Student Name : <strong>'+(receipt.name||'')+'</strong></div><div>Register Number: <strong>'+(receipt.regno||'')+'</strong></div><div>Class : <strong>'+(receipt.class||'')+'</strong></div><div>Receipt ID : <strong>'+(receipt.id||'')+'</strong></div></div>';
  html += '<h3 class="receipt-title">Monthly Receipt</h3>';
  html += '<div class="r-line"><span>Amount Paid : </span><strong>'+(receipt.amount||'')+'</strong></div>';
  html += '<div class="r-line"><span>Month : </span><strong>'+(receipt.month||'')+'</strong></div>';
  html += '<div class="r-line"><span>Payment Mode : </span><strong>'+(receipt.mode||'')+'</strong></div>';
  html += '<div class="r-line"><span>Total Balance : </span><strong>'+(receipt.balance||'')+'</strong></div>';
  html += '<div class="receipt-footer"><div class="stamp"><img src="../assets/hm_sign.png" alt="HM Sign"/></div></div>';
  html += '</div></div>';
  return html;
}

function openReceiptWindowById(id){ var r = getReceiptById(id); if(!r){ alert('Receipt not found'); return; } openReceiptWindow(r); }

function openReceiptWindow(receipt){ var html = '<html><head><title>Receipt '+(receipt.id||'')+'</title><link rel="stylesheet" href="../css/style.css"></head><body>'+renderReceiptHTML(receipt)+'</body></html>'; var w = window.open('', '_blank'); w.document.write(html); w.document.close(); w.focus(); }

// Open a styled receipt with print/download toolbar
function openReceiptPopup(receipt){
  // open a new popup and include scripts for html2canvas and jsPDF to enable download
  // build a base URL so relative assets in the popup resolve correctly
  var baseHref = window.location.href.replace(/[^/]*$/, '');
  var html = '<html><head><base href="'+ baseHref +'"><title>Receipt '+(receipt.id||'')+'</title><link rel="stylesheet" href="../css/style.css">';
  html += '<script src="https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js"></script>';
  html += '<script src="https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js"></script>';
  html += '</head><body>';
  html += renderReceiptHTML(receipt);
  // add download button inside popup under the receipt
  html += '<div style="display:flex;justify-content:center;margin:18px 0"><button id="downloadReceiptBtn" style="padding:10px 18px;border-radius:6px;background:#2D5A9F;color:#fff;border:none;">Download</button></div>';
  // include the popup download script to attach the handler and load dependencies
  html += '<script src="../assets/receipt_download.js"></script>';
  // (we'll add the click handler from the parent context after the popup opens to avoid inline script escaping issues)
  html += '</body></html>';
  var w = window.open('', '_blank'); if(!w){ alert('Popup blocked — please allow popups for this site to download receipts.'); return; } w.document.write(html); w.document.close(); w.focus();
}

function openReceiptPopupById(id){ var r = getReceiptById(id); if(!r) { alert('Receipt not found'); return; } openReceiptPopup(r); }

function printReceiptById(id){ var r = getReceiptById(id); if(!r) { alert('Not found'); return; } var html = '<html><head><title>Receipt '+ (r.id||'') +'</title><link rel="stylesheet" href="../css/style.css"></head><body>'+ renderReceiptHTML(r) +'</body></html>'; var w = window.open('', '_blank'); w.document.write(html); w.document.close(); w.focus(); w.print(); }

// Print multiple receipts as stylized cards
function printReceiptsAsCards(receipts){ if(!receipts || !receipts.length) return alert('No receipts to print'); var content = receipts.map(function(r){ return renderReceiptHTML(r); }).join('<div style="height:18px;">&nbsp;</div>'); var html = '<html><head><title>Receipts</title><link rel="stylesheet" href="../css/style.css"></head><body>' + content + '</body></html>'; var w = window.open('', '_blank'); w.document.write(html); w.document.close(); w.focus(); w.print(); }
