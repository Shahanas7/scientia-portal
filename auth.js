// Auth and storage helper for Scientia Portal
var STORAGE_USERS = 'sc_users_v1';
var STORAGE_CURRENT = 'sc_current_v1';

function _getUsers() {
	try { return JSON.parse(localStorage.getItem(STORAGE_USERS) || '[]'); } catch(e){ return []; }
}
function _saveUsers(users) { localStorage.setItem(STORAGE_USERS, JSON.stringify(users)); }

function _getCurrent() {
	try { return JSON.parse(localStorage.getItem(STORAGE_CURRENT) || 'null'); } catch(e){ return null; }
}
function _setCurrent(user) { localStorage.setItem(STORAGE_CURRENT, JSON.stringify(user)); }

// Seed Head Admin if not present
function _seedHeadAdmin(){
	var users = _getUsers();
	var exists = users.some(u => u.username === 'Shahanas10S' && u.regno === 'SA1504');
	if(!exists) {
		users.push({
			role: 'Admin',
			username: 'Shahanas10S',
			regno: 'SA1504',
			class: '',
			password: 'admin123',
			phone: '',
			isHead: true
		});
		_saveUsers(users);
	}
}

_seedHeadAdmin();

function registerUser(payload){
	var users = _getUsers();
	if(!payload.username || !payload.regno || !payload.password) { alert('Please fill required fields'); return; }
	if(users.some(u=> u.regno === payload.regno)) { alert('Register number already used'); return; }
	if(users.some(u=> u.username.toLowerCase() === payload.username.toLowerCase())) { alert('Username already used'); return; }
	var user = {
		role: payload.role,
		username: payload.username,
		regno: payload.regno,
		class: payload.class || '',
		password: payload.password,
		phone: payload.phone || '',
		isHead: false
	};
	users.push(user);
	_saveUsers(users);
	_setCurrent(user);
	window.location.href = 'dashboard.html';
}

function loginUser(creds){
	var users = _getUsers();
	var user = users.find(u => (u.username === creds.username || u.regno === creds.regno) && u.password === creds.password && u.role === creds.role);
	if(!user) {
		alert('Invalid credentials or role.');
		return;
	}
	_setCurrent(user);
	window.location.href = 'dashboard.html';
}

function logoutUser(){
	localStorage.removeItem(STORAGE_CURRENT);
	window.location.href = 'index.html';
}

function getCurrentUser(){ return _getCurrent(); }

function requireAuth(redirectTo){
	var cur = getCurrentUser();
	if(!cur) { window.location.href = redirectTo || 'login.html'; return null; }
	return cur;
}

function updateUser(updated){
	var users = _getUsers();
	var idx = users.findIndex(u=> u.regno === updated.regno);
	if(idx === -1) return false;
	users[idx] = Object.assign(users[idx], updated);
	_saveUsers(users);
	_setCurrent(users[idx]);
	return true;
}

function getAllUsers(){ return _getUsers(); }

// Change password for current user
function changePassword(oldPass, newPass){
	var cur = getCurrentUser();
	if(!cur) return {ok:false, msg:'Not authenticated'};
	if(cur.password !== oldPass) return {ok:false, msg:'Old password is incorrect'};
	cur.password = newPass;
	var users = _getUsers();
	var idx = users.findIndex(u=> u.regno === cur.regno);
	if(idx === -1) return {ok:false, msg:'User not found'};
	users[idx].password = newPass;
	_saveUsers(users);
	_setCurrent(users[idx]);
	return {ok:true};
}
