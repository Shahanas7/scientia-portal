/*
  receipt_download.js - robust download handler (replaces previous versions)
  - Attaches click handler to #downloadReceiptBtn in popup
  - Inlines images via fetch -> dataURL to avoid canvas taint
  - Attempts programmatic PDF using jsPDF (if available)
  - If jsPDF not available or programmatic fails, uses html2canvas + jsPDF to create PDF or PNG fallback
  - Provides helpful messages and overlay
*/
(function(){
  var LOCAL_HTML2 = '../assets/vendor/html2canvas.min.js';
  var LOCAL_JSPDF = '../assets/vendor/jspdf.umd.min.js';
  var CDN_HTML2 = 'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js';
  var CDN_JSPDF = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';

  function loadScript(src){ return new Promise(function(resolve, reject){ if(!src) return reject(new Error('No script')); var s = document.createElement('script'); s.src = src; s.async = false; s.onload = function(){ resolve(); }; s.onerror = function(e){ reject(e); }; document.head.appendChild(s); }); }

  function ensureLib(libKey, localPath, cdn){ return new Promise(function(resolve){ if(window[libKey]) return resolve(); // already loaded
    // try local fallback first
    (localPath ? loadScript(localPath) : Promise.reject()).then(function(){ resolve(); }).catch(function(){ loadScript(cdn).then(function(){ resolve(); }).catch(function(){ resolve(); }); });
  }); }

  function fetchToDataUrl(url){ return fetch(url, {mode:'cors'}).then(function(resp){ if(!resp.ok) throw new Error('Failed to fetch '+url); return resp.blob(); }).then(function(blob){ return new Promise(function(resolve, reject){ var r = new FileReader(); r.onload = function(){ resolve(r.result); }; r.onerror = function(e){ reject(e); }; r.readAsDataURL(blob); }); }); }

  function inlineImages(root){ root = root || document; var imgs = Array.prototype.slice.call(root.querySelectorAll('img')); var elems = Array.prototype.slice.call(root.querySelectorAll('*')); var tasks = []; var failed = [];
    imgs.forEach(function(img){ var src = img.getAttribute('src') || ''; if(!src || src.indexOf('data:')===0) return; tasks.push(fetchToDataUrl(src).then(function(d){ img.setAttribute('src',d); }).catch(function(e){ failed.push(src); console.warn('inline img failed', src, e); })); });
    elems.forEach(function(el){ try{ var bg = window.getComputedStyle(el).getPropertyValue('background-image'); if(bg && bg !== 'none'){ var m = bg.match(/url\(["']?(.*?)["']?\)/); if(m && m[1] && m[1].indexOf('data:') !== 0){ var url = m[1]; tasks.push(fetchToDataUrl(url).then(function(d){ el.style.backgroundImage = 'url("' + d + '")'; }).catch(function(e){ failed.push(url); console.warn('inline bg failed', url, e); })); } } }catch(e){} });
    return Promise.all(tasks).then(function(){ return failed; }); }

  function showOverlay(msg){ try{ var o = document.getElementById('receiptPopupOverlay'); if(!o){ o=document.createElement('div'); o.id='receiptPopupOverlay'; o.style='position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,0.35);display:flex;align-items:center;justify-content:center;z-index:9999;color:#fff;font-size:18px;'; document.body.appendChild(o);} o.innerHTML = '<div style="background:rgba(0,0,0,0.75);padding:18px 22px;border-radius:10px;">'+(msg||'Processing...')+'</div>'; } catch(e){} }
  function hideOverlay(){ try{ var o=document.getElementById('receiptPopupOverlay'); if(o && o.parentNode) o.parentNode.removeChild(o); }catch(e){} }

  function buildPdfFromReceipt(el, jsPdfCtor){
    return new Promise(function(resolve, reject){ try{
      var studentEl = el.querySelector('.r-student');
      var name = studentEl && studentEl.querySelector('div:nth-child(1) strong') ? studentEl.querySelector('div:nth-child(1) strong').textContent : '';
      var regno = studentEl && studentEl.querySelector('div:nth-child(2) strong') ? studentEl.querySelector('div:nth-child(2) strong').textContent : '';
      var cls = studentEl && studentEl.querySelector('div:nth-child(3) strong') ? studentEl.querySelector('div:nth-child(3) strong').textContent : '';
      var rid = studentEl && studentEl.querySelector('div:nth-child(4) strong') ? studentEl.querySelector('div:nth-child(4) strong').textContent : '';
      var details = Array.prototype.slice.call(el.querySelectorAll('.r-line')).map(function(l){ var label = l.querySelector('span') ? l.querySelector('span').textContent : ''; var val = l.querySelector('strong') ? l.querySelector('strong').textContent : ''; return {label:label,val:val}; });
      var headerBg = el.querySelector('.receipt-header') ? (window.getComputedStyle(el.querySelector('.receipt-header')).backgroundImage || '') : '';
      var headerUrl = ''; var m = headerBg.match(/url\(["']?(.*?)["']?\)/); if(m && m[1]) headerUrl = m[1];
      var signTag = el.querySelector('.stamp img'); var signUrl = signTag ? signTag.src : '';
      Promise.all([headerUrl && headerUrl.indexOf('data:')!==0 ? fetchToDataUrl(headerUrl).catch(function(){return null}) : Promise.resolve(headerUrl || null), signUrl && signUrl.indexOf('data:')!==0 ? fetchToDataUrl(signUrl).catch(function(){return null}) : Promise.resolve(signUrl || null)]).then(function(vals){ var headerData = vals[0], signData = vals[1];
        try{ var pdf = new jsPdfCtor({ format: 'a4', unit:'mm' }); var w = pdf.internal.pageSize.getWidth(); var x=12,y=12; if(headerData){ pdf.addImage(headerData,'PNG', x, y, w-24, 30); y += 34; } pdf.setFontSize(12); pdf.setFont('helvetica','bold'); pdf.text('RECEIPT', w/2, y, {align:'center'}); y+=8; pdf.setFontSize(10); pdf.setFont('helvetica','normal'); pdf.text('Name: ' + name, x, y); y+=6; pdf.text('Register No: ' + regno, x, y); y+=6; pdf.text('Class: ' + cls, x, y); y+=6; pdf.text('Receipt ID: ' + (rid||''), x, y); y+=8; details.forEach(function(d){ pdf.text((d.label||'') + ' ' + (d.val||''), x, y); y+=6; }); if(signData){ pdf.addImage(signData, 'PNG', w-12-35, y+8, 35, 35); } pdf.save('receipt_' + (rid || (new Date()).getTime()) + '.pdf'); resolve(); }catch(e){ reject(e); }
      }).catch(function(err){ reject(err); });
    }catch(e){ reject(e); } }); }

  function attachHandler(){ var btn = document.getElementById('downloadReceiptBtn'); if(!btn) return; btn.addEventListener('click', function(){ if(location.protocol==='file:'){ alert('Running via file:// may block direct download. Please serve app via http or use Print → Save as PDF.'); window.print(); return; } btn.disabled=true; btn.style.opacity='0.6'; showOverlay('Preparing download...'); var el = document.querySelector('.receipt-template'); if(!el){ hideOverlay(); alert('Receipt not found'); btn.disabled=false; btn.style.opacity='1'; return; }
      // Ensure libraries: prefer local, fallback to CDN
      Promise.all([ensureLib('jspdf', LOCAL_JSPDF, CDN_JSPDF), ensureLib('html2canvas', LOCAL_HTML2, CDN_HTML2)]).then(function(){
        // Programmatic PDF first
        var jsPdfCtor = (window.jspdf && window.jspdf.jsPDF) ? window.jspdf.jsPDF : (window.jsPDF || null);
        if(jsPdfCtor){ buildPdfFromReceipt(el, jsPdfCtor).then(function(){ hideOverlay(); btn.disabled=false; btn.style.opacity='1'; }).catch(function(err){ console.warn('Programmatic PDF failed, fallback to canvas:', err); inlineImages(el).then(function(failed){ if(failed && failed.length){ var list = failed.slice(0,6).join('\n'); if(failed.length>6) list += '\n and ' + (failed.length-6) + ' more...'; var cont = confirm('Some images could not be inlined:\n'+list+'\n\nThis may block canvas export. Continue?'); if(!cont){ hideOverlay(); btn.disabled=false; btn.style.opacity='1'; return; } } // try html2canvas fallback
              if(window.html2canvas){ window.html2canvas(el, {scale:2}).then(function(canvas){ try{ var img = canvas.toDataURL('image/png'); if(jsPdfCtor){ var pdf = new jsPdfCtor({ unit:'px', format:[canvas.width, canvas.height] }); pdf.addImage(img, 'PNG', 0, 0, canvas.width, canvas.height); pdf.save('receipt_' + (el.dataset.id || (new Date()).getTime()) + '.pdf'); } else { var a = document.createElement('a'); a.href = img; a.download = 'receipt_' + (el.dataset.id || (new Date()).getTime()) + '.png'; document.body.appendChild(a); a.click(); document.body.removeChild(a); } hideOverlay(); btn.disabled=false; btn.style.opacity='1'; }catch(e){ hideOverlay(); btn.disabled=false; btn.style.opacity='1'; alert('Failed to create file from canvas: ' + (e && e.message)); } }).catch(function(e){ hideOverlay(); btn.disabled=false; btn.style.opacity='1'; alert('html2canvas failed: ' + (e && e.message) + '\nTry serving via http or use Print → Save as PDF.'); }); } else { // html2canvas not available
                hideOverlay(); btn.disabled=false; btn.style.opacity='1'; alert('No html2canvas available and programmatic PDF failed. Use Print → Save as PDF.'); }
            }).catch(function(e){ hideOverlay(); btn.disabled=false; btn.style.opacity='1'; alert('Failed to inline images: ' + (e && e.message)); }); });
        } else {
          // No jsPDF, try html2canvas route
          inlineImages(el).then(function(failed){ if(failed && failed.length){ var list = failed.slice(0,6).join('\n'); if(failed.length>6) list += '\n and ' + (failed.length-6) + ' more...'; var cont = confirm('Some images could not be inlined:\n'+list+'\n\nThis may block canvas export. Continue?'); if(!cont){ hideOverlay(); btn.disabled=false; btn.style.opacity='1'; return; } } if(window.html2canvas){ window.html2canvas(el, {scale:2}).then(function(canvas){ try{ var img = canvas.toDataURL('image/png'); var a = document.createElement('a'); a.href = img; a.download = 'receipt_' + (el.dataset.id || (new Date()).getTime()) + '.png'; document.body.appendChild(a); a.click(); document.body.removeChild(a); hideOverlay(); btn.disabled=false; btn.style.opacity='1'; }catch(e){ hideOverlay(); btn.disabled=false; btn.style.opacity='1'; alert('Canvas export failed: ' + (e && e.message)); } }).catch(function(e){ hideOverlay(); btn.disabled=false; btn.style.opacity='1'; alert('html2canvas failed: ' + (e && e.message)); }); } else { hideOverlay(); btn.disabled=false; btn.style.opacity='1'; alert('No html2canvas and no jsPDF found. Use Print → Save as PDF.'); } }).catch(function(e){ hideOverlay(); btn.disabled=false; btn.style.opacity='1'; alert('Failed to inline images: ' + (e && e.message)); }); }
      }).catch(function(e){ hideOverlay(); btn.disabled=false; btn.style.opacity='1'; console.warn('Failed to load libs', e); alert('Failed to load required libraries. Please check network or try Print → Save as PDF.'); });
    }); }

  if(document.readyState === 'complete' || document.readyState === 'interactive') attachHandler(); else document.addEventListener('DOMContentLoaded', attachHandler);
})();
/*
  receipt_download.js
  - Attach a download handler to the popup's #downloadReceiptBtn so that the receipt
    card can be exported as a PDF using html2canvas + jsPDF.
  - Fallbacks:
    - If images cannot be inlined (CORS), warn the user and ask whether to continue.
    - If jsPDF isn't available, export PNG instead.
    - If the page is opened via file://, fallback to window.print() because canvas operations are often restricted.
    - Provide a simple overlay while processing.

  This file is meant to be loaded inside the opening popup window (so `document` is the popup's document).
*/
(function(){
  var LOCAL_HTML2 = '../assets/vendor/html2canvas.min.js';
  var LOCAL_JSPDF = '../assets/vendor/jspdf.umd.min.js';
  var CDN_HTML2 = 'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js';
  var CDN_JSPDF = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';

  function loadScript(src, onload, onerror){
    if(!src) return onerror && onerror(new Error('No script src'));
    var s = document.createElement('script'); s.src = src; s.onload = onload; s.onerror = onerror || function(e){ console.warn('Failed to load script', src, e); };
    document.head.appendChild(s);
  }

  function ensureLib(libKey, localPath, cdn, cb){
    // libKey is 'html2canvas' or 'jspdf' used on window
    if(window[libKey]) return cb();
    // If local script exists, try it first
    if(localPath){
      loadScript(localPath, function(){ if(window[libKey]) return cb(); // try CDN next
        loadScript(cdn, cb, cb);
      }, function(){ loadScript(cdn, cb, cb); });
    } else {
      loadScript(cdn, cb, cb);
    }
  }

  // Convert an URL to a data URI via fetch + blob -> dataURL
  function urlToDataURI(url){
    return fetch(url, {mode:'cors'}).then(function(resp){ if(!resp.ok) throw new Error('Failed to fetch '+url); return resp.blob(); }).then(function(blob){ return new Promise(function(resolve, reject){ var reader = new FileReader(); reader.onload = function(){ resolve(reader.result); }; reader.onerror = function(e){ reject(e); }; reader.readAsDataURL(blob); }); });
  }

  // Inline images (img tags & background-image) within root and return object with failed list
  function inlineImages(root){
    root = root || document;
    var promises = [];
    var failed = [];

    // <img> tags
    Array.prototype.slice.call(root.querySelectorAll('img')).forEach(function(img){
      var src = img.getAttribute('src') || '';
      if(!src) return;
      if(src.indexOf('data:') === 0) return; // already inlined
      var p = urlToDataURI(src).then(function(dataUrl){ img.setAttribute('src', dataUrl); }).catch(function(e){ failed.push(src); console.warn('Could not inline image', src, e); });
      promises.push(p);
    });

    // background-image style
    Array.prototype.slice.call(root.querySelectorAll('*')).forEach(function(el){
      try{
        var bg = window.getComputedStyle(el).getPropertyValue('background-image');
        if(bg && bg !== 'none'){
          var m = bg.match(/url\(["']?(.*?)["']?\)/);
          if(m && m[1] && m[1].indexOf('data:') !== 0){
            var url = m[1];
            var p = urlToDataURI(url).then(function(dataUrl){ el.style.backgroundImage = 'url("' + dataUrl + '")'; }).catch(function(e){ failed.push(url); console.warn('Could not inline background', url, e); });
            promises.push(p);
          }
        }
      }catch(e){ /* ignore */ }
    });

    return Promise.all(promises).then(function(){ return { failed: failed }; });
  }

  function showOverlay(msg){
    try{
      var o = document.getElementById('receiptPopupOverlay');
      if(!o){ o = document.createElement('div'); o.id = 'receiptPopupOverlay'; o.style = 'position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,0.35);display:flex;align-items:center;justify-content:center;z-index:9999;color:#fff;font-size:18px;'; document.body.appendChild(o); }
      o.innerHTML = '<div style="background:rgba(0,0,0,0.75);padding:18px 22px;border-radius:10px;">'+(msg||'Preparing...')+'</div>';
    }catch(e){}
  }
  function hideOverlay(){ try{ var o = document.getElementById('receiptPopupOverlay'); if(o && o.parentNode) o.parentNode.removeChild(o); }catch(e){} }

  function attachHandler(){
    var btn = document.getElementById('downloadReceiptBtn'); if(!btn) return;
    btn.addEventListener('click', function(){
      // Quick fallback: local file access won't permit fetch/canvas reliably
      if(location.protocol === 'file:'){
        alert('Note: You are running the app from file://. For direct downloads, please serve the app using a local server (e.g., `python -m http.server`) and open via http://localhost. This popup will open the print dialog as a fallback.');
        window.print();
        return;
      }

      showOverlay('Preparing download...');
      var el = document.querySelector('.receipt-template'); if(!el){ hideOverlay(); return alert('Receipt view not found'); }

      // ensure libs are loaded; prefer local copies
      var tasks = [];
      if(!window.html2canvas) tasks.push(new Promise(function(r){ ensureLib('html2canvas', LOCAL_HTML2, CDN_HTML2, r); }));
      if(!window.jspdf && !window.jsPDF) tasks.push(new Promise(function(r){ ensureLib('jspdf', LOCAL_JSPDF, CDN_JSPDF, r); }));
      Promise.all(tasks).then(function(){
        // Inline images; if some couldn't be inlined we warn the user and allow them to continue anyway
        inlineImages(el).then(function(res){
          if(res && res.failed && res.failed.length){
            var list = res.failed.slice(0, 6).join('\n');
            if(res.failed.length > 6) list += '\n and ' + (res.failed.length - 6) + ' more...';
            var doIt = confirm('Some images could not be inlined and may block PDF export (tainting).\n' + list + '\n\nServe the app via http(s) or ensure images are same-origin to avoid this problem.\n\nClick OK to attempt export anyway, or Cancel to stop (you can use Print → Save as PDF).');
            if(!doIt){ hideOverlay(); return; }
          }

          // Attempt to capture
          try{
            window.html2canvas(el, { scale: 2 }).then(function(canvas){
              try{
                var img = canvas.toDataURL('image/png');
                var jsPdfCtor = (window.jspdf && window.jspdf.jsPDF) ? window.jspdf.jsPDF : (window.jsPDF || null);
                if(!jsPdfCtor){ // fallback to PNG download
                  var lnk = document.createElement('a'); lnk.href = img; lnk.download = 'receipt_' + (el.dataset.id || (new Date()).getTime()) + '.png'; document.body.appendChild(lnk); lnk.click(); document.body.removeChild(lnk); hideOverlay(); return;
                }
                var pdf = new jsPdfCtor({ unit: 'px', format:[canvas.width, canvas.height] });
                pdf.addImage(img, 'PNG', 0, 0, canvas.width, canvas.height);
                var filename = 'receipt_' + (el.dataset.id || (new Date()).getTime()) + '.pdf';
                pdf.save(filename);
                hideOverlay();
              }catch(e){
                console.error('pdf creation error', e); hideOverlay(); alert('PDF generation failed: ' + (e && e.message) + '\nYou can use Print → Save as PDF as a fallback.');
              }
            }).catch(function(e){
              // html2canvas failed: try constructing a PDF programmatically as fallback
              console.warn('html2canvas failed, trying programmatic PDF generation:', e);
              var jsPdfCtor = (window.jspdf && window.jspdf.jsPDF) ? window.jspdf.jsPDF : (window.jsPDF || null);
              if(jsPdfCtor){
                buildPdfFromReceipt(el, jsPdfCtor).then(function(){ hideOverlay(); }).catch(function(err){ console.error('programmatic PDF failed', err); hideOverlay(); alert('Download failed: ' + (err && err.message) + '\nAs a fallback, use Print → Save as PDF.'); window.print(); });
              } else {
                // no programmatic PDF available; give helpful message
                hideOverlay();
                alert('Download failed: ' + (e && e.message) + '\nAs a fallback, use Print → Save as PDF.');
                window.print();
              }
              return;
              console.error('html2canvas failed', e);
            });
            });
          }catch(err){
            console.error('capture error', err);
            hideOverlay();
            alert('Failed to capture the receipt: ' + (err && err.message));
          }
        }).catch(function(e){
          console.error('Failed to inline images', e); hideOverlay(); alert('Failed to prepare receipt for export: ' + (e && e.message) + '\nTry serving the app via http(s) or ensure assets are same-origin.');
        });
      }).catch(function(e){ console.warn('Library load failed', e); }
      );
    });
  }

  // Programmatically generate a PDF from receipt content using jsPDF (avoids DOM canvas)
  function buildPdfFromReceipt(el, jsPdfCtor){
    return new Promise(function(resolve, reject){
      try{
        // Get data from receipt DOM
        var studentDivs = el.querySelectorAll('.r-student div');
        var name = (studentDivs[0] && studentDivs[0].querySelector('strong') && studentDivs[0].querySelector('strong').textContent) || '';
        var regno = (studentDivs[1] && studentDivs[1].querySelector('strong') && studentDivs[1].querySelector('strong').textContent) || '';
        var className = (studentDivs[2] && studentDivs[2].querySelector('strong') && studentDivs[2].querySelector('strong').textContent) || '';
        var receiptId = (studentDivs[3] && studentDivs[3].querySelector('strong') && studentDivs[3].querySelector('strong').textContent) || '';
        var lines = Array.prototype.slice.call(el.querySelectorAll('.r-line')) || [];
        var details = lines.map(function(l){ var label = (l.querySelector('span') && l.querySelector('span').textContent)||''; var value = (l.querySelector('strong') && l.querySelector('strong').textContent)||''; return {label: label.trim(), value: value.trim()}; });

        // Try to find header background image and signature image (inlined earlier if possible)
        var header = el.querySelector('.receipt-header'); var headerBg = null;
        if(header){ var bg = window.getComputedStyle(header).backgroundImage || ''; var m = bg.match(/url\(["']?(.*?)['"]?\)/); if(m && m[1]) headerBg = m[1]; }
        var signImg = el.querySelector('.stamp img'); var signSrc = signImg ? signImg.getAttribute('src') : null;

        // Fetch images (header and signature) as dataURI if needed
        var fetchPromises = [];
        var headerData = null, signData = null;
        if(headerBg && headerBg.indexOf('data:') !== 0){ fetchPromises.push(urlToDataURI(headerBg).then(function(r){ headerData = r; }).catch(function(e){ console.warn('failed header fetch', e); })); }
        if(signSrc && signSrc.indexOf('data:') !== 0){ fetchPromises.push(urlToDataURI(signSrc).then(function(r){ signData = r; }).catch(function(e){ console.warn('failed sign fetch', e); })); }

        Promise.all(fetchPromises).then(function(){
          try{
            // create pdf (A4 in mm) using jsPdfCtor
            var pdf = new jsPdfCtor({ format: 'a4', unit: 'mm' });
            var pageWidth = pdf.internal.pageSize.getWidth();
            var margin = 12; var y = 12;
            if(headerData){
              // draw header as image scaled to page width minus margin
              var imgWidth = pageWidth - margin*2; var imgHeight = imgWidth * 0.18; // proportional
              pdf.addImage(headerData, 'PNG', margin, y, imgWidth, imgHeight);
              y += imgHeight + 6;
            }
            pdf.setFontSize(12); pdf.setTextColor('#163a6a'); pdf.setFont('helvetica','bold');
            pdf.text('Receipt', pageWidth/2, y, { align: 'center' }); y += 8;
            pdf.setFontSize(10); pdf.setFont('helvetica','normal');
            pdf.text('Student Name: ' + name, margin, y); y += 6;
            pdf.text('Register Number: ' + regno, margin, y); y += 6;
            pdf.text('Class: ' + className, margin, y); y += 6;
            pdf.text('Receipt ID: ' + receiptId, margin, y); y += 8;
            details.forEach(function(d){ pdf.text(d.label + ' ' + d.value, margin, y); y += 6; });
            // signature
            if(signData){ var sW = 40; var sH = 40; pdf.addImage(signData, 'PNG', pageWidth - margin - sW, y + 6, sW, sH); }
            pdf.save('receipt_' + (receiptId || (new Date()).getTime()) + '.pdf');
            resolve();
          }catch(err){ reject(err); }
        }).catch(function(err){ console.warn('image fetch error for programmatic pdf', err); reject(err); });
      }catch(e){ reject(e); }
    });
  }

  if(document.readyState === 'complete' || document.readyState === 'interactive') attachHandler(); else document.addEventListener('DOMContentLoaded', attachHandler);
})();
/* receipt_download.js - attaches download handler to receipt popup
   Behavior:
   - Wait for DOM ready
   - Ensure html2canvas and jsPDF present (load from CDN if not)
   - Attach click handler on #downloadReceiptBtn to capture .receipt-template as canvas and save PDF (or PNG fallback)
*/

 (function(){
  var LOCAL_HTML2 = '../assets/vendor/html2canvas.min.js';
  var LOCAL_JSPDF = '../assets/vendor/jspdf.umd.min.js';
  var CDN_HTML2 = 'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js';
  var CDN_JSPDF = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';

  function loadScript(src, onload, onerror){ var s = document.createElement('script'); s.src = src; s.onload = onload; s.onerror = onerror || function(e){ console.warn('Failed to load script', src, e); }; document.head.appendChild(s); }

  function ensureLib(globalName, cdn, cb){ if(window[globalName]) return cb();
    // Try local vendor first, fallback to CDN
    loadScript( LOCAL_HTML2 && (globalName === 'html2canvas') ? LOCAL_HTML2 : (LOCAL_JSPDF && (globalName === 'jspdf') ? LOCAL_JSPDF : null), function(){ if(window[globalName]) return cb(); loadScript(cdn, cb, function(){ cb(); }); }, function(){ loadScript(cdn, cb, function(){ cb(); }); });
  }

  function attachHandler(){
    var btn = document.getElementById('downloadReceiptBtn'); if(!btn) return;
        btn.addEventListener('click', function(){
          if(location.protocol === 'file:'){
            alert('Note: You are running the app from file://. PDF generation may fail due to browser restrictions on local files. The receipt will open in the print dialog — choose Save as PDF. Consider serving the app with a static server (e.g., `python -m http.server`) for direct downloads.');
            // fallback: use print dialog when running from file protocol
            window.print();
            return;
          }
        showOverlay('Preparing download...');
      var el = document.querySelector('.receipt-template'); if(!el) return alert('Receipt not found');
      // we ensure html2canvas and jsPDF available
                  }).catch(function(e){ console.error('html2canvas failed', e); alert('Download failed: ' + (e && e.message)); }).finally(function(){ hideOverlay(); });
                }catch(err){ console.error('capture error', err); alert('Failed to generate download: ' + (err && err.message)); hideOverlay(); }
        }

        function showOverlay(msg){
          try{
            var o = document.getElementById('receiptPopupOverlay');
            if(!o){ o = document.createElement('div'); o.id = 'receiptPopupOverlay'; o.style = 'position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,0.35);display:flex;align-items:center;justify-content:center;z-index:9999;color:#fff;font-size:18px;'; document.body.appendChild(o); }
            o.innerHTML = '<div style="background:rgba(0,0,0,0.75);padding:18px 22px;border-radius:10px;">'+(msg||'Preparing...')+'</div>';
          }catch(e){/* ignore overlay errors */}
        }
        function hideOverlay(){ try{ var o = document.getElementById('receiptPopupOverlay'); if(o) o.parentNode.removeChild(o); }catch(e){} }
      var loadTasks = [];
      if(!window.html2canvas){ loadTasks.push(new Promise(function(res){ ensureLib('html2canvas', CDN_HTML2, res); })); }
      if(!window.jspdf && !window.jsPDF){ loadTasks.push(new Promise(function(res){ ensureLib('jspdf', CDN_JSPDF, res); })); }
      Promise.all(loadTasks).then(function(){ doCapture(); }).catch(function(e){ console.warn('Failed to load libraries, attempting capture with what is available.', e); doCapture(); });
      function doCapture(){
        try{
            // Inline external images (img tags and background-image) to avoid canvas tainting
            inlineImages(el).then(function(){
              window.html2canvas(el, { scale: 2 }).then(function(canvas){
            var img = canvas.toDataURL('image/png');
            var jsPdfCtor = (window.jspdf && window.jspdf.jsPDF) ? window.jspdf.jsPDF : (window.jsPDF || null);
            if(!jsPdfCtor){ // fallback to PNG download
              var l = document.createElement('a'); l.href = img; l.download = 'receipt_' + (el.dataset.id || (new Date()).getTime()) + '.png'; document.body.appendChild(l); l.click(); document.body.removeChild(l); return;
            }
            var pdf = new jsPdfCtor({ unit: 'px', format:[canvas.width, canvas.height] });
            pdf.addImage(img, 'PNG', 0, 0, canvas.width, canvas.height);
            var filename = 'receipt_' + (el.dataset.id || (new Date()).getTime()) + '.pdf';
            pdf.save(filename);
            }).catch(function(e){ console.error('html2canvas failed', e); alert('Download failed: ' + (e && e.message)); });
          }).catch(function(e){ console.error('Failed to inline images', e); alert('Failed to prepare receipt for export: ' + (e && e.message)); });
        }catch(e){ console.error('capture error', e); alert('Failed to generate download: ' + (e && e.message)); }
      }
    });
  }

  // Convert an URL to a data URI via fetch + blob -> dataURL
  function urlToDataURI(url){ return fetch(url, {mode: 'cors'}).then(function(resp){ if(!resp.ok) throw new Error('Failed to fetch '+url); return resp.blob(); }).then(function(blob){ return new Promise(function(res, rej){ var reader = new FileReader(); reader.onload = function(){ res(reader.result); }; reader.onerror = function(e){ rej(e); }; reader.readAsDataURL(blob); }); }); }

  // Inline img tags and background-image URLs inside 'root' element
  function inlineImages(root){
    root = root || document;
    var promises = [];
    // images
    Array.prototype.slice.call(root.querySelectorAll('img')).forEach(function(img){
      var src = img.getAttribute('src') || '';
      if(!src) return;
      // ignore data URLs
      if(src.indexOf('data:') === 0) return;
      promises.push(urlToDataURI(src).then(function(dataUrl){ img.setAttribute('src', dataUrl); }).catch(function(e){ console.warn('Could not inline image', src, e); }));
    });
    // background-image
    var all = root.querySelectorAll('*');
    Array.prototype.slice.call(all).forEach(function(el){
      var style = window.getComputedStyle(el);
      var bg = style.getPropertyValue('background-image');
      if(bg && bg !== 'none'){
        // extract url('...')
        var m = bg.match(/url\(["']?(.*?)["']?\)/);
        if(m && m[1] && m[1].indexOf('data:') !== 0){
          var url = m[1];
          promises.push(urlToDataURI(url).then(function(dataUrl){ el.style.backgroundImage = 'url("' + dataUrl + '")'; }).catch(function(e){ console.warn('Could not inline background', url, e); }));
        }
      }
    });
    return Promise.all(promises).then(function(){ return { failed: failed }; });
  }

  if(document.readyState === 'complete' || document.readyState === 'interactive') attachHandler(); else document.addEventListener('DOMContentLoaded', attachHandler);
})();
