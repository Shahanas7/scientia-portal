// marks.js - manages exam and CIA mark tables in localStorage
var EXAM_TABLES_KEY = 'sc_exam_tables_v1';
var CIA_TABLES_KEY = 'sc_cia_tables_v1';

function _getExamTables(){ try{ return JSON.parse(localStorage.getItem(EXAM_TABLES_KEY) || '[]'); }catch(e){return [];} }
function _saveExamTables(tables){ localStorage.setItem(EXAM_TABLES_KEY, JSON.stringify(tables || [])); }
function _getCIATables(){ try{ return JSON.parse(localStorage.getItem(CIA_TABLES_KEY) || '[]'); }catch(e){return [];} }
function _saveCIATables(tables){ localStorage.setItem(CIA_TABLES_KEY, JSON.stringify(tables || [])); }

// Create a simple GUID
function _mkId(prefix){ return prefix + '_' + Date.now() + '_' + Math.floor(Math.random()*9999); }

// Create Exam mark table (subject-level table)
function createExamTable(examName, className, subjectName, maxMarks, passMarks){
  var cur = getCurrentUser(); if(!cur || cur.role !== 'Admin') { alert('Permission denied. Only Admins can create exam tables.'); return null; }
  var users = getAllUsers().filter(u=> u.role === 'Student' && u.class === className);
  var table = { id: _mkId('exam'), examName: examName, className: className, subject: subjectName, maxMarks: maxMarks||100, passMarks: passMarks||40, rows: [] };
  users.forEach(function(u){ table.rows.push({ regno: u.regno, username: u.username, mark: null }); });
  var all = _getExamTables(); all.push(table); _saveExamTables(all); return table;
}

// Get exam tables for class or all
function getExamTablesForClass(className){ var all = _getExamTables(); if(!className) return all; return all.filter(t=> t.className === className); }
function getExamNamesForClass(className){ var tables = getExamTablesForClass(className); var names = Array.from(new Set(tables.map(t=> t.examName))); return names; }
function getExamNamesForClass(className){ var tables = getExamTablesForClass(className); var names = Array.from(new Set(tables.map(t=> t.examName))); return names; }

function getExamTablesForExamAndClass(examName, className){ var all = _getExamTables(); if(!examName || !className) return []; return all.filter(t=> t.examName === examName && t.className === className); }

function getExamTableById(id){ return _getExamTables().find(t=> t.id === id); }
function updateExamTable(table){ var all = _getExamTables(); var i = all.findIndex(x=> x.id === table.id); if(i===-1) return false; all[i] = table; _saveExamTables(all); return true; }

// Create CIA table with columns as [{name,max,pass}] (pass optional - we may not use)
function createCIATable(subject, className, columns){
  var cur = getCurrentUser(); if(!cur || cur.role !== 'Admin') { alert('Permission denied. Only Admins can create CIA tables.'); return null; }
  var users = getAllUsers().filter(u=> u.role === 'Student' && u.class === className);
  var table = { id: _mkId('cia'), subject: subject, className: className, columns: columns || [], rows: [] };
  users.forEach(function(u){ table.rows.push({ regno: u.regno, username: u.username, marks: columns.map(c=>null) }); });
  var all = _getCIATables(); all.push(table); _saveCIATables(all); return table;
}

function getCIATablesForClass(className){ var all = _getCIATables(); if(!className) return all; return all.filter(t=> t.className === className); }
function getCIATableById(id){ return _getCIATables().find(t=> t.id === id); }
function updateCIATable(table){ var all = _getCIATables(); var i = all.findIndex(x=> x.id === table.id); if(i===-1) return false; all[i] = table; _saveCIATables(all); return true; }

// Save marks given a table id and a map of regno->mark or for CIA regno->array
function saveExamMarks(tableId, marksMap){ var cur=getCurrentUser(); if(!cur || (cur.role!=='Admin' && cur.role!=='Teacher')) return {ok:false, msg:'Permission denied'}; var t = getExamTableById(tableId); if(!t) return {ok:false,msg:'Not found'}; t.rows.forEach(function(r){ if(marksMap[r.regno] !== undefined) r.mark = marksMap[r.regno]; }); updateExamTable(t); return {ok:true}; }

