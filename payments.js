// payments.js - manage faculty payments in localStorage
var PAYMENTS_KEY = 'sc_payments_v1';
function _getPayments(){ try{ return JSON.parse(localStorage.getItem(PAYMENTS_KEY) || '[]'); }catch(e){ return []; } }
function _savePayments(list){ localStorage.setItem(PAYMENTS_KEY, JSON.stringify(list || [])); }

function addPayment(payload){ var cur = getCurrentUser(); if(!cur || cur.role !== 'Admin') { alert('Permission denied. Only Admins can upload payments'); return {ok:false, msg:'Permission denied'}; }
  var payments = _getPayments(); payload.id = 'p_'+Date.now() + '_' + Math.floor(Math.random()*999); payload.date = payload.date || new Date().toISOString(); payments.push(payload); _savePayments(payments); return {ok:true, data:payload}; }

function getPaymentsForFaculty(regno){ var payments = _getPayments(); return payments.filter(p => p.regno === regno); }
function getAllPayments(){ return _getPayments(); }

function getPaymentById(id){ var list = _getPayments(); return list.find(x=> x.id === id); }

function renderPaymentHTML(payment){ if(!payment) return '<p>Not found</p>'; var html = '<div class="payment-template">';
  html += '<div class="payment-header">';
  html += '<div class="brand-left"><div class="brand-title">SCIENTIA</div><div class="brand-sub">TEACHER PAYMENTS</div></div>';
  html += '<div class="brand-right"><div class="p-meta">Payment ID: '+(payment.id||'')+'</div><div class="p-meta">Date: '+(payment.date? new Date(payment.date).toLocaleDateString() : '') +'</div></div>';
  html += '</div>';
  html += '<div class="payment-body">';
  html += '<div class="pay-row"><strong>Faculty Name:</strong> ' + (payment.name||'') + '</div>';
  html += '<div class="pay-row"><strong>Register Number:</strong> ' + (payment.regno||'') + '</div>';
  html += '<div class="pay-row"><strong>Month:</strong> ' + (payment.month||'') + ' &nbsp; <strong>Hours:</strong> '+ (payment.hours||'') + '</div>';
  html += '<div class="pay-row"><strong>Amount Paid:</strong> ' + (payment.amount||'') + ' &nbsp; <strong>Mode:</strong> '+ (payment.mode||'') + '</div>';
  html += '</div>';
  html += '<div class="payment-footer">';
  html += '<div class="sign-left"></div>';
  html += '<div class="sign-right">';
  html += '<div class="hm-sign"><img src="../assets/hm_sign.png" alt="HM Sign"/></div>';
  html += '</div>';
  html += '</div>';
  html += '</div>';
  return html;
}

function openPaymentWindowById(id){ var p = getPaymentById(id); if(!p){ alert('Payment not found'); return; } openPaymentWindow(p); }
function openPaymentWindow(payment){ var html = '<html><head><title>Payment '+(payment.id||'')+'</title><link rel="stylesheet" href="../css/style.css"></head><body>' + '<div style="padding:12px;display:flex;gap:8px;">' + '<button onclick="window.print()" style="padding:6px 12px;border-radius:6px;">Print</button>' + '<button onclick="window.print()" style="padding:6px 12px;border-radius:6px;">Download</button>' + '</div>' + renderPaymentHTML(payment) + '</body></html>'; var w = window.open('', '_blank'); w.document.write(html); w.document.close(); w.focus(); }

function printPaymentById(id){ var p = getPaymentById(id); if(!p){ alert('Payment not found'); return; } var html = '<html><head><title>Payment '+(p.id||'')+'</title><link rel="stylesheet" href="../css/style.css"></head><body>' + renderPaymentHTML(p) + '</body></html>'; var w = window.open('', '_blank'); w.document.write(html); w.document.close(); w.focus(); w.print(); }

function exportPaymentsCSV(list, filename){ if(!list || !list.length){ alert('No payments to export'); return; }
  var cols = ['ID','FacultyName','RegNo','Month','Hours','AmountPaid','Date','Mode'];
  var rows = list.map(function(r){ return [r.id||'', r.name||'', r.regno||'', r.month||'', r.hours||'', r.amount||'', r.date||'', r.mode||'']; });
  var csv = cols.join(',') + '\n' + rows.map(function(row){ return row.map(function(c){ if(typeof c==='string' && c.indexOf(',')>-1) return '"'+c.replace(/"/g,'""')+'"'; return c; }).join(','); }).join('\n');
  var link = document.createElement('a'); link.setAttribute('href', 'data:text/csv;charset=utf-8,' + encodeURIComponent(csv)); link.setAttribute('download', filename || 'payments.csv'); document.body.appendChild(link); link.click(); document.body.removeChild(link);
}

function printPayments(list){ if(!list || !list.length) return alert('No payments to print'); var html = '<html><head><title>Payments</title><link rel="stylesheet" href="../css/style.css"></head><body><h3>Payments</h3><table border="1" style="border-collapse:collapse;"><tr><th>ID</th><th>Name</th><th>RegNo</th><th>Month</th><th>Hours</th><th>Amount</th><th>Date</th><th>Mode</th></tr>' + list.map(r=> '<tr><td>'+r.id+'</td><td>'+r.name+'</td><td>'+r.regno+'</td><td>'+r.month+'</td><td>'+r.hours+'</td><td>'+r.amount+'</td><td>'+r.date+'</td><td>'+r.mode+'</td></tr>').join('') + '</table></body></html>'; var w = window.open('', '_blank'); w.document.write(html); w.document.close(); w.focus(); w.print(); }
