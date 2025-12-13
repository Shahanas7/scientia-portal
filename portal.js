// Show/hide class field on Student role selection (register & login pages)
function showClassInput() {
    var role = document.getElementById('role');
    var classDiv = document.getElementById('classDiv');
    if(role && classDiv) {
      classDiv.style.display = (role.value === 'Student') ? 'block' : 'none';
    }
}

// Dashboard role-based navigation (insert this into dashboard.js if dynamic menu is used)
function setRoleBasedMenu(role) {
  var items = document.querySelectorAll('nav ul li');
  items.forEach(function(li){ li.style.display = 'none'; });
  function show(key){ var el = document.querySelector('nav ul li[data-key="'+key+'"]'); if(el) el.style.display='list-item'; }
  if(role === 'Student'){
    show('profile'); show('fees_receipt'); show('fees_structure'); show('fees_balance'); show('fees_history'); show('marks'); show('settings'); show('logout');
  } else if(role === 'Teacher'){
    show('profile'); show('students'); show('marks'); show('payments'); show('settings'); show('logout');
  } else if(role === 'Admin' || role === 'Head Admin'){
    items.forEach(function(li){ li.style.display='list-item'; });
  }
}

// Theme switching logic
function setTheme(theme) {
  // Keep existing classes but ensure theme classes are applied
  document.body.classList.remove('theme-light','theme-blue','theme-gold');
  if(theme) document.body.classList.add(theme);
  localStorage.setItem("portalTheme", theme || '');
}
function loadTheme() {
  var theme = localStorage.getItem("portalTheme");
  if(theme) {
    document.body.classList.remove('theme-light','theme-blue','theme-gold');
    document.body.classList.add(theme);
  }
}
// preserve existing window.onload consumers by wrapping
var _prevOnload = window.onload || function(){};
window.onload = function() {
  try { showClassInput(); } catch(e){}
  try { loadTheme(); } catch(e){}
  try { _prevOnload(); } catch(e){}
}