function saveCIAMarks(tableId, marksMap){ var cur=getCurrentUser(); if(!cur || (cur.role!=='Admin' && cur.role!=='Teacher')) return {ok:false, msg:'Permission denied'}; var t = getCIATableById(tableId); if(!t) return {ok:false,msg:'Not found'}; t.rows.forEach(function(r){ if(marksMap[r.regno]) r.marks = marksMap[r.regno]; }); updateCIATable(t); return {ok:true}; }

// Utility: build select options for exam tables
function buildExamTableSelect(selectEl, className){ selectEl.innerHTML = ''; var tables = getExamTablesForClass(className); tables.forEach(function(t){ var opt = document.createElement('option'); opt.value = t.id; opt.innerText = t.examName + ' - ' + t.subject + ' ('+t.className+')'; selectEl.appendChild(opt); }); }

function buildCIATableSelect(selectEl, className){ selectEl.innerHTML = ''; var tables = getCIATablesForClass(className); tables.forEach(function(t){ var opt = document.createElement('option'); opt.value = t.id; opt.innerText = t.subject + ' ('+t.className+')'; selectEl.appendChild(opt); }); }

// Render functions for simple table view/edit
function renderExamTable(container, table, role){ container.innerHTML = ''; if(!table) { container.innerHTML = '<p>No table</p>'; return; }
  var card = document.createElement('div'); card.className='exam-card';
  var h = document.createElement('div'); h.className='exam-header'; h.innerHTML = '<div>'+table.examName+' ( '+ table.className +' )</div><div style="font-weight:700">'+table.subject+'</div>';
  card.appendChild(h);
  container.appendChild(card);
  var tbl = document.createElement('table'); tbl.className='exam-table'; tbl.innerHTML = '<thead><tr><th>Student</th><th>Reg No</th><th>Mark</th><th>Out Of</th><th>Pass/Fail</th></tr></thead>';
  var tbody = document.createElement('tbody');
  // compute highest & lowest among present marks (numeric values)
  var numericRows = table.rows.filter(r => r.mark !== null && r.mark !== undefined && r.mark !== '');
  var highest = null, lowest = null;
  if(numericRows.length){ highest = Math.max.apply(null, numericRows.map(r=> Number(r.mark))); lowest = Math.min.apply(null, numericRows.map(r=> Number(r.mark))); }
  table.rows.forEach(function(row){ var tr = document.createElement('tr'); var markVal = row.mark===null ? '' : (row.mark);
    var markHtml = (role==='view' ? (markVal) : '<input data-reg="'+row.regno+'" value="'+markVal+'">');
    var passFail = (row.mark===null ? '' : ((Number(row.mark) >= Number(table.passMarks)) ? '&#10004;' : '&#10008;'));
    var extra = '';
    if(row.mark!==null && highest !== null && Number(row.mark) === highest) extra = ' \u2B50';
    if(row.mark!==null && lowest !== null && Number(row.mark) === lowest) extra += ' \u2B07';
    passFail += ' ' + extra;
    tr.innerHTML = '<td>'+row.username+'</td><td>'+row.regno+'</td><td class="mark-value">'+markHtml+'</td><td>'+ (table.maxMarks||'') + '</td><td class="pass-fail">'+passFail+'</td>';
    // apply pass/fail color class
    if(row.mark!==null){ var val = Number(row.mark); if(val >= table.passMarks) tr.className = 'exam-row pass'; else tr.className = 'exam-row fail';
      // top/low highlight
      if(highest !== null && val === highest) tr.className += ' top';
      if(lowest !== null && val === lowest) tr.className += ' low';
    }
    tbody.appendChild(tr);
  });
  tbl.appendChild(tbody); container.appendChild(tbl); showExportButtons(container, table, 'exam', role);
  if(role === 'edit'){
    var btn = document.createElement('button'); btn.innerText='Save Marks'; btn.onclick = function(){ var inputs = tbl.querySelectorAll('input[data-reg]'); var map = {}; inputs.forEach(function(inp){ var r=inp.getAttribute('data-reg'), v=inp.value; map[r] = v? Number(v):null; }); var res = saveExamMarks(table.id, map); if(res && res.ok){ alert('Saved'); renderExamTable(container, getExamTableById(table.id), 'view'); } else { alert('Save failed: '+ (res.msg || 'Permission denied or error')); } };
    container.appendChild(btn);
  }
  // compute grand total for this specific table (sum of marks)
  var total = table.rows.reduce(function(acc, r){ return acc + (r.mark? Number(r.mark) : 0); }, 0);
  var count = table.rows.reduce(function(acc, r){ return acc + ((r.mark !== null && r.mark !== undefined && r.mark !== '') ? 1 : 0); }, 0);
  var avg = count ? Math.round((total / count) * 100) / 100 : 0;
  var totalDiv = document.createElement('div'); totalDiv.className = 'exam-total'; totalDiv.innerText = 'Grand Total : ' + total + ' | Avg : ' + avg;
  // add header stats
  var statsDiv = document.createElement('div'); statsDiv.className = 'exam-stats'; statsDiv.innerHTML = '<div class="avg">Avg: '+avg+'</div><div class="high">High: '+(highest===null?'N/A':highest)+'</div><div class="low">Low: '+(lowest===null?'N/A':lowest)+'</div>';
  h.appendChild(statsDiv);
  card.appendChild(totalDiv);
}

