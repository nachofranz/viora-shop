import { firebaseConfig, cloudinary } from './config.js';
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import { getAuth, onAuthStateChanged, GoogleAuthProvider, signInWithPopup, signInWithEmailAndPassword, createUserWithEmailAndPassword, sendPasswordResetEmail, signOut, updateProfile } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import { getFirestore, collection, doc, getDoc, setDoc, updateDoc, deleteDoc, onSnapshot, query, where, orderBy, limit, runTransaction, writeBatch, increment, arrayUnion } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

/* ================= helpers ================= */
const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const peso = n => '₱' + Number(n || 0).toLocaleString('en-PH', { maximumFractionDigits: 2 });
const now = () => Date.now();
const when = t => { const s = (now() - t) / 1000; if (s < 60) return 'just now'; if (s < 3600) return Math.floor(s / 60) + 'm ago'; if (s < 86400) return Math.floor(s / 3600) + 'h ago'; return new Date(t).toLocaleDateString('en-PH', { month: 'short', day: 'numeric' }); };
const stamp = t => new Date(t).toLocaleString('en-PH', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const cimg = (u, w) => typeof u === 'string' && u.includes('/image/upload/') ? u.replace('/image/upload/', `/image/upload/f_auto,q_auto,c_limit,w_${w}/`) : u;
const cdl = u => typeof u === 'string' && u.includes('/image/upload/') ? u.replace('/image/upload/', '/image/upload/fl_attachment:gcash-qr/') : u;

if (!firebaseConfig.apiKey || firebaseConfig.apiKey.startsWith('PASTE')) {
  $('#main').innerHTML = '<div class="wrap"><div class="box"><h2>Setup needed</h2><p>Open <b>public/config.js</b> and paste your Firebase config and Cloudinary details, then reload. See README.md for the steps.</p></div></div>';
  throw new Error('VIORA: config.js not filled in');
}
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

const FLOW = ['Placed', 'Confirmed', 'Preparing', 'Out for delivery', 'Delivered'];
const NEXT = { Placed: 'Confirmed', Confirmed: 'Preparing', Preparing: 'Out for delivery', 'Out for delivery': 'Delivered' };
const NEXT_LABEL = { Placed: 'Confirm order', Confirmed: 'Start preparing', Preparing: 'Mark out for delivery', 'Out for delivery': 'Mark delivered' };
const STEP_TEXT = { Placed: 'Order placed', Confirmed: 'Seller confirmed the order', Preparing: 'Items are being packed', 'Out for delivery': 'Out for delivery', Delivered: 'Delivered', Cancelled: 'Cancelled' };
const CUST_TEXT = { Placed: 'Waiting for the seller to confirm', Confirmed: 'The seller confirmed your order', Preparing: 'Your items are being packed', 'Out for delivery': 'Your order is on the way', Delivered: 'Your order was delivered', Cancelled: 'This order was cancelled' };
const CTABS = [['All', null], ['To confirm', ['Placed']], ['To ship', ['Confirmed', 'Preparing']], ['To receive', ['Out for delivery']], ['Completed', ['Delivered']], ['Cancelled', ['Cancelled']]];
const STABS = [['New', ['Placed']], ['To prepare', ['Confirmed', 'Preparing']], ['Shipping', ['Out for delivery']], ['Delivered', ['Delivered']], ['Cancelled', ['Cancelled']], ['All', null]];
const stCls = s => s === 'Out for delivery' ? 'Out' : s;

const ICONS = { home: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z', cart: 'M3 4h2l2.4 11.2a1 1 0 0 0 1 .8h9.2a1 1 0 0 0 1-.8L20 8H6.2M9 20.5a.5.5 0 1 0 0-1 .5.5 0 0 0 0 1zM17 20.5a.5.5 0 1 0 0-1 .5.5 0 0 0 0 1z', chat: 'M4 5h16v11H9l-5 4z', bell: 'M6 16v-5a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0', user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0', box: 'M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10', receipt: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6', mega: 'M3 10v4h3l7 4V6l-7 4zM17 9a4 4 0 0 1 0 6', back: 'M15 5l-7 7 7 7', plus: 'M12 5v14M5 12h14', trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13', edit: 'M4 20h4L19 9l-4-4L4 16z', search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4', chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2', store: 'M3 9l2-5h14l2 5M3 9h18v1a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0zM5 13v7h14v-7', check: 'M5 12l5 5 9-10', x: 'M6 6l12 12M18 6L6 18', send: 'M4 12l16-8-6 16-3-7z', truck: 'M2 6h12v10H2zM14 10h4l3 3v3h-7M6 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z', wallet: 'M3 7h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM3 7l12-3v3M16 14h1', pack: 'M4 8l8-4 8 4-8 4zM4 8v8l8 4 8-4V8', star: 'M12 4l2.5 5 5.5.8-4 3.9.9 5.5-4.9-2.6-4.9 2.6.9-5.5-4-3.9 5.5-.8z', gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1', image: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15 9h.01', out: 'M10 4H5v16h5M14 8l4 4-4 4M18 12H9' };
const ic = (n, s = 22) => `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICONS[n]}"/></svg>`;
const GOOGLE = '<svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>';

const ARTS = {
  'Phone parts': '<rect x="70" y="30" width="60" height="120" rx="10" fill="#fff" opacity=".95"/><rect x="76" y="42" width="48" height="92" rx="3" fill="#222" opacity=".85"/>',
  Electronics: '<rect x="55" y="55" width="90" height="70" rx="6" fill="#fff" opacity=".95"/><rect x="80" y="72" width="40" height="36" rx="3" fill="#333" opacity=".85"/>' + [0, 1, 2, 3, 4].map(i => `<rect x="${68 + i * 14}" y="44" width="4" height="11" fill="#fff"/><rect x="${68 + i * 14}" y="125" width="4" height="11" fill="#fff"/>`).join(''),
  Accessories: '<rect x="60" y="40" width="80" height="100" rx="14" fill="#fff" opacity=".95"/><circle cx="100" cy="90" r="22" fill="none" stroke="#333" stroke-width="5" opacity=".8"/>',
  Tools: '<rect x="68" y="38" width="64" height="104" rx="10" fill="#fff" opacity=".95"/><rect x="77" y="48" width="46" height="30" rx="3" fill="#333" opacity=".85"/><circle cx="100" cy="108" r="17" fill="none" stroke="#333" stroke-width="5" opacity=".8"/>',
  Home: '<path d="M45 125q55-70 110-20v25H45z" fill="#fff" opacity=".95"/><path d="M45 130h110" stroke="#fff" stroke-width="8" stroke-linecap="round"/>'
};
const hue = s => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
function art(p, i = 0, w = 500) {
  const src = p && (p.imgs ? p.imgs[i] : p.img);
  if (src) return `<img src="${esc(cimg(src, w))}" alt="${esc(p.title)}" loading="lazy">`;
  const h = hue(p ? (p.id || '') + p.title : 'x'), g = 'g' + Math.random().toString(36).slice(2, 7);
  const shape = ARTS[p && p.cat] || '<path d="M60 70l40-20 40 20v50l-40 20-40-20z" fill="#fff" opacity=".95"/><path d="M60 70l40 20 40-20M100 90v50" stroke="#333" stroke-width="4" fill="none" opacity=".6"/>';
  return `<svg viewBox="0 0 200 180" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${esc(p ? p.title : '')}"><defs><linearGradient id="${g}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${h} 60% 62%)"/><stop offset="1" stop-color="hsl(${(h + 40) % 360} 55% 42%)"/></linearGradient></defs><rect width="200" height="180" fill="url(#${g})"/><ellipse cx="100" cy="152" rx="58" ry="8" fill="#000" opacity=".15"/>${shape}</svg>`;
}

/* ================= state ================= */
const DEFAULT_SETTINGS = { shop: 'VIORA', gname: '', gnum: '', gqr: '', ship: 60, freeMin: 0, faqs: [] };
const normP = p => ({ title: '', desc: '', cat: '', price: 0, orig: 0, stock: 0, sold: 0, variants: [], imgs: [], created: 0, ...p });
const S = { settings: { ...DEFAULT_SETTINGS }, products: [], posts: [], loaded: false, authReady: false, user: null, profile: null, isSeller: false, myOrders: [], nAll: [], nMine: [], chat: null, msgs: [], allOrders: [], chats: [], thread: [] };
const R = { mode: 'customer', page: 'home', arg: null, hist: [], q: '', cat: 'All', sort: 'new', otab: 0, stab: 0, sheet: null, co: null, form: null, sform: null, qty: 1, variant: null, sq: '', busy: false, up: 0, pending: null, authMode: 'in' };

const uid = () => S.user && S.user.uid;
const cart = () => (S.profile && Array.isArray(S.profile.cart)) ? S.profile.cart : [];
const prod = id => S.products.find(p => p.id === id);
const orderById = id => (R.mode === 'seller' ? S.allOrders : S.myOrders).find(o => o.id === id) || S.allOrders.find(o => o.id === id) || S.myOrders.find(o => o.id === id);
const initial = n => esc((String(n || '?').trim()[0] || '?').toUpperCase());
const pct = p => p.orig > p.price ? Math.round((1 - p.price / p.orig) * 100) : 0;
const myNotifs = () => [...S.nAll, ...S.nMine].sort((a, b) => b.t - a.t);
const seen = () => (S.profile && S.profile.notifSeen) || 0;
const unreadN = () => myNotifs().filter(n => n.t > seen()).length;
const unreadC = () => (S.chat && S.chat.unreadC) || 0;
const unreadS = () => S.chats.reduce((a, c) => a + (c.unreadS || 0), 0);
const cartCount = () => cart().reduce((a, c) => a + c.qty, 0);
const gcashOn = () => !!(S.settings.gqr || S.settings.gnum);

let tt; function toast(m) { const el = $('#toast'); el.textContent = m; el.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => el.classList.remove('on'), 2600); }
const fail = e => { console.error(e); toast(e && e.code === 'permission-denied' ? 'Not allowed — check your Firestore rules or sign in again' : (e && e.message) || 'Something went wrong'); };