// Aggregated exam table for students: multiple subjects (tables) under same exam name
function renderAggregatedExamTable(container, examName, className, regno){
  container.innerHTML = '';
  var tables = getExamTablesForClass(className).filter(t=> t.examName === examName);
  if(!tables || !tables.length) { container.innerHTML = '<p>No exam data found</p>'; return; }
  var rows = [];
  tables.forEach(function(t){ var row = t.rows.find(r=> r.regno === regno); rows.push({ subject: t.subject, mark: row ? (row.mark===null? '' : row.mark) : '', maxMarks: t.maxMarks || '', passMarks: t.passMarks || 0 }); });
  renderAggregatedRows(container, examName, className, rows);
}

function renderAggregatedRows(container, examName, className, rows){
  container.innerHTML = '';
  var card = document.createElement('div'); card.className = 'exam-card';
  var h = document.createElement('div'); h.className='exam-header'; h.innerHTML = '<div>'+ examName + ' ('+ className + ')</div>';
  card.appendChild(h);
  var tbl = document.createElement('table'); tbl.className = 'exam-table'; tbl.innerHTML = '<thead><tr><th>Subject</th><th>Mark</th><th>Out Of</th><th>Pass / Fail</th></tr></thead>';
  var tbody = document.createElement('tbody'); var total = 0;
  // compute highest & lowest among student's subject marks
  var numeric = rows.filter(rr => rr.mark !== '' && rr.mark !== undefined);
  var highest = null, lowest = null;
  if(numeric.length){ highest = Math.max.apply(null, numeric.map(rr => Number(rr.mark))); lowest = Math.min.apply(null, numeric.map(rr => Number(rr.mark))); }
    rows.forEach(function(r){ var tr = document.createElement('tr'); var markVal = (r.mark === '' || r.mark === undefined) ? '' : r.mark; var pf = (markVal === '' ? '' : (Number(markVal) >= Number(r.passMarks) ? '&#10004;' : '&#10008;')); var extra=''; if(markVal !== '' && highest !== null && Number(markVal) === highest) extra = ' \u2B50'; if(markVal !== '' && lowest !== null && Number(markVal) === lowest) extra += ' \u2B07'; tr.innerHTML = '<td>'+r.subject+'</td><td class="mark-value">'+ (markVal) +'</td><td>'+ (r.maxMarks||'') +'</td><td class="pass-fail">'+ pf + extra +'</td>'; if(markVal !== ''){ total += Number(markVal); if(Number(markVal) >= Number(r.passMarks)) tr.className='exam-row pass'; else tr.className='exam-row fail'; if(Number(markVal) === highest) tr.className += ' top'; if(Number(markVal) === lowest) tr.className += ' low'; } tbody.appendChild(tr); });
  tbl.appendChild(tbody); card.appendChild(tbl);
  var totalDiv = document.createElement('div'); totalDiv.className = 'exam-total'; totalDiv.innerText = 'Grand Total : ' + total; card.appendChild(totalDiv);
  container.appendChild(card);
  // aggregated table fake for export
  var fakeTable = { examName: examName, className: className, subject: 'Aggregate', rows: rows.map(function(r){ return { username: r.subject, regno: '', mark: r.mark, maxMarks: r.maxMarks, passMarks: r.passMarks }; }) };
  showExportButtons(container, fakeTable, 'exam', 'view');
}

function renderCIATable(container, table, role){ container.innerHTML=''; if(!table){ container.innerHTML='<p>No table</p>'; return; }
  var h = document.createElement('div'); h.innerHTML = '<strong>'+table.subject+' ('+table.className+')</strong>';
  container.appendChild(h);
  var tbl = document.createElement('table'); tbl.className='mark-table';
  // header
  var thead = document.createElement('thead'); var trh = document.createElement('tr'); trh.innerHTML = '<th>Name</th><th>Reg No</th>' + table.columns.map(c=>' <th>'+c.name+'<br/>('+ (c.max||'') +')</th>').join(''); thead.appendChild(trh); tbl.appendChild(thead);
  var tbody = document.createElement('tbody'); table.rows.forEach(function(r){ var tr = document.createElement('tr'); var cells = '<td>'+r.username+'</td><td>'+r.regno+'</td>' + r.marks.map(function(m,idx){ var content = (m===null ? '<input data-reg="'+r.regno+'" data-idx="'+idx+'" value="">' : (role==='view'? (''+m) : '<input data-reg="'+r.regno+'" data-idx="'+idx+'" value="'+m+'">')); return '<td>'+content+'</td>'; }).join(''); tr.innerHTML = cells; tbody.appendChild(tr); }); tbl.appendChild(tbody); container.appendChild(tbl); showExportButtons(container, table, 'cia', role);
  if(role==='edit'){ var btn=document.createElement('button'); btn.innerText='Save CIA Marks'; btn.onclick=function(){ var inputs = tbl.querySelectorAll('input[data-reg]'); var map={}; inputs.forEach(function(inp){ var r = inp.getAttribute('data-reg'); var idx = Number(inp.getAttribute('data-idx')); if(!map[r]) map[r]=[]; map[r][idx] = inp.value? Number(inp.value):null; }); var res = saveCIAMarks(table.id, map); if(res && res.ok){ alert('Saved'); renderCIATable(container, getCIATableById(table.id),'view'); } else { alert('Save failed: '+ (res.msg || 'Permission denied or error')); } }; container.appendChild(btn); }
}

// Small helper: build a simple class list from users
function getClasses(){ var users = getAllUsers(); var classes = Array.from(new Set(users.filter(u=>u.role==='Student').map(s=> s.class || '').filter(Boolean))); return classes; }

// --- Export & Print helpers ---
function _downloadFile(filename, content){ var link = document.createElement('a'); link.setAttribute('href', 'data:text/csv;charset=utf-8,' + encodeURIComponent(content)); link.setAttribute('download', filename); document.body.appendChild(link); link.click(); document.body.removeChild(link); }