/* ================= Cloudinary ================= */
async function shrink(file, max = 1280) {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return file;
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const k = Math.min(1, max / Math.max(img.width, img.height));
    if (k === 1 && file.size < 1.5e6) return file;
    const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return await new Promise(r => c.toBlob(b => r(b || file), 'image/jpeg', 0.85));
  } finally { URL.revokeObjectURL(url); }
}
async function upload(file, folder, keep = false) {
  if (!file.type.startsWith('image/')) throw new Error('Please choose an image file');
  const body = new FormData();
  body.append('file', keep ? file : await shrink(file));
  body.append('upload_preset', cloudinary.uploadPreset);
  body.append('folder', (cloudinary.folder || 'viora') + '/' + folder);
  const r = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudinary.cloudName)}/image/upload`, { method: 'POST', body });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.secure_url) throw new Error('Upload failed: ' + ((j.error && j.error.message) || r.status));
  return j.secure_url;
}

/* ================= live data ================= */
const L = { base: [], user: [], seller: [], page: null };
const offAll = a => { a.forEach(u => u()); a.length = 0; };
function pageOff() { if (L.page) { L.page(); L.page = null; } S.msgs = []; S.thread = []; }

L.base.push(onSnapshot(doc(db, 'settings', 'shop'), s => { S.settings = { ...DEFAULT_SETTINGS, ...(s.data() || {}) }; document.title = S.settings.shop + ' Shop'; refresh(); }, fail));
L.base.push(onSnapshot(collection(db, 'products'), q => { S.products = q.docs.map(d => ({ ...normP(d.data()), id: d.id })); S.loaded = true; refresh(); }, fail));
L.base.push(onSnapshot(query(collection(db, 'posts'), orderBy('t', 'desc'), limit(20)), q => { S.posts = q.docs.map(d => ({ ...d.data(), id: d.id })); refresh(); }, fail));

onAuthStateChanged(auth, async u => {
  offAll(L.user); offAll(L.seller); pageOff();
  Object.assign(S, { user: u, profile: null, isSeller: false, myOrders: [], nAll: [], nMine: [], chat: null, allOrders: [], chats: [] });
  if (u) {
    const ref = doc(db, 'users', u.uid);
    try {
      const snap = await getDoc(ref);
      if (!snap.exists()) await setDoc(ref, { name: u.displayName || '', email: u.email || '', phone: '', address: '', cart: [], notifSeen: 0, created: now() });
      S.isSeller = (await getDoc(doc(db, 'admins', u.uid))).exists();
    } catch (e) { fail(e); }
    L.user.push(onSnapshot(ref, s => { S.profile = { cart: [], notifSeen: 0, ...(s.data() || {}) }; if (R.pending) { const f = R.pending; R.pending = null; R.sheet = null; f(); } else refresh(); }, fail));
    L.user.push(onSnapshot(query(collection(db, 'orders'), where('uid', '==', u.uid)), q => { S.myOrders = q.docs.map(d => ({ ...d.data(), id: d.id })); refresh(); }, fail));
    L.user.push(onSnapshot(query(collection(db, 'notifs'), where('uid', '==', '*')), q => { S.nAll = q.docs.map(d => ({ ...d.data(), id: d.id })); refresh(); }, fail));
    L.user.push(onSnapshot(query(collection(db, 'notifs'), where('uid', '==', u.uid)), q => { S.nMine = q.docs.map(d => ({ ...d.data(), id: d.id })); refresh(); }, fail));
    L.user.push(onSnapshot(doc(db, 'chats', u.uid), s => { S.chat = s.exists() ? s.data() : null; refresh(); }, fail));
    if (S.isSeller) {
      L.seller.push(onSnapshot(query(collection(db, 'orders'), orderBy('created', 'desc'), limit(300)), q => { S.allOrders = q.docs.map(d => ({ ...d.data(), id: d.id })); refresh(); }, fail));
      L.seller.push(onSnapshot(query(collection(db, 'chats'), orderBy('lastAt', 'desc'), limit(100)), q => { S.chats = q.docs.map(d => ({ ...d.data(), id: d.id })); refresh(); }, fail));
    }
  } else if (R.mode === 'seller' || ['cart', 'checkout', 'order', 'chat'].includes(R.page)) { R.mode = 'customer'; R.page = 'home'; R.hist = []; }
  if (!S.isSeller && R.mode === 'seller') { R.mode = 'customer'; R.page = 'home'; }
  S.authReady = true;
  if (u && R.sheet && R.sheet.type === 'login') R.sheet = null;
  if (!u) R.pending = null;
  pageListen(); render();
});

function pageListen() {
  pageOff();
  if (R.page === 'chat' && S.user) {
    const id = S.user.uid;
    L.page = onSnapshot(query(collection(db, 'chats', id, 'messages'), orderBy('t', 'desc'), limit(200)), q => {
      S.msgs = q.docs.map(d => ({ ...d.data(), id: d.id })).reverse(); refreshMsgs();
      if (unreadC()) setDoc(doc(db, 'chats', id), { unreadC: 0 }, { merge: true }).catch(fail);
    }, fail);
  }
  if (R.page === 'sthread' && S.isSeller) {
    const id = R.arg;
    L.page = onSnapshot(query(collection(db, 'chats', id, 'messages'), orderBy('t', 'desc'), limit(200)), q => {
      S.thread = q.docs.map(d => ({ ...d.data(), id: d.id })).reverse(); refreshMsgs();
      const c = S.chats.find(c => c.id === id); if (c && c.unreadS) updateDoc(doc(db, 'chats', id), { unreadS: 0 }).catch(fail);
    }, fail);
  }
}

/* ================= navigation ================= */
const NONAV = ['cart', 'checkout', 'order', 'chat', 'pform', 'sthread', 'sorder', 'settings'];
const LIVE = new Set(['home', 'cart', 'orders', 'order', 'updates', 'dash', 'sprod', 'sorders', 'sorder', 'schats']);
const NEEDS_LOGIN = ['cart', 'checkout', 'order', 'chat', 'orders', 'updates'];
function needLogin(then) { if (S.user) return false; R.pending = then; R.authMode = 'in'; R.sheet = { type: 'login' }; renderSheet(); return true; }
function go(page, arg) {
  if (NEEDS_LOGIN.includes(page) && needLogin(() => go(page, arg))) return;
  if (page === 'settings') R.sform = null;
  R.hist.push([R.page, R.arg]); R.page = page; R.arg = arg ?? null; R.sheet = null; pageListen(); render(); window.scrollTo(0, 0);
}
function tab(page) { R.hist = []; R.page = page; R.arg = null; R.sheet = null; pageListen(); render(); window.scrollTo(0, 0); }
function back() { const h = R.hist.pop(); if (h) { R.page = h[0]; R.arg = h[1]; } else R.page = R.mode === 'seller' ? 'dash' : 'home'; R.sheet = null; pageListen(); render(); }

/* ================= header + nav ================= */
function top() {
  const s = S.settings;
  if (NONAV.includes(R.page)) {
    let title = { cart: 'My cart', checkout: 'Checkout', settings: 'Shop settings' }[R.page] || '';
    if (R.page === 'chat') title = esc(s.shop) + ' · Seller';
    if (R.page === 'sthread') title = esc(threadName(R.arg));
    if (R.page === 'pform') title = R.form && R.form.id ? 'Edit product' : 'Add product';
    if (R.page === 'sorder' || R.page === 'order') title = 'Order ' + esc(R.arg);
    return `<div class="sub"><div class="wrap"><button class="hb" data-act="back" aria-label="Back">${ic('back', 26)}</button><h1>${title}</h1>${R.page === 'cart' ? `<span class="muted sm">${cartCount()} item${cartCount() === 1 ? '' : 's'}</span>` : ''}</div></div>`;
  }
  if (R.mode === 'seller') return `<div class="hd"><div class="wrap"><div class="logo">${esc(s.shop)}<small>Seller Center</small></div><span class="sp"></span><button class="hb" data-act="go" data-p="settings" aria-label="Shop settings">${ic('gear')}</button><button class="pill-btn" data-act="toShop">View shop</button></div></div>`;
  const cc = cartCount(), uc = unreadC();
  const mid = R.page === 'home' ? `<label class="srch">${ic('search', 20)}<input id="q" type="search" placeholder="Search in ${esc(s.shop)}" value="${esc(R.q)}" autocomplete="off"></label>` : `<div class="logo" style="flex:1">${{ updates: 'Updates', orders: 'My orders', me: 'Me' }[R.page] || esc(s.shop)}</div>`;
  return `<div class="hd"><div class="wrap">${R.page === 'home' ? `<div class="logo">${esc(s.shop)}<small>Shop anything</small></div>` : ''}${mid}<button class="hb" data-act="go" data-p="cart" aria-label="Cart">${ic('cart', 26)}${cc ? `<span class="bd">${cc > 99 ? '99+' : cc}</span>` : ''}</button><button class="hb" data-act="go" data-p="chat" aria-label="Message seller">${ic('chat', 26)}${uc ? `<span class="bd">${uc}</span>` : ''}</button></div></div>`;
}
function nav() {
  if (NONAV.includes(R.page)) return '';
  const b = (p, i, l, n) => `<button class="${R.page === p ? 'on' : ''}" data-act="tab" data-p="${p}">${ic(i, 24)}${l}${n ? `<span class="bd">${n > 99 ? '99+' : n}</span>` : ''}</button>`;
  if (R.mode === 'seller') {
    const nw = S.allOrders.filter(o => o.status === 'Placed').length;
    return `<div class="in">${b('dash', 'chart', 'Dashboard')}${b('sprod', 'box', 'Products')}${b('sorders', 'receipt', 'Orders', nw)}${b('schats', 'chat', 'Chats', unreadS())}${b('posts', 'mega', 'Posts')}</div>`;
  }
  const act = S.myOrders.filter(o => !['Delivered', 'Cancelled'].includes(o.status)).length;
  return `<div class="in">${b('home', 'home', 'Home')}${b('updates', 'bell', 'Updates', S.user ? unreadN() : 0)}${b('orders', 'receipt', 'Orders', act)}${b('chat', 'chat', 'Chat', unreadC())}${b('me', 'user', 'Me')}</div>`;
}
const signInBox = msg => `<div class="wrap"><div class="box empty">${ic('user', 56)}<p>${msg}</p><button class="btn p" data-act="login">Sign in</button></div></div>`;

/* ================= customer pages ================= */
function card(p) {
  const o = pct(p);
  return `<button class="pc" data-act="open" data-id="${esc(p.id)}"><div class="art">${art(p, 0, 400)}${o ? `<span class="off">-${o}%</span>` : ''}${p.stock < 1 ? '<span class="so">Sold out</span>' : ''}</div><div class="bdy"><div class="t">${esc(p.title)}</div><div class="ft"><span class="pr">${peso(p.price)}</span><span>${p.sold >= 1000 ? (p.sold / 1000).toFixed(1) + 'k' : p.sold} sold</span></div></div></button>`;
}
function pHome() {
  if (!S.loaded) return '<div class="center"><span class="spin"></span>Loading shop…</div>';
  const cats = ['All', ...new Set(S.products.map(p => p.cat).filter(Boolean))];
  const q = R.q.trim().toLowerCase();
  const list = S.products.filter(p => (R.cat === 'All' || p.cat === R.cat) && (!q || (p.title + ' ' + p.desc + ' ' + p.cat).toLowerCase().includes(q)));
  const sorts = { new: (a, b) => b.created - a.created, top: (a, b) => b.sold - a.sold, lo: (a, b) => a.price - b.price, hi: (a, b) => b.price - a.price };
  list.sort(sorts[R.sort]);
  const a = S.posts[0];
  return `<div class="wrap">
 ${a && !q ? `<button class="ann" data-act="tab" data-p="updates">${ic('mega')}<span><b>${esc(a.title)}</b><span class="sm">${esc(a.body.length > 110 ? a.body.slice(0, 110) + '…' : a.body)}</span></span></button>` : ''}
 <div class="chips">${cats.map(c => `<button class="chip ${R.cat === c ? 'on' : ''}" data-act="cat" data-c="${esc(c)}">${esc(c)}</button>`).join('')}</div>
 <div class="row" style="margin-bottom:10px"><b>${q ? `Results for “${esc(R.q)}”` : 'Daily discover'}</b><span class="sp"></span><select class="in" id="sort" style="width:auto;min-height:38px;padding:6px 10px;font-size:14px" aria-label="Sort">${[['new', 'Latest'], ['top', 'Top sales'], ['lo', 'Price: low to high'], ['hi', 'Price: high to low']].map(([v, l]) => `<option value="${v}" ${R.sort === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
 ${list.length ? `<div class="grid">${list.map(card).join('')}</div>` : `<div class="empty">${ic('search', 48)}${S.products.length ? 'No items found.' : 'No products yet — check back soon!'}</div>`}</div>`;
}
function sheetProduct(p) {
  const imgs = p.imgs.length ? p.imgs.map((_, i) => `<div>${art(p, i, 900)}</div>`).join('') : `<div>${art(p)}</div>`;
  const o = pct(p);
  if (R.qty > Math.max(1, p.stock)) R.qty = Math.max(1, p.stock);
  return `<button class="shx" data-act="close" aria-label="Close">${ic('x')}</button>
 <div class="gal">${imgs}</div>
 <div class="row" style="align-items:baseline;flex-wrap:wrap;gap:8px"><span class="pr" style="font-size:24px">${peso(p.price)}</span>${p.orig > p.price ? `<span class="strike">${peso(p.orig)}</span><span class="st Placed">-${o}%</span>` : ''}</div>
 <h2 style="font-size:17px;margin:6px 0 4px;line-height:1.35">${esc(p.title)}</h2>
 <div class="muted sm" style="margin-bottom:12px">${p.sold} sold · ${p.stock > 0 ? p.stock + ' in stock' : 'Sold out'}${p.cat ? ' · ' + esc(p.cat) : ''}</div>
 ${p.variants.length ? `<div style="margin-bottom:12px"><div class="sm" style="font-weight:600;margin-bottom:6px">Variation</div><div class="vars">${p.variants.map(v => `<button class="chip ${R.variant === v ? 'on' : ''}" data-act="var" data-v="${esc(v)}">${esc(v)}</button>`).join('')}</div></div>` : ''}
 <div class="row" style="margin-bottom:14px"><span class="sm" style="font-weight:600">Quantity</span><span class="sp"></span><span class="step"><button data-act="qty" data-d="-1" aria-label="Less">−</button><span>${R.qty}</span><button data-act="qty" data-d="1" aria-label="More">+</button></span></div>
 <div class="box" style="background:var(--bg)"><div class="sm" style="font-weight:700;margin-bottom:4px">Description</div><div class="desc">${esc(p.desc || 'No description yet.')}</div></div>
 <div class="row" style="gap:8px"><button class="btn g" data-act="go" data-p="chat" aria-label="Chat seller" style="padding:0 12px">${ic('chat')}</button><button class="btn o" style="flex:1" data-act="add" ${p.stock < 1 ? 'disabled' : ''}>${ic('cart', 20)}Add to cart</button><button class="btn p" style="flex:1" data-act="buy" ${p.stock < 1 ? 'disabled' : ''}>Buy now</button></div>`;
}
function pCart() {
  if (!S.user) return signInBox('Sign in to see your cart.');
  const c = cart();
  if (!c.length) return `<div class="wrap"><div class="box empty">${ic('cart', 56)}<p>Your cart is empty.</p><button class="btn p" data-act="tab" data-p="home">Start shopping</button></div></div>`;
  const all = c.every(x => x.on);
  const sel = c.filter(x => x.on && prod(x.pid));
  const total = sel.reduce((a, x) => a + prod(x.pid).price * x.qty, 0);
  return `<div class="wrap"><div class="box"><h2><span class="row">${ic('store', 20)}${esc(S.settings.shop)}</span></h2>
 ${c.map(x => {
    const p = prod(x.pid);
    if (!p) return `<div class="line"><div class="info"><span class="muted">This item is no longer available.</span></div><button class="btn d sm" data-act="rm" data-k="${esc(x.k)}">Remove</button></div>`;
    return `<div class="line"><button class="ck-hit" data-act="tog" data-k="${esc(x.k)}" aria-label="Select item"><span class="ck ${x.on ? 'on' : ''}">${x.on ? ic('check', 16) : ''}</span></button>
  <div class="th">${art(p, 0, 200)}</div><div class="info"><div class="nm">${esc(p.title)}</div>${x.variant ? `<span class="vr">${esc(x.variant)}</span>` : ''}
  <div class="row" style="flex-wrap:wrap;gap:8px"><span class="pr" style="font-size:15px">${peso(p.price)}</span><span class="sp"></span><span class="step"><button data-act="cq" data-k="${esc(x.k)}" data-d="-1" aria-label="Less">−</button><span>${x.qty}</span><button data-act="cq" data-k="${esc(x.k)}" data-d="1" aria-label="More">+</button></span></div>
  ${x.qty > p.stock ? `<span class="sm" style="color:var(--bad)">${p.stock ? 'Only ' + p.stock + ' left in stock' : 'Sold out'}</span>` : ''}
  <button class="sm muted" style="align-self:flex-start;padding:4px 0" data-act="rm" data-k="${esc(x.k)}">Remove</button></div></div>`;
  }).join('')}
 </div></div>
 <div class="bar"><div class="wrap"><button class="row" data-act="togall" style="gap:8px"><span class="ck ${all ? 'on' : ''}">${all ? ic('check', 16) : ''}</span>All</button><div class="tot"><span class="sm">Total</span> <b>${peso(total)}</b></div><button class="btn p" data-act="checkout" ${sel.length ? '' : 'disabled'}>Check out (${sel.reduce((a, x) => a + x.qty, 0)})</button></div></div>`;
}
function coTotals() {
  const items = R.co.items.map(x => ({ ...x, p: prod(x.pid) })).filter(x => x.p);
  const sub = items.reduce((a, x) => a + x.p.price * x.qty, 0);
  const s = S.settings, ship = s.freeMin > 0 && sub >= s.freeMin ? 0 : Number(s.ship) || 0;
  return { items, sub, ship, total: sub + ship };
}
function pCheckout() {
  if (!R.co || !S.profile) return pCart();
  const { items, sub, ship, total } = coTotals(), m = S.profile, s = S.settings, gc = R.co.pay === 'GCash' && gcashOn();
  return `<form data-form="place" id="coform"><div class="wrap">
 <div class="box"><h2><span class="row">${ic('truck', 20)}Delivery details</span></h2>
  <div class="two"><label class="f"><span>Full name</span><input class="in" name="name" required value="${esc(R.co.name ?? m.name)}" autocomplete="name"></label><label class="f"><span>Mobile number</span><input class="in" name="phone" required inputmode="tel" value="${esc(R.co.phone ?? m.phone)}" autocomplete="tel"></label></div>
  <label class="f" style="margin:0"><span>Complete address</span><textarea class="in" name="address" required rows="2" style="min-height:64px">${esc(R.co.address ?? m.address)}</textarea></label></div>
 <div class="box"><h2><span class="row">${ic('store', 20)}${esc(s.shop)}</span></h2>
  ${items.map(x => `<div class="line"><div class="th">${art(x.p, 0, 200)}</div><div class="info"><div class="nm">${esc(x.p.title)}</div>${x.variant ? `<span class="vr">${esc(x.variant)}</span>` : ''}<div class="row"><span>${peso(x.p.price)}</span><span class="sp"></span><span class="muted">×${x.qty}</span></div></div></div>`).join('')}
  <label class="f" style="margin:10px 0 0"><span>Message for seller</span><input class="in" name="note" placeholder="Optional — landmark, delivery time, etc." value="${esc(R.co.note || '')}"></label>
  <div class="row sm" style="margin-top:10px"><span>Shipping fee</span><span class="sp"></span>${ship ? peso(ship) : `<b style="color:var(--ok)">Free</b>`}</div>
  ${ship && s.freeMin > 0 ? `<div class="sm muted">Add ${peso(s.freeMin - sub)} more for free shipping.</div>` : ''}</div>
 <div class="box"><h2>Payment method</h2>
  <label class="pay"><input type="radio" name="pay" value="COD" ${gc ? '' : 'checked'}><span class="lg" style="background:var(--brand)">COD</span><span><b>Cash on delivery</b><br><span class="sm muted">Pay the rider when your order arrives</span></span></label>
  ${gcashOn() ? `<label class="pay"><input type="radio" name="pay" value="GCash" ${gc ? 'checked' : ''}><span class="lg" style="background:#0A5BD9">G</span><span><b>GCash</b><br><span class="sm muted">Scan our QR, pay, then enter the reference no.</span></span></label>
  <div class="gcbox" id="gcbox" style="${gc ? '' : 'display:none'}">
   <div class="sm">Pay exactly <b>${peso(total)}</b></div>
   ${s.gqr ? `<div class="qr"><img src="${esc(cimg(s.gqr, 600))}" alt="GCash QR code of ${esc(s.gname || s.shop)}"><div class="sm"><b>How to pay</b><br>1. Open GCash → <b>Pay QR</b> and scan this code.<br>On the same phone? Save the image, then in GCash tap <b>Pay QR → Upload QR</b>.<br>2. Enter ${peso(total)} and pay.<br>3. Copy the reference number below.<br><a class="lnk" href="${esc(cdl(s.gqr))}" target="_blank" rel="noopener">Save QR image</a></div></div>` : ''}
   ${s.gnum ? `<div class="sm">${s.gqr ? 'Or send to' : 'Send to'} <b class="num" style="font-size:17px">${esc(s.gnum)}</b> ${s.gname ? '· ' + esc(s.gname) : ''}</div>` : ''}
   <label class="f" style="margin:10px 0 8px"><span>GCash reference number (13 digits)</span><input class="in" name="ref" inputmode="numeric" maxlength="20" placeholder="e.g. 1023 456 789012" value="${esc(R.co.ref || '')}"></label>
   <div class="row" style="flex-wrap:wrap"><label class="btn g sm upl">${R.up ? '<span class="spin"></span>Uploading…' : ic('image', 18) + (R.co.proof ? 'Change screenshot' : 'Attach payment screenshot (optional)')}<input type="file" id="proofimg" accept="image/*"></label></div>
   ${R.co.proof ? `<img class="proof" src="${esc(cimg(R.co.proof, 400))}" alt="Payment screenshot">` : ''}
  </div>` : ''}</div>
 <div class="box"><h2>Payment details</h2><dl class="kv" style="margin:0"><dt>Merchandise subtotal</dt><dd>${peso(sub)}</dd><dt>Shipping</dt><dd>${peso(ship)}</dd><dt><b>Total payment</b></dt><dd class="big">${peso(total)}</dd></dl></div>
 </div>
 <div class="bar"><div class="wrap"><div class="tot"><span class="sm">Total</span> <b>${peso(total)}</b></div><button class="btn p" type="submit" ${R.busy || R.up ? 'disabled' : ''}>${R.busy ? '<span class="spin"></span>' : ''}Place order</button></div></div></form>`;
}
function itemsLine(o) {
  const f = o.items[0];
  return `<div class="line" style="padding-top:6px"><div class="th">${art({ id: f.pid, title: f.title, img: f.img, cat: '' }, 0, 200)}</div><div class="info"><div class="nm">${esc(f.title)}</div>${f.variant ? `<span class="vr">${esc(f.variant)}</span>` : ''}<div class="row sm"><span>${peso(f.price)} ×${f.qty}</span><span class="sp"></span>${o.items.length > 1 ? `<span class="muted">+${o.items.length - 1} more item${o.items.length > 2 ? 's' : ''}</span>` : ''}</div></div></div>`;
}
const last = o => o.history[o.history.length - 1].t;
function pOrders() {
  if (!S.user) return signInBox('Sign in to see and track your orders.');
  const [, sts] = CTABS[R.otab];
  const list = S.myOrders.filter(o => !sts || sts.includes(o.status)).sort((a, b) => b.created - a.created);
  return `<div class="wrap"><div class="chips">${CTABS.map(([l, s], i) => { const n = s ? S.myOrders.filter(o => s.includes(o.status)).length : 0; return `<button class="chip ${R.otab === i ? 'on' : ''}" data-act="otab" data-i="${i}">${l}${n && i < 4 ? ` (${n})` : ''}</button>`; }).join('')}</div>
 ${list.length ? list.map(o => `<div class="oc"><div class="hdr"><b>${esc(o.id)}</b><span class="st ${stCls(o.status)}">${esc(o.status)}</span></div>
  <div class="sm muted">${esc(CUST_TEXT[o.status])} · ${when(last(o))}</div>${itemsLine(o)}
  <div class="sum"><span>${o.items.reduce((a, i) => a + i.qty, 0)} item(s) · <b>${peso(o.total)}</b> <span class="muted sm">${esc(o.pay)}</span></span><div class="btns">${o.status === 'Placed' ? `<button class="btn d sm" data-act="ccancel" data-id="${esc(o.id)}">Cancel</button>` : ''}${o.status === 'Out for delivery' ? `<button class="btn p sm" data-act="received" data-id="${esc(o.id)}">Order received</button>` : ''}<button class="btn o sm" data-act="go" data-p="order" data-a="${esc(o.id)}">Track</button></div></div></div>`).join('') : `<div class="box empty">${ic('receipt', 56)}<p>No orders here yet.</p></div>`}</div>`;
}
function timeline(o) {
  if (o.status === 'Cancelled') return `<ul class="tl">${o.history.map(h => `<li class="${h.s === 'Cancelled' ? 'cur' : 'done'}"><span class="dot">${h.s === 'Cancelled' ? ic('x', 13) : ic('check', 13)}</span><div><b>${esc(STEP_TEXT[h.s])}</b><span class="sm muted">${stamp(h.t)}${h.note ? ' · ' + esc(h.note) : ''}</span></div></li>`).join('')}</ul>`;
  const idx = FLOW.indexOf(o.status);
  return `<ul class="tl">${FLOW.map((s, i) => { const h = o.history.find(x => x.s === s); const cls = i < idx ? 'done' : i === idx ? (s === 'Delivered' ? 'done' : 'cur') : 'wait'; return `<li class="${cls}"><span class="dot">${i <= idx ? ic('check', 13) : ''}</span><div><b>${esc(STEP_TEXT[s])}</b><span class="sm muted">${h ? stamp(h.t) : 'Pending'}</span></div></li>`; }).join('')}</ul>`;
}
function orderBody(o) {
  return `<div class="box"><h2><span class="row">${ic('truck', 20)}Delivery</span></h2><div><b>${esc(o.name)}</b> · ${esc(o.phone)}</div><div class="sm muted">${esc(o.address)}</div>${o.note ? `<div class="sm" style="margin-top:6px"><b>Note:</b> ${esc(o.note)}</div>` : ''}</div>
 <div class="box"><h2>Items</h2>${o.items.map(it => `<div class="line"><div class="th">${art({ id: it.pid, title: it.title, img: it.img, cat: '' }, 0, 200)}</div><div class="info"><div class="nm">${esc(it.title)}</div>${it.variant ? `<span class="vr">${esc(it.variant)}</span>` : ''}<div class="row sm"><span>${peso(it.price)}</span><span class="sp"></span><span class="muted">×${it.qty}</span></div></div></div>`).join('')}</div>
 <div class="box"><h2>Payment</h2><dl class="kv" style="margin:0"><dt>Method</dt><dd>${o.pay === 'GCash' ? 'GCash' : 'Cash on delivery'}</dd>${o.pay === 'GCash' ? `<dt>Reference no.</dt><dd>${esc(o.ref)}</dd>` : ''}<dt>Status</dt><dd>${o.paid ? '<b style="color:var(--ok)">Paid</b>' : o.pay === 'GCash' ? 'Waiting for seller to verify' : 'Pay on delivery'}</dd><dt>Subtotal</dt><dd>${peso(o.sub)}</dd><dt>Shipping</dt><dd>${peso(o.ship)}</dd><dt><b>Total</b></dt><dd class="big">${peso(o.total)}</dd></dl>
 ${o.proof ? `<a href="${esc(o.proof)}" target="_blank" rel="noopener"><img class="proof" src="${esc(cimg(o.proof, 500))}" alt="Payment screenshot"></a>` : ''}<div class="sm muted" style="margin-top:8px">Ordered ${stamp(o.created)}</div></div>`;
}
function pOrder() {
  const o = orderById(R.arg); if (!o) return `<div class="wrap"><div class="box empty">Loading order…</div></div>`;
  const cls = o.status === 'Delivered' ? 'ok' : o.status === 'Cancelled' ? 'bad' : '';
  return `<div class="wrap"><div class="hero ${cls}"><b>${esc(CUST_TEXT[o.status])}</b><span class="sm">Last update ${stamp(last(o))}</span></div>
 <div class="box"><h2>Order status</h2>${timeline(o)}</div>${orderBody(o)}
 <div class="btns" style="margin-bottom:12px"><button class="btn g" data-act="go" data-p="chat">${ic('chat', 20)}Message seller</button>${o.status === 'Placed' ? `<button class="btn d" data-act="ccancel" data-id="${esc(o.id)}">Cancel order</button>` : ''}${o.status === 'Out for delivery' ? `<button class="btn p" data-act="received" data-id="${esc(o.id)}">Order received</button>` : ''}</div></div>`;
}
function msgList(ms, side) {
  if (!ms.length) return `<div class="empty">${ic('chat', 48)}${side === 'customer' ? 'Ask the seller anything about an item or your order.' : 'No messages yet.'}</div>`;
  return ms.map(m => { const mine = (side === 'customer' && m.from === 'customer') || (side === 'seller' && m.from !== 'customer'); return `<div class="msg ${mine ? 'me' : 'them'} ${m.from === 'auto' ? 'auto' : ''}">${esc(m.text)}<small>${m.from === 'auto' ? 'Auto-reply · ' : ''}${stamp(m.t)}</small></div>`; }).join('');
}
function pChat() {
  if (!S.user) return signInBox('Sign in to message the seller.');
  const faqs = S.settings.faqs.filter(f => f.q && f.a);
  return `<div class="wrap"><div class="msgs" id="msgs">${msgList(S.msgs, 'customer')}</div></div>
 <div class="cbar"><div class="wrap">${faqs.length ? `<div class="chips">${faqs.map((f, i) => `<button class="chip" data-act="faq" data-i="${i}">${esc(f.q)}</button>`).join('')}</div>` : ''}<form data-form="csend"><input class="in" id="cmsg" name="t" placeholder="Type a message" autocomplete="off" aria-label="Message" maxlength="1000"><button class="send" aria-label="Send">${ic('send')}</button></form></div></div>`;
}
function pUpdates() {
  if (!S.user) return signInBox('Sign in to get order updates.');
  const ns = myNotifs(), sn = seen();
  return `<div class="wrap"><div class="box"><h2><span class="row">${ic('mega', 20)}Announcements</span></h2>${S.posts.length ? S.posts.map(a => `<div class="ann" style="display:block"><b>${esc(a.title)}</b><div class="desc">${esc(a.body)}</div><div class="sm muted" style="margin-top:4px">${when(a.t)}</div></div>`).join('') : '<p class="muted">No announcements yet.</p>'}</div>
 <div class="box"><h2><span class="row">${ic('bell', 20)}Notifications</span></h2>${ns.length ? ns.slice(0, 60).map(n => `<button class="nt ${n.t > sn ? 'new' : ''}" ${n.oid ? `data-act="go" data-p="order" data-a="${esc(n.oid)}"` : ''}><span class="av" style="width:36px;height:36px">${ic(n.oid ? 'receipt' : 'mega', 18)}</span><span style="flex:1"><span>${esc(n.text)}</span><br><span class="sm muted">${when(n.t)}</span></span></button>`).join('') : '<p class="muted">Nothing yet.</p>'}</div></div>`;
}
let seenBusy = false;
function markSeen() {
  if (R.page !== 'updates' || !S.user || !S.profile || !unreadN() || seenBusy) return;
  seenBusy = true;
  const t = Math.max(now(), ...myNotifs().map(n => n.t || 0));
  updateDoc(doc(db, 'users', uid()), { notifSeen: t }).catch(fail).finally(() => { seenBusy = false; });
}
function pMe() {
  if (!S.authReady) return '<div class="center"><span class="spin"></span></div>';
  if (!S.user) return `<div class="wrap"><div class="box empty">${ic('user', 56)}<p>Sign in to shop, track orders and chat with ${esc(S.settings.shop)}.</p><button class="btn p" data-act="login">Sign in or create account</button></div></div>`;
  if (!S.profile) return '<div class="center"><span class="spin"></span></div>';
  const m = S.profile, my = S.myOrders;
  const cnt = st => my.filter(o => st.includes(o.status)).length;
  const it = (i, l, t, st) => { const n = cnt(st); return `<button data-act="otabgo" data-i="${t}">${ic(i, 26)}${l}${n ? `<span class="bd">${n}</span>` : ''}</button>`; };
  return `<div class="wrap">
 <div class="box row" style="gap:14px"><span class="av" style="width:56px;height:56px;font-size:22px">${initial(m.name || S.user.email)}</span><div style="flex:1"><b style="font-size:17px">${esc(m.name || 'New customer')}</b><div class="sm muted">${esc(S.user.email || m.phone || '')}</div></div><button class="btn g sm" data-act="logout">${ic('out', 18)}Sign out</button></div>
 <div class="box"><h2>My purchases <button class="sm muted" data-act="otabgo" data-i="0">View all ›</button></h2><div class="purch">${it('wallet', 'To confirm', 1, ['Placed'])}${it('pack', 'To ship', 2, ['Confirmed', 'Preparing'])}${it('truck', 'To receive', 3, ['Out for delivery'])}${it('star', 'Completed', 4, ['Delivered'])}</div></div>
 <form class="box" data-form="profile"><h2>Delivery details</h2><label class="f"><span>Full name</span><input class="in" name="name" required value="${esc(m.name)}"></label><label class="f"><span>Mobile number</span><input class="in" name="phone" inputmode="tel" value="${esc(m.phone)}"></label><label class="f"><span>Complete address</span><textarea class="in" name="address" rows="2" style="min-height:64px">${esc(m.address)}</textarea></label><div class="btns"><button class="btn p">Save</button></div></form>
 ${S.isSeller ? `<div class="box row"><span class="av">${ic('store', 20)}</span><div style="flex:1"><b>Seller Center</b><div class="sm muted">Manage products, orders, chats and posts</div></div><button class="btn p sm" data-act="sellerin">Open</button></div>` : ''}</div>`;
}

/* ================= seller pages ================= */
function threadName(id) { const c = S.chats.find(c => c.id === id); if (c && c.name) return c.name; const o = S.allOrders.find(o => o.uid === id); return o ? o.name : 'Customer'; }
function oCard(o) {
  return `<div class="oc"><div class="hdr"><b>${esc(o.id)}</b><span class="st ${stCls(o.status)}">${esc(o.status)}</span></div>
 <div class="sm"><b>${esc(o.name)}</b> · ${esc(o.phone)} <span class="muted">· ${when(o.created)}</span></div>
 ${o.items.map(i => `<div class="row sm" style="margin-top:4px"><span style="flex:1">${esc(i.title)}${i.variant ? ` <span class="vr">${esc(i.variant)}</span>` : ''}</span><span class="muted" style="white-space:nowrap">×${i.qty}</span></div>`).join('')}
 <div class="sm" style="margin-top:6px">${o.pay === 'GCash' ? `<span class="st Confirmed">GCash</span> Ref <b>${esc(o.ref)}</b> ${o.proof ? '· screenshot attached ' : ''}${o.paid ? '<span style="color:var(--ok)">· verified</span>' : '<span style="color:var(--warn)">· check your GCash history</span>'}` : '<span class="st Placed">COD</span> Collect on delivery'}</div>
 <div class="sum"><b>${peso(o.total)}</b><div class="btns">${NEXT[o.status] ? `<button class="btn d sm" data-act="scancel" data-id="${esc(o.id)}">Cancel</button><button class="btn p sm" data-act="next" data-id="${esc(o.id)}">${o.status === 'Placed' && o.pay === 'GCash' ? 'Verify payment & confirm' : NEXT_LABEL[o.status]}</button>` : ''}<button class="btn g sm" data-act="go" data-p="sorder" data-a="${esc(o.id)}">Details</button></div></div></div>`;
}
function pDash() {
  const by = st => S.allOrders.filter(o => st.includes(o.status));
  const sales = by(['Delivered']).reduce((a, o) => a + o.total, 0);
  const low = S.products.filter(p => p.stock <= 5).sort((a, b) => a.stock - b.stock);
  const recent = S.allOrders.filter(o => !['Cancelled', 'Delivered'].includes(o.status)).slice(0, 4);
  const setup = !S.settings.gqr && !S.settings.gnum;
  return `<div class="wrap">${setup ? `<button class="ann" data-act="go" data-p="settings">${ic('gear')}<span><b>Finish your shop setup</b><span class="sm">Add your GCash QR code so customers can pay with GCash.</span></span></button>` : ''}<div class="stats">
 <button class="stat hot" data-act="stabgo" data-i="0"><span class="muted sm">New orders</span><b>${by(['Placed']).length}</b></button>
 <button class="stat" data-act="stabgo" data-i="1"><span class="muted sm">To prepare</span><b>${by(['Confirmed', 'Preparing']).length}</b></button>
 <button class="stat" data-act="stabgo" data-i="2"><span class="muted sm">Out for delivery</span><b>${by(['Out for delivery']).length}</b></button>
 <div class="stat"><span class="muted sm">Delivered sales</span><b style="white-space:nowrap">${peso(sales)}</b></div></div>
 <div class="box"><h2>Orders to handle <button class="sm muted" data-act="tab" data-p="sorders">All orders ›</button></h2>${recent.length ? '' : '<p class="muted">All caught up.</p>'}</div>${recent.map(oCard).join('')}
 <div class="box"><h2>Low stock <button class="sm muted" data-act="tab" data-p="sprod">Products ›</button></h2>${low.length ? low.map(p => `<button class="li" data-act="edit" data-id="${esc(p.id)}"><span class="th" style="width:44px;height:44px">${art(p, 0, 120)}</span><span style="flex:1" class="sm">${esc(p.title)}</span><b style="color:${p.stock < 1 ? 'var(--bad)' : 'var(--warn)'};white-space:nowrap">${p.stock < 1 ? 'Sold out' : p.stock + ' left'}</b></button>`).join('') : '<p class="muted">Stock looks fine.</p>'}</div></div>`;
}
function pSProd() {
  const q = R.sq.trim().toLowerCase();
  const list = S.products.filter(p => !q || p.title.toLowerCase().includes(q)).sort((a, b) => b.created - a.created);
  return `<div class="wrap"><div class="row" style="margin-bottom:10px"><input class="in" id="sq" type="search" placeholder="Search your products" value="${esc(R.sq)}" style="flex:1"><button class="btn p" data-act="edit" data-id="">${ic('plus', 20)}Add</button></div>
 <div class="box">${list.length ? list.map(p => `<div class="line"><div class="th">${art(p, 0, 200)}</div><div class="info"><div class="nm">${esc(p.title)}</div><div class="sm"><b>${peso(p.price)}</b>${p.orig > p.price ? ` <span class="strike">${peso(p.orig)}</span>` : ''}</div><div class="sm muted">Stock <b style="color:${p.stock <= 5 ? 'var(--bad)' : 'inherit'}">${p.stock}</b> · ${p.sold} sold${p.variants.length ? ' · ' + p.variants.length + ' variations' : ''}</div></div><div style="display:flex;flex-direction:column;gap:6px"><button class="btn g sm" data-act="edit" data-id="${esc(p.id)}" aria-label="Edit">${ic('edit', 18)}</button><button class="btn d sm" data-act="ask" data-what="delp" data-id="${esc(p.id)}" aria-label="Delete">${ic('trash', 18)}</button></div></div>`).join('') : `<div class="empty">${ic('box', 48)}No products${q ? ' match' : ' yet — tap Add'}.</div>`}</div></div>`;
}
function pForm() {
  const f = R.form, cats = [...new Set(S.products.map(p => p.cat).filter(Boolean))];
  return `<form data-form="saveprod"><div class="wrap">
 <div class="box"><h2>Photos <span class="sm muted" style="font-weight:400">up to 5 · first one is the cover</span></h2><div class="imgs">${f.imgs.map((src, i) => `<div class="th"><img src="${esc(cimg(src, 200))}" alt=""><button type="button" class="x" data-act="rmimg" data-i="${i}" aria-label="Remove photo">${ic('x', 14)}</button></div>`).join('')}${f.imgs.length < 5 ? `<label class="addimg">${R.up ? '<span class="spin"></span>' : ic('plus', 22) + 'Add photo'}<input type="file" id="pimg" accept="image/*" multiple ${R.up ? 'disabled' : ''}></label>` : ''}</div>${f.imgs.length ? '' : '<p class="sm muted" style="margin:8px 0 0">No photo yet — a placeholder picture will be shown.</p>'}</div>
 <div class="box"><label class="f"><span>Product name</span><input class="in" name="title" required maxlength="120" value="${esc(f.title)}"></label>
 <label class="f"><span>Description</span><textarea class="in" name="desc" rows="5" maxlength="3000">${esc(f.desc)}</textarea></label>
 <label class="f"><span>Category</span><input class="in" name="cat" list="cats" value="${esc(f.cat)}" placeholder="e.g. Phone parts"><datalist id="cats">${cats.map(c => `<option value="${esc(c)}">`).join('')}</datalist></label>
 <div class="two"><label class="f"><span>Price (₱)</span><input class="in" name="price" type="number" min="0" step="0.01" required value="${esc(f.price)}"></label><label class="f"><span>Original price (₱, optional)</span><input class="in" name="orig" type="number" min="0" step="0.01" value="${esc(f.orig || '')}"></label></div>
 <div class="two"><label class="f"><span>Stock</span><input class="in" name="stock" type="number" min="0" step="1" required value="${esc(f.stock)}"></label><label class="f"><span>Variations (comma-separated)</span><input class="in" name="variants" value="${esc(f.variants.join(', '))}" placeholder="Black, White"></label></div></div>
 </div><div class="bar"><div class="wrap"><button type="button" class="btn g" data-act="back">Cancel</button><span class="sp"></span><button class="btn p" ${R.up || R.busy ? 'disabled' : ''}>Save product</button></div></div></form>`;
}
function pSOrders() {
  const [, sts] = STABS[R.stab];
  const list = S.allOrders.filter(o => !sts || sts.includes(o.status));
  return `<div class="wrap"><div class="chips">${STABS.map(([l, s], i) => { const n = s ? S.allOrders.filter(o => s.includes(o.status)).length : 0; return `<button class="chip ${R.stab === i ? 'on' : ''}" data-act="stab" data-i="${i}">${l}${n && i < 3 ? ` (${n})` : ''}</button>`; }).join('')}</div>
 ${list.length ? list.map(oCard).join('') : `<div class="box empty">${ic('receipt', 56)}<p>No orders here.</p></div>`}</div>`;
}
function pSOrder() {
  const o = orderById(R.arg); if (!o) return `<div class="wrap"><div class="box empty">Loading order…</div></div>`;
  return `<div class="wrap"><div class="box"><h2>Status <span class="st ${stCls(o.status)}">${esc(o.status)}</span></h2>${timeline(o)}
 <div class="btns" style="margin-top:12px">${NEXT[o.status] ? `<button class="btn d sm" data-act="scancel" data-id="${esc(o.id)}">Cancel order</button><button class="btn p sm" data-act="next" data-id="${esc(o.id)}">${o.status === 'Placed' && o.pay === 'GCash' ? 'Verify payment & confirm' : NEXT_LABEL[o.status]}</button>` : ''}<button class="btn g sm" data-act="go" data-p="sthread" data-a="${esc(o.uid)}">${ic('chat', 18)}Message buyer</button></div></div>${orderBody(o)}</div>`;
}
function pSChats() {
  return `<div class="wrap"><div class="box">${S.chats.length ? S.chats.map(r => `<button class="li" data-act="go" data-p="sthread" data-a="${esc(r.id)}"><span class="av">${initial(r.name)}</span><span style="flex:1"><b>${esc(r.name || 'Customer')}</b><br><span class="sm muted">${r.lastFrom === 'seller' ? 'You: ' : ''}${esc((r.lastText || '').length > 60 ? r.lastText.slice(0, 60) + '…' : r.lastText || '')}</span></span><span style="text-align:right"><span class="sm muted">${r.lastAt ? when(r.lastAt) : ''}</span><br>${r.unreadS ? `<span class="ub">${r.unreadS}</span>` : ''}</span></button>`).join('') : `<div class="empty">${ic('chat', 48)}No conversations yet.</div>`}</div></div>`;
}
function pSThread() {
  const open = S.allOrders.filter(o => o.uid === R.arg && !['Delivered', 'Cancelled'].includes(o.status));
  return `<div class="wrap">${open.length ? `<div class="box sm">Open orders: ${open.map(o => `<button class="chip" data-act="go" data-p="sorder" data-a="${esc(o.id)}">${esc(o.id)} · ${esc(o.status)}</button>`).join(' ')}</div>` : ''}<div class="msgs" id="msgs">${msgList(S.thread, 'seller')}</div></div>
 <div class="cbar"><div class="wrap"><form data-form="ssend"><input class="in" id="smsg" name="t" placeholder="Reply to ${esc(threadName(R.arg))}" autocomplete="off" aria-label="Message" maxlength="1000"><button class="send" aria-label="Send">${ic('send')}</button></form></div></div>`;
}
const postList = () => S.posts.length ? S.posts.map(a => `<div class="line"><div class="info"><b>${esc(a.title)}</b><div class="desc">${esc(a.body)}</div><span class="sm muted">${stamp(a.t)}</span></div><button class="btn d sm" data-act="ask" data-what="delpost" data-id="${esc(a.id)}" aria-label="Delete">${ic('trash', 18)}</button></div>`).join('') : '<p class="muted">Nothing posted yet.</p>';
function pPosts() {
  return `<div class="wrap"><form class="box" data-form="post"><h2>New announcement</h2><label class="f"><span>Title</span><input class="in" id="ptitle" name="title" required maxlength="80" placeholder="e.g. Store closed on Sunday"></label><label class="f"><span>Message</span><textarea class="in" id="pbody" name="body" required rows="3" maxlength="1500"></textarea></label><div class="btns"><span class="sm muted" style="flex:1;align-self:center">Every signed-in customer gets a notification.</span><button class="btn p">${ic('mega', 20)}Post</button></div></form>
 <div class="box"><h2>Posted</h2><div id="plist">${postList()}</div></div></div>`;
}
function pSettings() {
  const s = R.sform || (R.sform = { ...S.settings, faqs: [...S.settings.faqs] });
  return `<form data-form="settings"><div class="wrap"><div class="box"><h2>Shop</h2><label class="f"><span>Shop name</span><input class="in" name="shop" required value="${esc(s.shop)}"></label><div class="two"><label class="f"><span>Shipping fee (₱)</span><input class="in" type="number" min="0" name="ship" value="${esc(s.ship)}"></label><label class="f" style="margin:0"><span>Free shipping from (₱, 0 = never)</span><input class="in" type="number" min="0" name="freeMin" value="${esc(s.freeMin)}"></label></div></div>
 <div class="box"><h2>GCash</h2><p class="sm muted" style="margin:0 0 10px">In GCash, tap <b>QR → Receive money</b> (or <b>Generate QR</b>), save the image, then upload it here. Customers scan it at checkout.</p>
  <div class="qr">${s.gqr ? `<img src="${esc(cimg(s.gqr, 400))}" alt="Your GCash QR code">` : ''}<div class="btns" style="justify-content:flex-start"><label class="btn g upl">${R.up ? '<span class="spin"></span>Uploading…' : ic('image', 18) + (s.gqr ? 'Replace QR' : 'Upload GCash QR')}<input type="file" id="qrimg" accept="image/*" ${R.up ? 'disabled' : ''}></label>${s.gqr ? `<button type="button" class="btn d" data-act="rmqr">Remove</button>` : ''}</div></div>
  <div class="two"><label class="f"><span>Account name (optional)</span><input class="in" name="gname" value="${esc(s.gname)}" placeholder="e.g. J*** D."></label><label class="f"><span>GCash number (optional)</span><input class="in" name="gnum" inputmode="tel" value="${esc(s.gnum)}"></label></div></div>
 <div class="box"><h2>Chat quick replies <span class="sm muted" style="font-weight:400">answered automatically</span></h2>${[0, 1, 2, 3].map(i => { const f = s.faqs[i] || { q: '', a: '' }; return `<div class="two" style="margin-bottom:4px"><label class="f"><span>Question ${i + 1}</span><input class="in" name="q${i}" value="${esc(f.q)}"></label><label class="f"><span>Auto-reply</span><input class="in" name="a${i}" value="${esc(f.a)}"></label></div>`; }).join('')}</div></div>
 <div class="bar"><div class="wrap"><span class="sp"></span><button class="btn p" ${R.up || R.busy ? 'disabled' : ''}>Save settings</button></div></div></form>`;
}

/* ================= sheets ================= */
function sheet() {
  const s = R.sheet; if (!s) return '';
  let body = '';
  if (s.type === 'product') { const p = prod(s.id); if (!p) { R.sheet = null; return ''; } body = sheetProduct(p); }
  if (s.type === 'login') {
    const up = R.authMode === 'up';
    body = `<button class="shx" data-act="close" aria-label="Close">${ic('x')}</button><h2 style="margin:0 0 4px">${up ? 'Create your account' : 'Sign in'}</h2><p class="muted sm" style="margin:0 0 14px">to shop at ${esc(S.settings.shop)}</p>
   <button class="gbtn" data-act="google">${GOOGLE}Continue with Google</button><div class="or">or with email</div>
   <form data-form="emailauth">${up ? '<label class="f"><span>Full name</span><input class="in" name="name" required autocomplete="name"></label>' : ''}<label class="f"><span>Email</span><input class="in" name="email" type="email" required autocomplete="email"></label><label class="f"><span>Password</span><input class="in" name="pw" type="password" required minlength="6" autocomplete="${up ? 'new-password' : 'current-password'}"></label>
   <button class="btn p" style="width:100%" ${R.busy ? 'disabled' : ''}>${up ? 'Create account' : 'Sign in'}</button></form>
   <div class="row" style="justify-content:space-between;margin-top:8px"><button class="lnk" data-act="authmode">${up ? 'I already have an account' : 'Create an account'}</button>${up ? '' : '<button class="lnk" data-act="forgot">Forgot password?</button>'}</div>`;
  }
  if (s.type === 'cancel') body = `<form data-form="cancel"><h2 style="margin:0 0 10px">Cancel order ${esc(s.id)}?</h2><label class="f"><span>Reason</span><select class="in" name="reason">${(s.by === 'seller' ? ['Out of stock', 'Payment not received', 'Buyer requested', 'Cannot deliver to address'] : ['Changed my mind', 'Wrong item or variation', 'Found a better price', 'Need to change address']).map(r => `<option>${r}</option>`).join('')}</select></label><div class="btns"><button type="button" class="btn g" data-act="close">Keep order</button><button class="btn d">Cancel order</button></div></form>`;
  if (s.type === 'ask') { const t = { delp: 'Delete this product? Existing orders keep their copy.', delpost: 'Delete this announcement?' }[s.what]; body = `<h2 style="margin:0 0 14px;font-size:17px">${t}</h2><div class="btns"><button class="btn g" data-act="close">No</button><button class="btn d" data-act="yes">Yes, delete</button></div>`; }
  return `<div class="ov" data-act="close"></div><div class="sh" role="dialog" aria-modal="true">${body}</div>`;
}

/* ================= render ================= */
const PAGES = { home: pHome, cart: pCart, checkout: pCheckout, orders: pOrders, order: pOrder, chat: pChat, updates: pUpdates, me: pMe, dash: pDash, sprod: pSProd, pform: pForm, sorders: pSOrders, sorder: pSOrder, schats: pSChats, sthread: pSThread, posts: pPosts, settings: pSettings };
function keepFocus(fn) {
  const a = document.activeElement, id = a && a.id, v = a && 'value' in a ? a.value : null; let ss = null; try { ss = a.selectionStart; } catch (_) { }
  fn();
  if (id) { const b = document.getElementById(id); if (b && b !== a) { if (v != null && b.type !== 'file') b.value = v; b.focus(); try { b.setSelectionRange(ss, ss); } catch (_) { } } }
}
function render() {
  document.body.dataset.mode = R.mode;
  document.body.classList.toggle('nonav', NONAV.includes(R.page));
  keepFocus(() => { $('#main').innerHTML = (PAGES[R.page] || pHome)(); $('#top').innerHTML = top(); $('#nav').innerHTML = nav(); renderSheet(); });
  scrollMsgs(); markSeen();
}
function renderSheet() { $('#sheet').innerHTML = sheet(); document.body.style.overflow = R.sheet ? 'hidden' : ''; }
function renderMain() { keepFocus(() => { $('#main').innerHTML = (PAGES[R.page] || pHome)(); }); }
function scrollMsgs() { const m = $('#msgs'); if (m && m.lastElementChild) m.lastElementChild.scrollIntoView({ block: 'end' }); }
function refreshMsgs() { const m = $('#msgs'); if (!m) return; m.innerHTML = R.page === 'chat' ? msgList(S.msgs, 'customer') : msgList(S.thread, 'seller'); scrollMsgs(); }
let rq = false;
function refresh() {
  if (rq) return; rq = true;
  setTimeout(() => {
    rq = false;
    keepFocus(() => {
      $('#top').innerHTML = top(); $('#nav').innerHTML = nav();
      if (LIVE.has(R.page) || (R.page === 'me' && !document.querySelector('form[data-form=profile]'))) $('#main').innerHTML = (PAGES[R.page] || pHome)();
      if (R.page === 'posts' && $('#plist')) $('#plist').innerHTML = postList();
      if (R.sheet && R.sheet.type === 'product') renderSheet();
    });
    if (R.page === 'checkout' && R.co && !document.getElementById('coform')) renderMain();
    if (R.page === 'checkout' && document.getElementById('coform') && !R.busy && !R.up) { syncCo(); renderMain(); }
    markSeen();
  }, 0);
}

/* ================= writes ================= */
function saveCart(next) { S.profile.cart = next; refresh(); return updateDoc(doc(db, 'users', uid()), { cart: next }).catch(fail); }
function addToCart(p) {
  if (p.variants.length && !R.variant) { toast('Pick a variation first'); return false; }
  const k = p.id + '|' + (R.variant || ''), c = cart().map(x => ({ ...x })), ex = c.find(x => x.k === k);
  if ((ex ? ex.qty : 0) + R.qty > p.stock) { toast(`Only ${p.stock} in stock`); return false; }
  if (ex) { ex.qty += R.qty; ex.on = true; } else c.push({ k, pid: p.id, variant: R.variant || '', qty: R.qty, on: true });
  saveCart(c); return true;
}
async function setStatus(o, st, note) {
  const b = writeBatch(db), h = { s: st, t: now(), note: note || '' };
  const upd = { status: st, history: arrayUnion(h) };
  if ((st === 'Confirmed' && o.pay === 'GCash') || st === 'Delivered') upd.paid = true;
  b.update(doc(db, 'orders', o.id), upd);
  if (st === 'Cancelled') o.items.forEach(i => { if (prod(i.pid)) b.update(doc(db, 'products', i.pid), { stock: increment(i.qty), sold: increment(-i.qty) }); });
  if (S.isSeller) b.set(doc(collection(db, 'notifs')), { uid: o.uid, text: `Order ${o.id}: ${CUST_TEXT[st]}${note ? ' (' + note + ')' : ''}`, t: now(), oid: o.id });
  await b.commit();
}
async function sendMsg(chatId, from, texts, meta) {
  const b = writeBatch(db); let t = now();
  texts.forEach(([who, text]) => b.set(doc(collection(db, 'chats', chatId, 'messages')), { from: who, text, t: t++ }));
  const lastText = texts[texts.length - 1][1];
  b.set(doc(db, 'chats', chatId), { uid: chatId, lastText, lastAt: t, lastFrom: from, ...meta }, { merge: true });
  await b.commit();
}
function syncForm() { const f = document.querySelector('form[data-form=saveprod]'); if (!f || !R.form) return; const d = new FormData(f); ['title', 'desc', 'cat', 'price', 'orig', 'stock'].forEach(k => R.form[k] = d.get(k)); R.form.variants = String(d.get('variants') || '').split(',').map(s => s.trim()).filter(Boolean); }
function syncSettings() { const f = document.querySelector('form[data-form=settings]'); if (!f || !R.sform) return; const d = new FormData(f); ['shop', 'gname', 'gnum', 'ship', 'freeMin'].forEach(k => R.sform[k] = d.get(k)); R.sform.faqs = [0, 1, 2, 3].map(i => ({ q: String(d.get('q' + i) || '').trim(), a: String(d.get('a' + i) || '').trim() })); }
function syncCo() { const f = $('#coform'); if (!f || !R.co) return; const d = new FormData(f); ['name', 'phone', 'address', 'note', 'ref'].forEach(k => { if (d.has(k)) R.co[k] = d.get(k); }); if (d.get('pay')) R.co.pay = d.get('pay'); }

const A = {
  back,
  go: el => go(el.dataset.p, el.dataset.a),
  tab: el => { if (NEEDS_LOGIN.includes(el.dataset.p) && !S.user) { R.hist = []; R.page = el.dataset.p; pageListen(); render(); return; } tab(el.dataset.p); },
  close: () => { R.sheet = null; R.pending = null; renderSheet(); },
  login: () => { R.authMode = 'in'; R.sheet = { type: 'login' }; renderSheet(); },
  authmode: () => { R.authMode = R.authMode === 'up' ? 'in' : 'up'; renderSheet(); },
  google: async () => { try { await signInWithPopup(auth, new GoogleAuthProvider()); } catch (e) { if (e.code !== 'auth/popup-closed-by-user') fail(e); } },
  forgot: async () => { const em = document.querySelector('.sh input[name=email]'); const v = em && em.value.trim(); if (!v) { toast('Type your email first'); return; } try { await sendPasswordResetEmail(auth, v); toast('Password reset email sent'); } catch (e) { fail(e); } },
  logout: async () => { await signOut(auth); R.mode = 'customer'; tab('home'); toast('Signed out'); },
  cat: el => { R.cat = el.dataset.c; renderMain(); },
  open: el => { R.sheet = { type: 'product', id: el.dataset.id }; R.qty = 1; R.variant = null; renderSheet(); },
  var: el => { R.variant = el.dataset.v; renderSheet(); },
  qty: el => { const p = prod(R.sheet.id); R.qty = Math.min(Math.max(1, p.stock), Math.max(1, R.qty + Number(el.dataset.d))); renderSheet(); },
  add: () => { const id = R.sheet.id, v = R.variant, q = R.qty; if (needLogin(() => { R.sheet = { type: 'product', id }; R.variant = v; R.qty = q; render(); toast('Signed in — tap Add to cart again'); })) return; if (addToCart(prod(id))) { R.sheet = null; renderSheet(); toast('Added to cart'); } },
  buy: () => {
    const p = prod(R.sheet.id); if (p.variants.length && !R.variant) { toast('Pick a variation first'); return; } if (R.qty > p.stock) { toast(`Only ${p.stock} in stock`); return; }
    const co = { items: [{ pid: p.id, variant: R.variant || '', qty: R.qty }], fromCart: false, pay: 'COD' };
    const start = () => { R.co = co; go('checkout'); };
    if (needLogin(start)) return; start();
  },
  tog: el => saveCart(cart().map(x => x.k === el.dataset.k ? { ...x, on: !x.on } : x)),
  togall: () => { const v = !cart().every(x => x.on); saveCart(cart().map(x => ({ ...x, on: v }))); },
  cq: el => { const c = cart().map(x => ({ ...x })), x = c.find(c => c.k === el.dataset.k), p = prod(x.pid); const n = x.qty + Number(el.dataset.d); if (n < 1) return; if (p && n > p.stock) { toast(`Only ${p.stock} in stock`); return; } x.qty = n; saveCart(c); },
  rm: el => saveCart(cart().filter(c => c.k !== el.dataset.k)),
  checkout: () => { const sel = cart().filter(x => x.on && prod(x.pid)); if (sel.find(x => x.qty > prod(x.pid).stock)) { toast('Some items are over the available stock'); return; } R.co = { items: sel.map(x => ({ pid: x.pid, variant: x.variant, qty: x.qty })), fromCart: true, pay: 'COD' }; go('checkout'); },
  otab: el => { R.otab = Number(el.dataset.i); renderMain(); },
  otabgo: el => { R.otab = Number(el.dataset.i); tab('orders'); },
  stab: el => { R.stab = Number(el.dataset.i); renderMain(); },
  stabgo: el => { R.stab = Number(el.dataset.i); tab('sorders'); },
  ccancel: el => { R.sheet = { type: 'cancel', id: el.dataset.id, by: 'customer' }; renderSheet(); },
  scancel: el => { R.sheet = { type: 'cancel', id: el.dataset.id, by: 'seller' }; renderSheet(); },
  received: async el => { const o = orderById(el.dataset.id); if (o && o.status === 'Out for delivery') { try { await setStatus(o, 'Delivered', 'Confirmed by buyer'); toast('Thanks! Order completed'); } catch (e) { fail(e); } } },
  next: async el => { const o = orderById(el.dataset.id); if (o && NEXT[o.status]) { el.disabled = true; try { await setStatus(o, NEXT[o.status]); toast(`${o.id} → ${NEXT[o.status]}`); } catch (e) { fail(e); el.disabled = false; } } },
  faq: async el => { const f = S.settings.faqs.filter(f => f.q && f.a)[Number(el.dataset.i)]; if (!f) return; try { await sendMsg(uid(), 'auto', [['customer', f.q], ['auto', f.a]], { name: S.profile.name || S.user.email || 'Customer' }); } catch (e) { fail(e); } },
  sellerin: () => { if (S.isSeller) { R.mode = 'seller'; tab('dash'); } },
  toShop: () => { R.mode = 'customer'; tab('home'); },
  edit: el => { const p = prod(el.dataset.id); R.form = p ? { ...p, imgs: [...p.imgs], variants: [...p.variants] } : { id: '', title: '', desc: '', cat: '', price: '', orig: '', stock: 1, variants: [], imgs: [] }; go('pform'); },
  rmimg: el => { syncForm(); R.form.imgs.splice(Number(el.dataset.i), 1); renderMain(); },
  rmqr: () => { syncSettings(); R.sform.gqr = ''; renderMain(); },
  ask: el => { R.sheet = { type: 'ask', what: el.dataset.what, id: el.dataset.id }; renderSheet(); },
  yes: async () => { const s = R.sheet; R.sheet = null; renderSheet(); try { await deleteDoc(doc(db, s.what === 'delp' ? 'products' : 'posts', s.id)); toast('Deleted'); } catch (e) { fail(e); } }
};

const F = {
  async emailauth(d) {
    const email = String(d.get('email')).trim(), pw = String(d.get('pw'));
    R.busy = true; renderSheet();
    try {
      if (R.authMode === 'up') { const c = await createUserWithEmailAndPassword(auth, email, pw); const name = String(d.get('name') || '').trim(); if (name) { await updateProfile(c.user, { displayName: name }); await setDoc(doc(db, 'users', c.user.uid), { name }, { merge: true }); } }
      else await signInWithEmailAndPassword(auth, email, pw);
    } catch (e) {
      const m = { 'auth/invalid-credential': 'Wrong email or password', 'auth/email-already-in-use': 'That email already has an account — sign in instead', 'auth/weak-password': 'Use at least 6 characters', 'auth/invalid-email': 'That email looks wrong' }[e.code];
      m ? toast(m) : fail(e);
    } finally { R.busy = false; if (R.sheet && R.sheet.type === 'login') renderSheet(); }
  },
  async place(d) {
    if (R.busy || R.up) return;
    syncCo();
    const name = String(d.get('name')).trim(), phone = String(d.get('phone')).trim(), address = String(d.get('address')).trim(), pay = d.get('pay') || 'COD', note = String(d.get('note') || '').trim();
    const ref = String(d.get('ref') || '').replace(/\s+/g, '');
    if (!name || !phone || !address) { toast('Complete your delivery details'); return; }
    if (pay === 'GCash' && !/^\d{13}$/.test(ref)) { toast('Enter the 13-digit GCash reference number'); return; }
    if (!coTotals().items.length) { toast('No items to check out'); return; }
    R.busy = true; renderMain();
    const co = R.co, me = uid();
    try {
      const oid = await runTransaction(db, async tx => {
        const need = {}; co.items.forEach(x => need[x.pid] = (need[x.pid] || 0) + x.qty);
        const fresh = {};
        for (const pid of Object.keys(need)) {
          const s = await tx.get(doc(db, 'products', pid));
          if (!s.exists()) throw new Error('An item in your order is no longer available');
          const p = normP(s.data());
          if (p.stock < need[pid]) throw new Error(p.stock ? `Only ${p.stock} left of “${p.title.slice(0, 40)}”` : `“${p.title.slice(0, 40)}” just sold out`);
          fresh[pid] = p;
        }
        const items = co.items.map(x => ({ pid: x.pid, title: fresh[x.pid].title, variant: x.variant || '', price: fresh[x.pid].price, qty: x.qty, img: fresh[x.pid].imgs[0] || '' }));
        const sub = items.reduce((a, i) => a + i.price * i.qty, 0), st = S.settings;
        const ship = st.freeMin > 0 && sub >= st.freeMin ? 0 : Number(st.ship) || 0;
        const id = 'VR' + Math.floor(100000 + Math.random() * 900000) + String(now()).slice(-2);
        for (const pid of Object.keys(need)) tx.update(doc(db, 'products', pid), { stock: fresh[pid].stock - need[pid], sold: (fresh[pid].sold || 0) + need[pid] });
        const t = now();
        tx.set(doc(db, 'orders', id), { uid: me, name, phone, address, note, items, sub, ship, total: sub + ship, pay, ref: pay === 'GCash' ? ref : '', proof: pay === 'GCash' ? (co.proof || '') : '', paid: false, status: 'Placed', created: t, history: [{ s: 'Placed', t, note: '' }] });
        return id;
      });
      const bought = new Set(co.items.map(i => i.pid + '|' + (i.variant || '')));
      const nextCart = co.fromCart ? cart().filter(c => !bought.has(c.k)) : cart();
      await updateDoc(doc(db, 'users', me), { name, phone, address, cart: nextCart }).catch(fail);
      R.busy = false; R.co = null; R.hist = [['orders', null]]; R.page = 'order'; R.arg = oid; pageListen(); render(); window.scrollTo(0, 0);
      toast('Order placed!');
    } catch (e) { R.busy = false; fail(e); renderMain(); }
  },
  async profile(d) { try { await updateDoc(doc(db, 'users', uid()), { name: String(d.get('name')).trim(), phone: String(d.get('phone')).trim(), address: String(d.get('address')).trim() }); toast('Saved'); } catch (e) { fail(e); } },
  async csend(d, form) {
    const t = String(d.get('t')).trim(); if (!t) return; form.reset();
    try { await sendMsg(uid(), 'customer', [['customer', t]], { name: (S.profile && S.profile.name) || S.user.email || 'Customer', unreadS: increment(1) }); } catch (e) { fail(e); }
  },
  async ssend(d, form) {
    const t = String(d.get('t')).trim(); if (!t) return; form.reset();
    try { await sendMsg(R.arg, 'seller', [['seller', t]], { unreadC: increment(1) }); } catch (e) { fail(e); }
  },
  async cancel(d) {
    const s = R.sheet, o = orderById(s.id); R.sheet = null; renderSheet();
    if (!o || !NEXT[o.status] || (s.by === 'customer' && o.status !== 'Placed')) { toast('This order can no longer be cancelled'); return; }
    try { await setStatus(o, 'Cancelled', String(d.get('reason')) + (s.by === 'seller' ? ' — by seller' : ' — by buyer')); toast('Order cancelled'); } catch (e) { fail(e); }
  },
  async saveprod() {
    syncForm(); const f = R.form;
    const price = Number(f.price), stock = Math.floor(Number(f.stock)), orig = Number(f.orig) || 0;
    if (!String(f.title).trim() || !(price >= 0) || !(stock >= 0)) { toast('Check the name, price and stock'); return; }
    const data = { title: String(f.title).trim(), desc: String(f.desc || '').trim(), cat: String(f.cat || '').trim() || 'Others', price, orig, stock, variants: f.variants, imgs: f.imgs };
    R.busy = true; renderMain();
    try {
      if (f.id) await updateDoc(doc(db, 'products', f.id), data);
      else await setDoc(doc(collection(db, 'products')), { ...data, sold: 0, created: now() });
      R.busy = false; R.form = null; back(); toast('Product saved');
    } catch (e) { R.busy = false; fail(e); renderMain(); }
  },
  async post(d, form) {
    const title = String(d.get('title')).trim(), body = String(d.get('body')).trim(); if (!title || !body) return;
    try { const b = writeBatch(db), t = now(); b.set(doc(collection(db, 'posts')), { title, body, t }); b.set(doc(collection(db, 'notifs')), { uid: '*', text: 'New announcement: ' + title, t, oid: null }); await b.commit(); form.reset(); toast('Posted to all customers'); } catch (e) { fail(e); }
  },
  async settings() {
    syncSettings(); const s = R.sform;
    const data = { shop: String(s.shop || '').trim() || 'VIORA', gname: String(s.gname || '').trim(), gnum: String(s.gnum || '').trim(), gqr: s.gqr || '', ship: Math.max(0, Number(s.ship) || 0), freeMin: Math.max(0, Number(s.freeMin) || 0), faqs: s.faqs.filter(f => f.q && f.a) };
    R.busy = true;
    try { await setDoc(doc(db, 'settings', 'shop'), data, { merge: true }); R.busy = false; R.sform = null; back(); toast('Settings saved'); } catch (e) { R.busy = false; fail(e); }
  }
};

/* ================= events ================= */
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]'); if (!el) return;
  const f = A[el.dataset.act]; if (!f) return;
  if ((el.tagName === 'BUTTON' && el.type !== 'submit') || el.classList.contains('ov')) e.preventDefault();
  f(el, e);
});
document.addEventListener('submit', e => { e.preventDefault(); const f = F[e.target.dataset.form]; if (f) f(new FormData(e.target), e.target); });
document.addEventListener('input', e => {
  if (e.target.id === 'q') { R.q = e.target.value; renderMain(); }
  if (e.target.id === 'sq') { R.sq = e.target.value; renderMain(); }
});
document.addEventListener('change', async e => {
  const t = e.target;
  if (t.id === 'sort') { R.sort = t.value; renderMain(); }
  if (t.name === 'pay' && R.co) { R.co.pay = t.value; const b = $('#gcbox'); if (b) b.style.display = t.value === 'GCash' ? '' : 'none'; }
  if (t.id === 'pimg' && R.form && t.files.length) {
    syncForm(); const files = [...t.files].slice(0, 5 - R.form.imgs.length); R.up = 1; renderMain();
    for (const f of files) { try { R.form.imgs.push(await upload(f, 'products')); } catch (err) { fail(err); } }
    R.up = 0; renderMain();
  }
  if (t.id === 'qrimg' && R.sform && t.files[0]) {
    syncSettings(); R.up = 1; renderMain();
    try { R.sform.gqr = await upload(t.files[0], 'shop', true); toast('QR uploaded — tap Save settings'); } catch (err) { fail(err); }
    R.up = 0; renderMain();
  }
  if (t.id === 'proofimg' && R.co && t.files[0]) {
    syncCo(); R.up = 1; renderMain();
    try { R.co.proof = await upload(t.files[0], 'receipts'); } catch (err) { fail(err); }
    R.up = 0; renderMain();
  }
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && R.sheet) { R.sheet = null; R.pending = null; renderSheet(); } });

render();