function exportExamCSV(table){ if(!table) return; var cols = ['Name','RegNo','Mark']; var rows = table.rows.map(function(r){ return [r.username, r.regno, (r.mark===null?'':r.mark)]; }); var csv = cols.join(',') + '\n' + rows.map(function(r){ return r.map(function(c){ if(typeof c === 'string' && c.indexOf(',')>-1) return '"'+c.replace(/"/g,'""')+'"'; return c; }).join(','); }).join('\n'); _downloadFile(table.examName+'_'+table.subject+'_'+table.className+'.csv', csv); }

function exportCIACSV(table){ if(!table) return; var cols = ['Name','RegNo'].concat(table.columns.map(c=>c.name)); var rows = table.rows.map(function(r){ return [r.username, r.regno].concat(r.marks.map(m=> m===null? '': m)); }); var csv = cols.join(',') + '\n' + rows.map(function(r){ return r.map(function(c){ if(typeof c === 'string' && c.indexOf(',')>-1) return '"'+c.replace(/"/g,'""')+'"'; return c; }).join(','); }).join('\n'); _downloadFile(table.subject+'_'+table.className+'.csv', csv); }

function printTableAsPage(table,type){ 
  var html = '<html><head><title>Print</title><link rel="stylesheet" href="../css/style.css"></head><body>';
  // Detect aggregated fake table (subject === 'Aggregate')
  if(table && table.subject === 'Aggregate'){
    // aggregated print: include logo/header
    html += '<div class="print-exam-header"><div class="logo"></div><div class="title"><h1>SCIENTIA</h1><div>Exam Report</div></div><div class="meta">'+(table.examName||'')+'<br/>'+ (table.className||'') +'</div></div>';
    html += '<table border="1" style="border-collapse:collapse;padding:4px;width:100%;">';
    html += '<tr><th>Subject</th><th>Mark</th><th>Out Of</th><th>Pass / Fail</th></tr>' + table.rows.map(r=> '<tr><td>'+r.username+'</td><td>'+ (r.mark===null? '' : r.mark) +'</td><td>'+(r.maxMarks||'')+'</td><td>'+(r.passMarks!==undefined? (Number(r.mark) >= Number(r.passMarks) ? '\u2714' : '\u2718') : '')+'</td></tr>').join('');
    html += '</table>';
    // compute total and average
    var total = table.rows.reduce(function(acc,r){ return acc + (r.mark? Number(r.mark):0); }, 0);
    var count = table.rows.reduce(function(acc,r){ return acc + (r.mark!==null && r.mark!==undefined && r.mark!==''?1:0); }, 0);
    var avg = count? Math.round((total/count)*100)/100 : 0;
    html += '<div style="padding:12px;background:#e8f7ef;border-radius:6px;margin-top:8px;font-weight:700;">Grand Total: '+total+' | Avg: '+avg+'</div>';
  } else {
    // regular print
    html += '<h3>'+ (type==='exam' ? table.examName+' - '+table.subject : table.subject) + ' ('+table.className+')</h3>';
    html += '<table border="1" style="border-collapse:collapse;padding:4px;">';
    if(type==='exam'){ html += '<tr><th>Name</th><th>RegNo</th><th>Mark</th></tr>' + table.rows.map(r=> '<tr><td>'+r.username+'</td><td>'+r.regno+'</td><td>'+ (r.mark===null? '': r.mark) +'</td></tr>').join(''); }
    else { html += '<tr><th>Name</th><th>RegNo</th>'+ table.columns.map(c=> '<th>'+c.name+'</th>').join('') + '</tr>' + table.rows.map(r=> '<tr><td>'+r.username+'</td><td>'+r.regno+'</td>'+ r.marks.map(m=> '<td>'+ (m===null? '' : m) +'</td>').join('') + '</tr>').join(''); }
    html += '</table>';
  }
  html += '</body></html>';
  var w = window.open('', '_blank'); w.document.write(html); w.document.close(); w.focus(); w.print();
}

// Render combined exam upload table: all students and all subjects for exam/class
function renderExamUploadCombined(container, examName, className, tables, role){
  container.innerHTML = '';
  if(!tables || !tables.length) { container.innerHTML = '<p>No exam data for this exam/class</p>'; return; }
  // build a student list from the first table (all tables for same exam/class should have same students)
  var students = tables.length > 0 ? tables[0].rows.map(r => ({ username: r.username, regno: r.regno })) : [];
  // build a column list (one per subject from tables)
  var subjects = tables.map(t => ({ subject: t.subject, tableId: t.id, maxMarks: t.maxMarks, passMarks: t.passMarks }));
  // Create header
  var card = document.createElement('div'); card.className = 'exam-card';
  var h = document.createElement('div'); h.className = 'exam-header'; h.innerHTML = '<div>'+examName+' ('+className+')</div>';
  card.appendChild(h);
  container.appendChild(card);
  // Create table: Name | RegNo | Subject1 Mark (Out) | Subject1 Pass/Fail | Subject2 Mark (Out) | ...
  var tbl = document.createElement('table'); tbl.className = 'exam-table';
  var thead = document.createElement('thead'); var trh = document.createElement('tr'); trh.innerHTML = '<th>Student</th><th>Reg No</th>' + subjects.map(s => '<th>'+s.subject+'</th><th>Out Of</th><th>Pass/Fail</th>').join('');
  thead.appendChild(trh); tbl.appendChild(thead);
  var tbody = document.createElement('tbody');
  students.forEach(function(student){
    var tr = document.createElement('tr');
    var cells = '<td>'+student.username+'</td><td>'+student.regno+'</td>';
    // for each subject, find the mark for this student and allow edit
    subjects.forEach(function(subj){
      var table = tables.find(t=> t.id === subj.tableId);
      var row = table ? table.rows.find(r=> r.regno === student.regno) : null;
      var mark = row ? (row.mark === null ? '' : row.mark) : '';
      var markInput = (role === 'edit' ? '<input data-tableid="'+subj.tableId+'" data-reg="'+student.regno+'" value="'+mark+'" style="width:60px;">' : mark);
      var passFail = (row && row.mark !== null ? (Number(row.mark) >= Number(subj.passMarks) ? '&#10004;' : '&#10008;') : '');
      cells += '<td>'+markInput+'</td><td>'+subj.maxMarks+'</td><td class="pass-fail">'+passFail+'</td>';
    });
    tr.innerHTML = cells;
    tbody.appendChild(tr);
  });
  tbl.appendChild(tbody); container.appendChild(tbl);
  if(role === 'edit'){
    var saveBtn = document.createElement('button'); saveBtn.innerText = 'Save All Marks'; saveBtn.style.marginTop = '12px'; saveBtn.onclick = function(){
      var inputs = tbl.querySelectorAll('input[data-tableid]');
      // group by table id
      var groupedMarks = {};
      inputs.forEach(function(inp){
        var tid = inp.getAttribute('data-tableid'); var reg = inp.getAttribute('data-reg'); var val = inp.value;
        if(!groupedMarks[tid]) groupedMarks[tid] = {};
        groupedMarks[tid][reg] = val ? Number(val) : null;
      });
      // save each table separately
      var allOk = true;
      Object.keys(groupedMarks).forEach(function(tid){
        var res = saveExamMarks(tid, groupedMarks[tid]);
        if(!res || !res.ok) allOk = false;
      });
      if(allOk){ alert('All marks saved'); renderExamUploadCombined(container, examName, className, tables.map(t=> getExamTableById(t.id)), 'view'); } else { alert('Save failed'); }
    };
    container.appendChild(saveBtn);
  }
}

function showExportButtons(container, table, type, role){ if(role !== 'view') return; var wrap = document.createElement('div'); wrap.style.marginTop='8px'; var exportBtn = document.createElement('button'); exportBtn.className='exporter'; exportBtn.innerText = 'Export CSV'; exportBtn.onclick = function(){ if(type==='exam') exportExamCSV(table); else exportCIACSV(table); }; var printBtn = document.createElement('button'); printBtn.className='exporter'; printBtn.innerText = 'Print'; printBtn.style.marginLeft='8px'; printBtn.onclick = function(){ printTableAsPage(table, type); }; wrap.appendChild(exportBtn); wrap.appendChild(printBtn); container.appendChild(wrap); }

