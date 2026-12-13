// ===================== DATA RUANGAN =====================
// type: 'room'  => ruangan biasa (7 item pembersihan)
// type: 'toilet'=> toilet (5 item khusus toilet)
let ROOMS = [
  // ----- Lantai Bawah (11) -----
  {id:'lb-klinik', floor:'Lantai Bawah', name:'Ruang Klinik', type:'room', rooms:'ruang'},
  {id:'lb-perpus', floor:'Lantai Bawah', name:'Ruang Perpus', type:'room', rooms:'ruang'},
  {id:'lb-tu', floor:'Lantai Bawah', name:'Ruang TU', type:'room', rooms:'ruang'},
  {id:'lb-keuangan', floor:'Lantai Bawah', name:'Ruang Keuangan', type:'room', rooms:'ruang'},
  {id:'lb-perkap', floor:'Lantai Bawah', name:'Ruang Perkap', type:'room', rooms:'ruang'},
  {id:'lb-toilet-klinik-cewe', floor:'Lantai Bawah', name:'Toilet Perempuan (Dekat Klinik)', type:'toilet', gender:'cewe'},
  {id:'lb-toilet-klinik-cowo', floor:'Lantai Bawah', name:'Toilet Laki-Laki (Dekat Klinik)', type:'toilet', gender:'cowo'},
  {id:'lb-toilet-dapur-cewe', floor:'Lantai Bawah', name:'Toilet Perempuan (Dekat Dapur)', type:'toilet', gender:'cewe'},
  {id:'lb-toilet-dapur-cowo', floor:'Lantai Bawah', name:'Toilet Laki-Laki (Dekat Dapur)', type:'toilet', gender:'cowo'},
  {id:'lb-gudang-perkap', floor:'Lantai Bawah', name:'Gudang Perkap', type:'room', rooms:'ruang'},
  {id:'lb-gudang-laundry', floor:'Lantai Bawah', name:'Gudang Laundry', type:'room', rooms:'ruang'},
  {id:'lb-gudang-chemicals', floor:'Lantai Bawah', name:'Gudang Chemicals', type:'room', rooms:'ruang'},
  {id:'lb-lobby', floor:'Lantai Bawah', name:'Lobby', type:'room', rooms:'ruang'},

  // ----- Lantai Atas (12) -----
  {id:'la-pak-kapus', floor:'Lantai Atas', name:'Ruang Pak Kapus', type:'room', rooms:'ruang'},
  {id:'la-aspri', floor:'Lantai Atas', name:'Ruang Aspri', type:'room', rooms:'ruang'},
  {id:'la-podcast', floor:'Lantai Atas', name:'Ruang Podcast', type:'room', rooms:'ruang'},
  {id:'la-ppe', floor:'Lantai Atas', name:'Ruang PP&E', type:'room', rooms:'ruang'},
  {id:'la-sertifikasi', floor:'Lantai Atas', name:'Ruang Sertifikasi', type:'room', rooms:'ruang'},
  {id:'la-rapat', floor:'Lantai Atas', name:'Ruang Rapat', type:'room', rooms:'ruang'},
  {id:'la-kabid', floor:'Lantai Atas', name:'Ruang Kabid', type:'room', rooms:'ruang'},
  {id:'la-kerma', floor:'Lantai Atas', name:'Ruang Kerma', type:'room', rooms:'ruang'},
  {id:'la-wi', floor:'Lantai Atas', name:'Ruang WI', type:'room', rooms:'ruang'},
  {id:'la-mushola', floor:'Lantai Atas', name:'Mushola', type:'room', rooms:'ruang'},
  {id:'la-toilet-cewe', floor:'Lantai Atas', name:'Toilet Perempuan', type:'toilet', gender:'cewe'},
  {id:'la-toilet-cowo', floor:'Lantai Atas', name:'Toilet Laki-Laki', type:'toilet', gender:'cowo'}
];
const CUSTOM_ROOMS_STORAGE_KEY = 'cleaning_custom_rooms';
const CUSTOM_ROOMS_API_URL = '/api/data/custom-rooms';
const REMOVED_ROOMS_STORAGE_KEY = 'cleaning_removed_rooms';
const REMOVED_ROOMS_API_URL = '/api/data/removed-rooms';
const ROOM_SETTINGS_CLOUD_ID = 'cleaning-room-settings';
let CUSTOM_ROOMS = [];
let REMOVED_ROOM_IDS = [];

function isValidCustomRoom(room) {
  return room &&
    typeof room.id === 'string' &&
    /^[a-z0-9-]+$/i.test(room.id) &&
    typeof room.name === 'string' &&
    room.name.trim().length > 0 &&
    room.name.length <= 100 &&
    (room.floor === 'Lantai Bawah' || room.floor === 'Lantai Atas') &&
    (room.type === 'room' || (room.type === 'toilet' && (room.gender === 'cewe' || room.gender === 'cowo')));
}

function readCachedCustomRooms() {
  try {
    const rooms = JSON.parse(localStorage.getItem(CUSTOM_ROOMS_STORAGE_KEY) || '[]');
    return Array.isArray(rooms) ? rooms.filter(isValidCustomRoom) : [];
  } catch {
    return [];
  }
}

async function loadCustomRooms() {
  CUSTOM_ROOMS = readCachedCustomRooms();
  if (window.location.hostname !== 'erilia3712-tech.github.io') {
    try {
      const response = await fetch(CUSTOM_ROOMS_API_URL);
      if (!response.ok) throw new Error(`Server mengembalikan status ${response.status}`);
      let rooms = await response.json();
      if(rooms && !Array.isArray(rooms) && Object.keys(rooms).length === 0) rooms = [];
      if (!Array.isArray(rooms) || !rooms.every(isValidCustomRoom)) {
        throw new Error('Format daftar ruangan dari server tidak valid');
      }
      const serverRoomIds = new Set(rooms.map(room => room.id));
      CUSTOM_ROOMS = [...rooms, ...CUSTOM_ROOMS.filter(room => !serverRoomIds.has(room.id))];
    } catch (error) {
      console.error('Gagal memuat daftar ruangan tambahan:', error);
    }
  }

  const knownRoomIds = new Set(ROOMS.map(room => room.id));
  ROOMS.push(...CUSTOM_ROOMS.filter(room => !knownRoomIds.has(room.id)));

  const cloudSettings = await loadCloudRoomData(ROOM_SETTINGS_CLOUD_ID);
  const cloudRooms = Array.isArray(cloudSettings?.customRooms)
    ? cloudSettings.customRooms.filter(isValidCustomRoom)
    : [];
  const cloudRoomIds = new Set(cloudRooms.map(room => room.id));
  CUSTOM_ROOMS = [...cloudRooms, ...CUSTOM_ROOMS.filter(room => !cloudRoomIds.has(room.id))];
  const knownRoomIdsAfterCloudLoad = new Set(ROOMS.map(room => room.id));
  ROOMS.push(...CUSTOM_ROOMS.filter(room => !knownRoomIdsAfterCloudLoad.has(room.id)));
}

function readCachedRemovedRoomIds(){
  try {
    const ids = JSON.parse(localStorage.getItem(REMOVED_ROOMS_STORAGE_KEY) || '[]');
    return Array.isArray(ids) ? ids.filter(id => typeof id === 'string' && /^[a-z0-9-]+$/i.test(id)) : [];
  } catch {
    return [];
  }
}

async function loadRemovedRoomIds(){
  REMOVED_ROOM_IDS = readCachedRemovedRoomIds();

  if(window.location.hostname !== 'erilia3712-tech.github.io'){
    try {
      const response = await fetch(REMOVED_ROOMS_API_URL);
      if(!response.ok) throw new Error(`Server mengembalikan status ${response.status}`);
      let ids = await response.json();
      if(ids && !Array.isArray(ids) && Object.keys(ids).length === 0) ids = [];
      if(!Array.isArray(ids) || !ids.every(id => typeof id === 'string' && /^[a-z0-9-]+$/i.test(id))){
        throw new Error('Format daftar ruangan terhapus dari server tidak valid');
      }
      REMOVED_ROOM_IDS = [...new Set([...ids, ...REMOVED_ROOM_IDS])];
    } catch(error) {
      console.error('Gagal memuat daftar ruangan yang dihapus:', error);
    }
  }

  const cloudSettings = await loadCloudRoomData(ROOM_SETTINGS_CLOUD_ID);
  const cloudIds = Array.isArray(cloudSettings?.removedRoomIds)
    ? cloudSettings.removedRoomIds.filter(id => typeof id === 'string' && /^[a-z0-9-]+$/i.test(id))
    : [];
  REMOVED_ROOM_IDS = [...new Set([...REMOVED_ROOM_IDS, ...cloudIds])];
}

// ===================== ITEM PEMBERSIHAN =====================
// Kondisi Kebersihan - Ruangan biasa (berbasis objek/elemen, bukan kata kerja)
const ROOM_CHECK_ITEMS = [
  'Meja',
  'Sofa',
  'Lantai',
  'Tempat Sampah',
  'Kaca',
  'Kursi'
];

// Kondisi Kebersihan - Toilet Perempuan (cewe)
const TOILET_CEWE_CHECK_ITEMS = [
  'Closet Duduk',
  'Cermin',
  'Wastafel',
  'Lantai',
  'Tempat Sampah'
];

// Kondisi Kebersihan - Toilet Laki-Laki (cowo)
const TOILET_COWO_CHECK_ITEMS = [
  'Closet',
  'Urinoir',
  'Cermin',
  'Wastafel',
  'Lantai',
  'Tempat Sampah'
];

// ===================== PEKERJAAN YANG DILAKUKAN =====================
// Checklist pekerjaan cleaner - Ruangan biasa
const ROOM_WORK_ITEMS = [
  'Mengelap meja',
  'Membersihkan sofa',
  'Membersihkan kaca',
  'Menyapu lantai',
  'Mengepel lantai',
  'Membuang sampah'
];

// Checklist pekerjaan cleaner - Toilet
const TOILET_WORK_ITEMS = [
  'Membersihkan closet',
  'Membersihkan wastafel',
  'Membersihkan cermin',
  'Menyapu lantai',
  'Mengepel lantai',
  'Membuang sampah',
  'Mengisi hand soap'
];

// ===================== STATUS =====================
// 1 = Bersih (B), 2 = Kurang Bersih (X), 3 = Kotor, 4 = Rusak
const STATUS_OPTIONS = ['Bersih', 'Kurang Bersih', 'Kotor', 'Rusak'];
const STATUS_TONES = ['bersih', 'kurang', 'kotor', 'rusak'];

// Standar MCP - Master Cleaning Program (Toilet)
const MCP_STANDARDS = [
  {no:1, area:'Pintu masuk', standar:'Bersih, kering, tak ada noda'},
  {no:2, area:'Dinding sekat', standar:'Bersih, kering, tak ada sawang-sawang'},
  {no:3, area:'Washtafel', standar:'Bersih, kering, tak ada noda/plak'},
  {no:4, area:'Cermin besar', standar:'Bersih, licin, tak kusam, tak ada noda'},
  {no:5, area:'Kloset duduk', standar:'Bersih, tak ada noda, kering'},
  {no:6, area:'Dinding kloset', standar:'Bersih, tak ada noda/plak'},
  {no:7, area:'Lantai toilet', standar:'Bersih, kering, tak berlumut'},
  {no:8, area:'Tempat sampah', standar:'Bersih, kering, tak berbau'},
  {no:9, area:'Jet shower', standar:'Bersih, tak karat, tak bocor'},
  {no:10, area:'Selang + kran air', standar:'Bersih, tak karat, tak bocor'},
  {no:11, area:'Urinoir', standar:'Bersih, kering, tak bernoda/plak'},
  {no:12, area:'Tabung hand soap', standar:'Kuat, tak bocor, tak tersumbat'},
  {no:13, area:'Exhaust fan', standar:'Bersih, tak rusak, kokoh'},
  {no:14, area:'Kaca dinding', standar:'Bersih, tak rusak, kokoh'},
  {no:15, area:'Handuk', standar:'Bersih, kering, tak bernoda'}
];

// Status pengecekan toilet: B (Bersih) / X (Kurang Bersih)
const CEK_STATUS = ['B', 'X'];

// Daftar kolom pengecekan toilet (form user)
const CEK_COLUMNS = ['Wastafel','Closet','Urinoir','Cermin','Shower','Lantai','Pewangi','Handsoap'];

// Isi dari Supabase Project Settings > API agar data GitHub Pages tersinkron antar perangkat.
const SUPABASE_URL = 'https://gbmvgggyvcwlglugczft.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_0Kmcce09GNq6EOHEAI4yMg_279TFI19';
const PUBLIC_APP_BASE_URL = 'https://erilia3712-tech.github.io/cleaning-Up';

// ===================== HUB/PEMBANTU LINK =====================
function getBaseUrl() {
  if(window.__APP_BASE_URL__) return window.__APP_BASE_URL__;
  if(window.location.hostname === 'erilia3712-tech.github.io'){
    return PUBLIC_APP_BASE_URL;
  }
  return window.location.origin;
}

function getQrBaseUrl() {
  const hostname = window.location.hostname.toLowerCase();
  const octets = hostname.split('.').map(Number);
  const isPrivateIpv4 = octets.length === 4 && (
    octets[0] === 10 ||
    (octets[0] === 192 && octets[1] === 168) ||
    (octets[0] === 172 && octets[1] >= 16 && octets[1] <= 31)
  );
  const isLocalHost = ['localhost', '127.0.0.1', '0.0.0.0', '::1'].includes(hostname);
  return isLocalHost || isPrivateIpv4 ? PUBLIC_APP_BASE_URL : getBaseUrl();
}

function buildAppUrl(path, params = {}) {
  let baseUrl;

  baseUrl = getBaseUrl();

  const url = new URL(path, baseUrl + "/");

  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  });

  return url.toString();
}

function getQrTargetUrl(roomId){
  const room = getRoomById(roomId);
  if(!room) return '';
  const url = new URL('room.html', `${getQrBaseUrl()}/`);
  Object.entries(getRoomPageParams(room)).forEach(([key, value]) => {
    if(value) url.searchParams.set(key, value);
  });
  return url.toString();
}

function getCheckItems(room){
  if(!room) return ROOM_CHECK_ITEMS;
  if(room.type === 'toilet'){
    return room.gender === 'cewe' ? TOILET_CEWE_CHECK_ITEMS : TOILET_COWO_CHECK_ITEMS;
  }
  return ROOM_CHECK_ITEMS;
}

function getWorkItems(room){
  if(!room) return ROOM_WORK_ITEMS;
  return room.type === 'toilet' ? TOILET_WORK_ITEMS : ROOM_WORK_ITEMS;
}

// ===================== PENAMPIL DAFTAR RUANGAN (index) =====================
// ===================== BARCODE / QR PER RUANGAN =====================
// Kode unik per ruangan dibuat otomatis dari urutan ROOMS.
// Ruangan baru yang ditambahkan ke ROOMS otomatis mendapat kode sendiri (tidak tertukar).
function getRoomBarcode(room){
  const idx = ROOMS.findIndex(r => r.id === room.id);
  const prefix = room.floor.includes('Bawah') ? 'LB' : 'LA';
  return `${prefix}-${String(idx + 1).padStart(3, '0')}`;
}

function renderRoomCard(room, container){
  const card = document.createElement('div'); card.className='room-card';
  const typeBadge = document.createElement('span');
  typeBadge.className = room.type === 'toilet' ? 'type-badge type-toilet' : 'type-badge type-room';
  typeBadge.textContent = room.type === 'toilet' ? '🚻 Toilet' : '🪑 Ruangan';
  const title = document.createElement('h3'); title.textContent = room.name;
  const sub = document.createElement('div'); sub.className='room-meta'; sub.textContent = room.floor;
  const qrWrap = document.createElement('div'); qrWrap.className='qr';
  const link = getQrTargetUrl(room.id);
  try {
    new QRCode(qrWrap, {text:link,width:140,height:140});
  } catch {
    qrWrap.textContent = 'QR tidak dapat dibuat';
  }
  const barcodeLabel = document.createElement('div');
  barcodeLabel.className = 'barcode-label';
  barcodeLabel.textContent = room.name;
  const barcodeCode = document.createElement('div');
  barcodeCode.className = 'barcode-code';
  barcodeCode.textContent = getRoomBarcode(room);
  const anchor = document.createElement('a');
  anchor.href = link;
  anchor.className = 'room-link';
  anchor.textContent = 'Buka halaman';
  anchor.setAttribute('target', '_blank');
  anchor.setAttribute('rel', 'noopener');
  const deleteButton = document.createElement('button');
  deleteButton.type = 'button';
  deleteButton.className = 'delete-room-btn';
  deleteButton.textContent = 'Hapus ruangan';
  deleteButton.addEventListener('click', () => deleteRoom(room.id));
  const head = document.createElement('div'); head.className='room-card-head';
  head.appendChild(title); head.appendChild(typeBadge);
  card.appendChild(head); card.appendChild(sub); card.appendChild(qrWrap);
  card.appendChild(barcodeLabel); card.appendChild(barcodeCode);
  card.appendChild(anchor); card.appendChild(deleteButton);
  container.appendChild(card);
}

function renderRoomCards(){
  const down = document.getElementById('floor-down');
  const up = document.getElementById('floor-up');
  const heroStats = document.querySelectorAll('.hero-stat');
  const downCount = document.getElementById('floor-down-count');
  const upCount = document.getElementById('floor-up-count');

  down.innerHTML = '';
  up.innerHTML = '';
  const visibleRooms = ROOMS.filter(room => !REMOVED_ROOM_IDS.includes(room.id));
  visibleRooms.forEach(room => {
    renderRoomCard(room, room.floor.includes('Bawah') ? down : up);
  });
  const downRooms = visibleRooms.filter(room => room.floor.includes('Bawah')).length;
  const upRooms = visibleRooms.filter(room => room.floor.includes('Atas')).length;
  if(heroStats[0]) heroStats[0].textContent = `${visibleRooms.length} Ruangan`;
  if(downCount) downCount.textContent = `${downRooms} ruangan`;
  if(upCount) upCount.textContent = `${upRooms} ruangan`;
}

function createIndex(){
  const serverAddress = document.getElementById('server-address');
  const form = document.getElementById('add-room-form');
  const roomType = document.getElementById('new-room-type');
  const genderField = document.getElementById('new-room-gender-field');
  if(serverAddress){
    serverAddress.textContent = `Alamat server: ${getBaseUrl()}`;
  }
  const heroStats = document.querySelectorAll('.hero-stat');
  if(heroStats[1]) heroStats[1].textContent = `${STATUS_OPTIONS.length} Status`;
  renderRoomCards();

  if(roomType && genderField){
    roomType.addEventListener('change', () => {
      genderField.hidden = roomType.value !== 'toilet';
    });
  }
  if(form) form.addEventListener('submit', addCustomRoom);
}

function createRoomId(name, floor){
  const slug = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'ruangan';
  const prefix = floor === 'Lantai Bawah' ? 'lb' : 'la';
  const baseId = `${prefix}-${slug}`;
  let roomId = baseId;
  let suffix = 2;
  while(ROOMS.some(room => room.id === roomId) || REMOVED_ROOM_IDS.includes(roomId)){
    roomId = `${baseId}-${suffix}`;
    suffix += 1;
  }
  return roomId;
}

async function persistCustomRooms(rooms){
  const saveLocally = () => {
    localStorage.setItem(CUSTOM_ROOMS_STORAGE_KEY, JSON.stringify(rooms));
    return 'local';
  };
  const saveToCloud = async () => {
    const saved = await saveCloudRoomData(ROOM_SETTINGS_CLOUD_ID, {
      customRooms: rooms,
      removedRoomIds: REMOVED_ROOM_IDS
    });
    return saved ? 'cloud' : saveLocally();
  };
  if(window.location.hostname === 'erilia3712-tech.github.io'){
    return saveToCloud();
  }

  const request = (url, method) => fetch(url, {
    method,
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify(rooms)
  });
  let response;
  try {
    response = await request(CUSTOM_ROOMS_API_URL, 'PUT');
    if(response.status === 404 || response.status === 405){
      response = await request('/api/rooms', 'POST');
      if(response.status === 405) response = await request('/api/rooms', 'PUT');
    }
  } catch(error) {
    console.error('Server daftar ruangan tidak dapat dijangkau:', error);
    return saveToCloud();
  }
  if(response.status === 404 || response.status === 405) return saveToCloud();
  const contentType = response.headers.get('Content-Type') || '';
  let result = null;
  if(contentType.includes('application/json')){
    result = await response.json();
  }
  if(!response.ok || !result || result.ok !== true){
    if(result && result.error){
      throw new Error(result.error);
    }
    if(!result && (response.status === 200 || response.status === 404)){
      return saveToCloud();
    }
    throw new Error(`Server menolak penyimpanan ruangan (HTTP ${response.status}). Pastikan server.js terbaru sedang berjalan.`);
  }
  return await saveToCloud() ? 'cloud' : 'server';
}

async function persistRemovedRoomIds(ids){
  const saveLocally = () => {
    localStorage.setItem(REMOVED_ROOMS_STORAGE_KEY, JSON.stringify(ids));
    return 'local';
  };
  const saveToCloud = () => saveCloudRoomData(ROOM_SETTINGS_CLOUD_ID, {
    customRooms: CUSTOM_ROOMS,
    removedRoomIds: ids
  });
  if(window.location.hostname === 'erilia3712-tech.github.io'){
    return await saveToCloud() ? 'cloud' : saveLocally();
  }

  let response;
  try {
    response = await fetch(REMOVED_ROOMS_API_URL, {
      method: 'PUT',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify(ids)
    });
  } catch(error) {
    console.error('Server daftar ruangan terhapus tidak dapat dijangkau:', error);
    if(await saveToCloud()) return 'cloud';
    return saveLocally();
  }
  if(response.status === 404 || response.status === 405){
    if(await saveToCloud()) return 'cloud';
    return saveLocally();
  }
  const contentType = response.headers.get('Content-Type') || '';
  const result = contentType.includes('application/json') ? await response.json() : null;
  if(!response.ok || !result || result.ok !== true){
    if(result && result.error) throw new Error(result.error);
    if(!result && response.status === 200){
      if(await saveToCloud()) return 'cloud';
      return saveLocally();
    }
    throw new Error(`Server menolak penghapusan ruangan (HTTP ${response.status}).`);
  }
  return await saveToCloud() ? 'cloud' : 'server';
}

async function deleteRoom(roomId){
  const room = getRoomById(roomId);
  if(!room || REMOVED_ROOM_IDS.includes(roomId)) return;
  if(!confirm(`Hapus "${room.name}" dari daftar ruangan? Riwayat checklist tetap disimpan.`)) return;

  const message = document.getElementById('room-form-message');
  const removedIds = [...REMOVED_ROOM_IDS, roomId];
  try {
    const savedTo = await persistRemovedRoomIds(removedIds);
    REMOVED_ROOM_IDS = removedIds;
    renderRoomCards();
    message.textContent = savedTo === 'local'
      ? `Ruangan "${room.name}" dihapus dari daftar. Riwayat tetap tersimpan; perubahan ini hanya berlaku di browser ini.`
      : `Ruangan "${room.name}" dihapus dari daftar. Riwayat checklist tetap tersimpan.`;
    message.hidden = false;
  } catch(error) {
    console.error('Gagal menghapus ruangan:', error);
    message.textContent = error.message || 'Ruangan tidak dapat dihapus.';
    message.hidden = false;
  }
}

async function addCustomRoom(event){
  event.preventDefault();
  const form = event.currentTarget;
  const message = document.getElementById('room-form-message');
  const submitButton = form.querySelector('button[type="submit"]');
  const name = document.getElementById('new-room-name').value.trim();
  const floor = document.getElementById('new-room-floor').value;
  const type = document.getElementById('new-room-type').value;
  const gender = document.getElementById('new-room-gender').value;
  if(!name){
    message.textContent = 'Nama ruangan wajib diisi.';
    message.hidden = false;
    return;
  }

  const room = {
    id: createRoomId(name, floor),
    floor,
    name,
    type,
    ...(type === 'toilet' ? {gender} : {rooms:'ruang'})
  };
  const updatedRooms = [...CUSTOM_ROOMS, room];
  message.hidden = true;
  submitButton.disabled = true;

  try {
    const savedTo = await persistCustomRooms(updatedRooms);
    CUSTOM_ROOMS = updatedRooms;
    ROOMS.push(room);
    document.getElementById('new-room-name').value = '';
    renderRoomCards();
    message.textContent = savedTo === 'local'
      ? `Ruangan "${name}" dan QR berhasil dibuat, tetapi tersimpan hanya di browser ini karena penyimpanan bersama tidak tersedia.`
      : `Ruangan "${name}" berhasil ditambahkan. QR dibuat otomatis.`;
    message.hidden = false;
  } catch(error) {
    console.error('Gagal menyimpan ruangan baru:', error);
    message.textContent = error.message || 'Ruangan tidak dapat disimpan.';
    message.hidden = false;
  } finally {
    submitButton.disabled = false;
  }
}

// ===================== PENGELOLAAN DATA (localStorage CRUD) =====================
function getRoomById(id){return ROOMS.find(r=>r.id===id)}

function getRoomFromPageParams(params){
  const id = params.get('id');
  const name = params.get('name');
  const floor = params.get('floor');
  const type = params.get('type');
  const gender = params.get('gender');
  if(!id || !/^[a-z0-9-]+$/i.test(id) || !name || name.length > 100) return null;
  if(floor !== 'Lantai Bawah' && floor !== 'Lantai Atas') return null;
  if(type !== 'room' && type !== 'toilet') return null;
  if(type === 'toilet' && gender !== 'cewe' && gender !== 'cowo') return null;
  return {id, name, floor, type, ...(type === 'toilet' ? {gender} : {rooms:'ruang'})};
}

function escapeHtml(value){
  return String(value).replace(/[&<>"']/g, character => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[character]);
}

function getRoomPageParams(room, extra = {}){
  return {
    ...extra,
    id: room.id,
    name: room.name,
    floor: room.floor,
    type: room.type,
    gender: room.gender
  };
}

function getRoomStorageKey(roomId){ return `checklist_${roomId}`; }

// Struktur data per record: {statuses:[...], note:'...', cleaner:'...', savedAt:'ISO'}
function readRoomData(roomId){
  try {
    const parsed = JSON.parse(localStorage.getItem(getRoomStorageKey(roomId)) || '{}');
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveRoomData(roomId, data){
  try {
    localStorage.setItem(getRoomStorageKey(roomId), JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

function getSyncApiUrl(roomId){
  if(window.location.hostname === 'erilia3712-tech.github.io') return '';
  const baseUrl = window.location.origin;
  return `${baseUrl}/api/data/${encodeURIComponent(roomId)}`;
}

async function loadSharedRoomData(roomId){
  if(!getSyncApiUrl(roomId)) return null;
  try {
    const response = await fetch(getSyncApiUrl(roomId));
    if(!response.ok) return null;
    const sharedData = await response.json();
    return sharedData && typeof sharedData === 'object' ? sharedData : {};
  } catch {
    return null;
  }
}

async function saveSharedRoomData(roomId, data){
  if(!getSyncApiUrl(roomId)) return false;
  try {
    const response = await fetch(getSyncApiUrl(roomId), {
      method: 'PUT',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify(data)
    });
    return response.ok;
  } catch {
    return false;
  }
}

function isSupabaseConfigured(){
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
}

async function loadCloudRoomData(roomId){
  if(!isSupabaseConfigured()) return null;
  try {
    const response = await fetch(`${SUPABASE_URL}/rest/v1/room_data?room_id=eq.${encodeURIComponent(roomId)}&select=data`, {
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`
      }
    });
    if(!response.ok) return null;
    const rows = await response.json();
    return rows[0]?.data && typeof rows[0].data === 'object' ? rows[0].data : {};
  } catch {
    return null;
  }
}

async function saveCloudRoomData(roomId, data){
  if(!isSupabaseConfigured()) return false;
  try {
    const response = await fetch(`${SUPABASE_URL}/rest/v1/room_data`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates'
      },
      body: JSON.stringify({room_id: roomId, data, updated_at: new Date().toISOString()})
    });
    return response.ok;
  } catch {
    return false;
  }
}

function mergeRoomData(localData, sharedData){
  const merged = {...(sharedData || {})};
  Object.entries(localData || {}).forEach(([monthKey, localDates]) => {
    if(!merged[monthKey]) merged[monthKey] = {};
    Object.entries(localDates || {}).forEach(([dateKey, localRecord]) => {
      const sharedRecord = merged[monthKey][dateKey];
      const localTime = Date.parse(localRecord?.savedAt || '') || 0;
      const sharedTime = Date.parse(sharedRecord?.savedAt || '') || 0;
      if(!sharedRecord || localTime >= sharedTime){
        merged[monthKey][dateKey] = localRecord;
      }
    });
  });
  return merged;
}

function getMonthKey(dateValue){ return dateValue ? dateValue.slice(0, 7) : ''; }
function getDateKey(dateValue){ return dateValue || ''; }

function getCurrentRecord(data, monthKey, dateKey){
  if(!monthKey || !dateKey) return null;
  return data?.[monthKey]?.[dateKey] || null;
}

function setCurrentRecord(data, monthKey, dateKey, statuses, note, cleanerOb, cleanerPj, works){
  if(!monthKey || !dateKey) return data;
  if(!data[monthKey]) data[monthKey] = {};
  data[monthKey][dateKey] = {
    statuses,
    note: note || '',
    cleanerOb: cleanerOb || '',
    cleanerPj: cleanerPj || '',
    cleaner: cleanerPj || cleanerOb || '',
    works: works || [],
    savedAt:new Date().toISOString()
  };
  return data;
}

function removeCurrentRecord(data, monthKey, dateKey){
  if(!monthKey || !dateKey) return data;
  if(data[monthKey]?.[dateKey]) delete data[monthKey][dateKey];
  if(data[monthKey] && Object.keys(data[monthKey]).length === 0) delete data[monthKey];
  return data;
}

// ===================== FORMAT TAMBAHAN =====================
function formatMonthLabel(monthKey){
  if(!monthKey) return 'Belum dipilih';
  const [year, month] = monthKey.split('-');
  const label = new Date(Number(year), Number(month) - 1);
  return label.toLocaleDateString('id-ID', {month:'long', year:'numeric'});
}

function formatDateLabel(dateKey){
  if(!dateKey) return 'Tanggal belum dipilih';
  const d = new Date(`${dateKey}T00:00:00`);
  return d.toLocaleDateString('id-ID', {day:'numeric', month:'short', year:'numeric'});
}

function getStatusLabel(value){
  if(value === 1) return 'Bersih';
  if(value === 2) return 'Kurang Bersih';
  if(value === 3) return 'Kotor';
  if(value === 4) return 'Rusak';
  return 'Belum diisi';
}

// ===================== REKAP SINGKAT (history-summary) =====================
function renderHistorySummary(data){
  const el = document.getElementById('history-summary');
  if(!el) return;
  const months = Object.entries(data || {})
    .sort(([a], [b]) => b.localeCompare(a))
    .slice(0, 4)
    .map(([monthKey, dates]) => {
      const entries = Object.entries(dates || {});
      const latest = entries.sort(([a], [b]) => b.localeCompare(a))[0];
      const latestDate = latest?.[1]?.savedAt;
      return `<div class="history-pill"><strong>${formatMonthLabel(monthKey)}</strong><span>${entries.length} hari • ${latestDate ? new Date(latestDate).toLocaleDateString('id-ID') : 'Belum ada'}</span></div>`;
    });
  el.innerHTML = months.length
    ? months.join('')
    : '<div class="history-pill"><strong>Belum ada riwayat</strong><span>Data akan muncul setelah disimpan.</span></div>';
}

// ===================== REKAP BULANAN (summary page) =====================
function loadSummaryPage(){
  const params = new URLSearchParams(location.search);
  const id = params.get('id');
  const monthKey = params.get('month') || `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`;
  const room = getRoomById(id) || getRoomFromPageParams(params);
  const title = document.getElementById('room-title');
  const summary = document.getElementById('room-info');
  const monthInput = document.getElementById('summary-month');
  const backLink = document.getElementById('back-to-room');

  if(!room){ title.textContent='Ruangan tidak ditemukan'; summary.innerHTML=''; return; }
  title.textContent = `${room.floor} — ${room.name}`;
  summary.innerHTML = `<span class="info-pill">📍 ${escapeHtml(room.floor)}</span><span class="info-pill">🧼 ${escapeHtml(room.name)}</span>`;
  monthInput.value = monthKey;
  backLink.href = buildAppUrl('room.html', getRoomPageParams(room));

  let data = readRoomData(room.id);
  renderMonthReport(room.id, data, monthKey);

  Promise.all([loadSharedRoomData(room.id), loadCloudRoomData(room.id)]).then(([sharedData, cloudData]) => {
    if(!sharedData && !cloudData) return;
    data = mergeRoomData(data, sharedData || {});
    data = mergeRoomData(data, cloudData || {});
    saveRoomData(room.id, data);
    renderMonthReport(room.id, data, monthInput.value);
  });

  monthInput.addEventListener('change', () => {
    const nextMonth = monthInput.value;
    if(!nextMonth) return;
    history.replaceState({}, '', buildAppUrl('summary.html', getRoomPageParams(room, {month: nextMonth})));
    renderMonthReport(room.id, data, nextMonth);
  });

  const printButton = document.getElementById('print-summary');
  if(printButton){
    printButton.addEventListener('click', () => window.print());
  }
}

function renderMonthReport(roomId, data, monthKey){
  const statsEl = document.getElementById('month-report-stats');
  const chartEl = document.getElementById('month-report-chart');
  const tableEl = document.getElementById('month-report-table');
  if(!statsEl || !chartEl || !tableEl) return;

  const room = getRoomById(roomId) || getRoomFromPageParams(new URLSearchParams(location.search));
  const items = getCheckItems(room);
  const workItems = getWorkItems(room);
  const monthData = data?.[monthKey] || {};
  const entries = Object.entries(monthData).sort(([a], [b]) => b.localeCompare(a));
  const totalDays = entries.length;
  const completedDays = entries.filter(([, record]) => Array.isArray(record?.statuses) && record.statuses.length === items.length).length;
  const statusCounts = {bersih:0, kurang:0, kotor:0, rusak:0};
  entries.forEach(([, record]) => {
    (record?.statuses || []).forEach(value => {
      if(value === 1) statusCounts.bersih += 1;
      if(value === 2) statusCounts.kurang += 1;
      if(value === 3) statusCounts.kotor += 1;
      if(value === 4) statusCounts.rusak += 1;
    });
  });

  statsEl.innerHTML = totalDays
    ? `
      <span class="summary-chip">${formatMonthLabel(monthKey)}</span>
      <span class="summary-chip">${totalDays} hari tercatat</span>
      <span class="summary-chip">${completedDays} hari lengkap</span>
      <span class="summary-chip">${Math.round((completedDays / totalDays) * 100)}% selesai</span>
      ${statusCounts.rusak > 0 ? `<span class="summary-chip chip-rusak">⚠️ ${statusCounts.rusak} item rusak</span>` : ''}
    `
    : '<span class="summary-chip">Belum ada data</span>';

  if(!totalDays){
    chartEl.innerHTML = '<div class="empty-report">Belum ada data untuk dibuat grafik.</div>';
    tableEl.innerHTML = '<tbody><tr><td class="empty-report">Belum ada data rekap.</td></tr></tbody>';
    return;
  }

  const statusChartData = [
    ['Bersih', 'bersih', statusCounts.bersih],
    ['Kurang Bersih', 'kurang', statusCounts.kurang],
    ['Kotor', 'kotor', statusCounts.kotor],
    ['Rusak', 'rusak', statusCounts.rusak]
  ];
  const maxStatusCount = Math.max(...statusChartData.map(([, , count]) => count), 1);
  const statusTotal = statusChartData.reduce((total, [, , count]) => total + count, 0);
  chartEl.innerHTML = statusChartData.map(([label, tone, count]) => `
    <div class="chart-row">
      <div class="chart-label"><span>${label}</span><strong>${count} (${statusTotal ? Math.round((count / statusTotal) * 100) : 0}%)</strong></div>
      <div class="chart-track"><span class="chart-bar chart-${tone}" style="width:${count ? Math.max((count / maxStatusCount) * 100, 4) : 0}%"></span></div>
    </div>
  `).join('');

  tableEl.innerHTML = `
    <thead><tr>
      <th>Tanggal</th>
      ${items.map(item => `<th>${item}</th>`).join('')}
      <th>Pekerjaan OB</th><th>OB</th><th>PJ</th><th>Catatan</th>
    </tr></thead>
    <tbody>${entries.map(([dateKey, record]) => {
      const statuses = record.statuses || [];
      const workArr = record.works || [];
      const doneWorks = workItems.filter((_, i) => workArr[i] === true).length;
      const hasRoleFields = Object.prototype.hasOwnProperty.call(record, 'cleanerOb') || Object.prototype.hasOwnProperty.call(record, 'cleanerPj');
      const cleanerOb = record.cleanerOb || (!hasRoleFields && record.cleaner ? record.cleaner : '');
      const cleanerPj = record.cleanerPj || (!hasRoleFields && record.cleaner ? record.cleaner : '');
      return `<tr>
        <td>${formatDateLabel(dateKey)}</td>
        ${items.map((_, i) => `<td><span class="table-status status-${STATUS_TONES[(statuses[i] || 0) - 1] || 'kosong'}">${getStatusLabel(statuses[i])}</span></td>`).join('')}
        <td>${doneWorks}/${workItems.length}</td>
        <td>${cleanerOb || '-'}</td><td>${cleanerPj || '-'}</td><td>${record.note || '-'}</td>
      </tr>`;
    }).join('')}</tbody>
  `;

}

function updateReportLink(roomId, monthKey){
  const link = document.getElementById('open-report');
  if(!link) return;
  const room = getRoomById(roomId) || getRoomFromPageParams(new URLSearchParams(location.search));
  link.href = buildAppUrl('summary.html', room
    ? getRoomPageParams(room, {month: monthKey})
    : {id: roomId, month: monthKey});
}

function showStatusMessage(message){
  const el = document.getElementById('saved-at');
  if(!el) return;
  el.textContent = message;
}

// ===================== HALAMAN DETAIL RUANGAN (room page) =====================
function loadRoomPage(){
  const params = new URLSearchParams(location.search);
  const id = params.get('id');
  const room = getRoomById(id) || getRoomFromPageParams(params);
  const title = document.getElementById('room-title');
  const summary = document.getElementById('room-info');
  if(!room){ title.textContent='Ruangan tidak ditemukan'; summary.innerHTML=''; return }
  title.textContent = `${room.floor} — ${room.name}`;
  summary.innerHTML = `<span class="info-pill">📍 ${escapeHtml(room.floor)}</span><span class="info-pill">🧼 ${escapeHtml(room.name)}</span>${room.type === 'toilet' ? '<span class="info-pill">🚻 Toilet</span>' : ''}`;

  const barcodeQr = document.getElementById('barcode-qr');
  if(barcodeQr){
    const qrLink = getQrTargetUrl(room.id);
    barcodeQr.innerHTML = '';
    try { new QRCode(barcodeQr, {text: qrLink, width: 140, height: 140}); } catch(e){}
    barcodeQr.style.display = 'block';
  }
  // Label barcode konsisten dengan nama ruangan (agar tidak tertukar)
  const roomBarcodeLabel = document.getElementById('barcode-label');
  if(roomBarcodeLabel){
    roomBarcodeLabel.textContent = `${room.name} — ${getRoomBarcode(room)}`;
    roomBarcodeLabel.style.display = 'block';
  }

  // Tampilkan tabel MCP jika toilet
  const mcpSection = document.getElementById('mcp-section');
  if(mcpSection && room.type === 'toilet'){
    mcpSection.style.display = 'block';
    renderMcpTable();
  }

  const items = getCheckItems(room);
  const workItems = getWorkItems(room);
  const form = document.getElementById('checklist-form');
  const dateInput = document.getElementById('record-date');
  const monthInput = document.getElementById('record-month');
  const obInput = document.getElementById('record-ob');
  const pjInput = document.getElementById('record-pj');
  const noteInput = document.getElementById('record-note');
  const roomInstructions = document.getElementById('room-instructions');
  const roleSwitchButtons = document.querySelectorAll('.role-switch-btn');
  const saveBtn = document.getElementById('save-btn');
  const updateBtn = document.getElementById('update-btn');
  const deleteBtn = document.getElementById('delete-btn');
  const resetBtn = document.getElementById('reset-btn');

  if(roomInstructions){
    if(room.type === 'room'){
      roomInstructions.innerHTML = `
        <strong>Untuk ruangan biasa</strong>
        <p><strong>PJ</strong> mengisi kondisi kebersihan per objek: Meja / Sofa / Lantai / Tempat Sampah / Kaca / Kursi.</p>
        <p>Setiap objek pilih: 🟢 Bersih, 🟡 Kurang Bersih, 🔴 Kotor, atau ⚫ Rusak.</p>
        <p><strong>OB</strong> mengisi pekerjaan yang dilakukan pada bagian checklist pekerjaan.</p>
        <ul>
          <li>☑ Mengelap meja</li>
          <li>☑ Membersihkan sofa</li>
          <li>☑ Menyapu lantai</li>
          <li>☑ Mengepel lantai</li>
          <li>☑ Membuang sampah</li>
        </ul>
      `;
    } else {
      roomInstructions.innerHTML = `
        <strong>Untuk toilet</strong>
        <p><strong>PJ</strong> mengisi kondisi kebersihan per item toilet: Closet / Cermin / Wastafel / Lantai / Tempat Sampah.</p>
        <p>Setiap item pilih: 🟢 Bersih, 🟡 Kurang Bersih, 🔴 Kotor, atau ⚫ Rusak.</p>
        <p><strong>OB</strong> mengisi pekerjaan yang dilakukan pada bagian checklist pekerjaan.</p>
        <ul>
          <li>☑ Membersihkan closet</li>
          <li>☑ Membersihkan wastafel</li>
          <li>☑ Membersihkan cermin</li>
          <li>☑ Menyapu lantai</li>
          <li>☑ Mengepel lantai</li>
          <li>☑ Membuang sampah</li>
        </ul>
      `;
    }
  }

  let currentStatuses = Array(items.length).fill('');
  let currentWorks = Array(workItems.length).fill(false);
  let currentData = readRoomData(room.id);
  let selectedRole = 'pj';

  const today = new Date();
  const defaultDate = today.toISOString().split('T')[0];
  const defaultMonth = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
  dateInput.value = defaultDate;
  monthInput.value = defaultMonth;

  function setSelectedRole(role){
    selectedRole = role === 'ob' ? 'ob' : 'pj';
    roleSwitchButtons.forEach(button => {
      button.classList.toggle('active', button.dataset.role === selectedRole);
    });
    form.querySelectorAll('[data-role-panel]').forEach(panel => {
      panel.hidden = panel.dataset.rolePanel !== selectedRole;
    });
  }

  roleSwitchButtons.forEach(button => {
    button.addEventListener('click', () => setSelectedRole(button.dataset.role));
  });

  function renderChecklist(){
    form.innerHTML = '';
    const monthKey = monthInput.value;
    const dateKey = dateInput.value;
    const record = getCurrentRecord(currentData, monthKey, dateKey);
    currentStatuses = Array(items.length).fill('');
    currentWorks = Array(workItems.length).fill(false);
    if(record?.statuses){
      currentStatuses = items.map((_, i) => record.statuses[i] || '');
    }
    if(record?.works){
      currentWorks = workItems.map((_, i) => record.works[i] === true);
    }
    const hasRoleFields = record && (Object.prototype.hasOwnProperty.call(record, 'cleanerOb') || Object.prototype.hasOwnProperty.call(record, 'cleanerPj'));
    if(obInput){ obInput.value = record?.cleanerOb || (!hasRoleFields && record?.cleaner ? record.cleaner : ''); }
    if(pjInput){ pjInput.value = record?.cleanerPj || (!hasRoleFields && record?.cleaner ? record.cleaner : ''); }
    if(record?.note && noteInput){ noteInput.value = record.note || ''; }

    const pjPanel = document.createElement('div');
    pjPanel.dataset.rolePanel = 'pj';
    pjPanel.className = 'role-panel';
    form.appendChild(pjPanel);

    // ====== Bagian PJ: Kondisi Kebersihan ======
    const secTitle1 = document.createElement('div');
    secTitle1.className = 'section-title role-pj';
    secTitle1.textContent = '👤 PJ — Kondisi Kebersihan';
    pjPanel.appendChild(secTitle1);

    items.forEach((it, idx) => {
      const row = document.createElement('div'); row.className='check-item';
      const label = document.createElement('div'); label.className='item-label'; label.textContent = it;
      const opts = document.createElement('div'); opts.className='status-options';

      STATUS_OPTIONS.forEach((opt, i) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'status-btn';
        btn.textContent = `${i + 1}. ${opt}`;
        btn.dataset.tone = STATUS_TONES[i];
        if(currentStatuses[idx] && currentStatuses[idx] === i + 1) btn.classList.add('active');
        btn.addEventListener('click', () => {
          Array.from(opts.children).forEach(c => c.classList.remove('active'));
          btn.classList.add('active');
          currentStatuses[idx] = i + 1;
          saveCurrentRecord('autosave');
        });
        opts.appendChild(btn);
      });

      row.appendChild(label); row.appendChild(opts); pjPanel.appendChild(row);
    });

    const obPanel = document.createElement('div');
    obPanel.dataset.rolePanel = 'ob';
    obPanel.className = 'role-panel';
    form.appendChild(obPanel);

    // ====== Bagian OB: Pekerjaan yang dilakukan ======
    const secTitle2 = document.createElement('div');
    secTitle2.className = 'section-title role-ob';
    secTitle2.textContent = '🧹 OB — Pekerjaan yang dilakukan';
    obPanel.appendChild(secTitle2);

    workItems.forEach((wk, idx) => {
      const wrow = document.createElement('div'); wrow.className='work-item';
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.className = 'work-check';
      cb.checked = currentWorks[idx] === true;
      cb.addEventListener('change', () => {
        currentWorks[idx] = cb.checked;
        saveCurrentRecord('autosave');
      });
      const wlabel = document.createElement('label'); wlabel.className='work-label';
      wlabel.textContent = wk;
      wrow.appendChild(cb); wrow.appendChild(wlabel); obPanel.appendChild(wrow);
    });

    setSelectedRole(selectedRole);

    renderHistorySummary(currentData);
    updateReportLink(room.id, monthKey);
    const latestRecord = getCurrentRecord(currentData, monthKey, dateKey);
    if(latestRecord?.savedAt){
      showStatusMessage(`Tersimpan: ${new Date(latestRecord.savedAt).toLocaleString('id-ID')}`);
    } else {
      showStatusMessage('');
    }
  }

  function saveCurrentRecord(mode){
    const monthKey = monthInput.value;
    const dateKey = dateInput.value;
    if(!monthKey || !dateKey) return;
    const note = noteInput ? noteInput.value.trim() : '';
    const cleanerOb = obInput ? obInput.value.trim() : '';
    const cleanerPj = pjInput ? pjInput.value.trim() : '';
    currentData = setCurrentRecord(currentData, monthKey, dateKey, currentStatuses, note, cleanerOb, cleanerPj, currentWorks);
    const saved = saveRoomData(room.id, currentData);
    saveSharedRoomData(room.id, currentData);
    saveCloudRoomData(room.id, currentData);
    renderHistorySummary(currentData);
    updateReportLink(room.id, monthKey);
    const record = getCurrentRecord(currentData, monthKey, dateKey);
    if(saved && record?.savedAt && mode !== 'autosave'){
      showStatusMessage(`${mode === 'update' ? 'Data diperbarui' : 'Data disimpan'} untuk ${formatDateLabel(dateKey)} • ${formatMonthLabel(monthKey)}`);
    } else if(saved && mode === 'autosave'){
      showStatusMessage(`Tersimpan otomatis: ${new Date(record.savedAt).toLocaleString('id-ID')}`);
    } else if(!saved){
      showStatusMessage('Penyimpanan browser tidak tersedia.');
    }
  }

  [obInput, pjInput, noteInput].forEach(input => {
    if(input){
      input.addEventListener('input', () => saveCurrentRecord('autosave'));
    }
  });

  saveBtn.addEventListener('click', (e) => {
    e.preventDefault();
    saveCurrentRecord('save');
  });

  updateBtn.addEventListener('click', (e) => {
    e.preventDefault();
    saveCurrentRecord('update');
  });

  deleteBtn.addEventListener('click', (e) => {
    e.preventDefault();
    const monthKey = monthInput.value;
    const dateKey = dateInput.value;
    if(!monthKey || !dateKey) return;
    if(!confirm('Hapus data pengecekan untuk tanggal ini?')) return;
    currentData = removeCurrentRecord(currentData, monthKey, dateKey);
    saveRoomData(room.id, currentData);
    saveSharedRoomData(room.id, currentData);
    saveCloudRoomData(room.id, currentData);
    currentStatuses = Array(items.length).fill('');
    currentWorks = Array(workItems.length).fill(false);
    if(noteInput) noteInput.value = '';
    if(obInput) obInput.value = '';
    if(pjInput) pjInput.value = '';
    renderChecklist();
    showStatusMessage('Data dihapus untuk tanggal ini.');
  });

  if(resetBtn){
    resetBtn.addEventListener('click', (e) => {
      e.preventDefault();
      currentStatuses = Array(items.length).fill('');
      currentWorks = Array(workItems.length).fill(false);
      if(noteInput) noteInput.value = '';
      if(obInput) obInput.value = '';
      if(pjInput) pjInput.value = '';
      renderChecklist();
      showStatusMessage('Form dikosongkan. Klik Simpan untuk menyimpan.');
    });
  }

  dateInput.addEventListener('change', renderChecklist);
  monthInput.addEventListener('change', renderChecklist);
  renderChecklist();

  Promise.all([loadSharedRoomData(room.id), loadCloudRoomData(room.id)]).then(([sharedData, cloudData]) => {
    if(!sharedData && !cloudData) return;
    currentData = mergeRoomData(currentData, sharedData || {});
    currentData = mergeRoomData(currentData, cloudData || {});
    saveRoomData(room.id, currentData);
    saveSharedRoomData(room.id, currentData);
    saveCloudRoomData(room.id, currentData);
    renderChecklist();
  });
}

// ===================== TABEL MCP TOILET =====================
function renderMcpTable(){
  const container = document.getElementById('mcp-standards');
  if(!container) return;
  let rows = '';
  MCP_STANDARDS.forEach(s => {
    rows += `<tr>
      <td>${s.no}</td>
      <td>${s.area}</td>
      <td>${s.standar}</td>
      <td class="cek-col"><button type="button" class="cek-btn" data-mcp="${s.no}">B</button>
      <button type="button" class="cek-btn" data-mcp="${s.no}" style="margin-left:4px">X</button></td>
    </tr>`;
  });
  container.innerHTML = rows;

  // Interaksi tombol B/X pada tabel MCP
  container.querySelectorAll('.cek-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const siblings = container.querySelectorAll(`.cek-btn[data-mcp="${btn.dataset.mcp}"]`);
      siblings.forEach(s => s.classList.remove('active'));
      btn.classList.add('active');
    });
  });
}

async function requireRoomPassword(){
  const dialog = document.getElementById('room-password-dialog');
  const form = document.getElementById('room-password-form');
  const input = document.getElementById('room-password-input');
  const toggle = document.getElementById('room-password-toggle');
  const error = document.getElementById('room-password-error');
  const roomApp = document.querySelector('.app-shell');
  const accessKey = 'cleaning-room-password-access';
  if(!dialog || !form || !input || !toggle || !error || !roomApp){
    throw new Error('Elemen password halaman QR tidak ditemukan');
  }

  try {
    if(sessionStorage.getItem(accessKey) === 'granted'){
      roomApp.hidden = false;
      return true;
    }
  } catch(storageError) {
    console.warn('Status akses password tidak dapat dibaca:', storageError);
  }

  return new Promise(resolve => {
    dialog.addEventListener('cancel', event => event.preventDefault());
    toggle.addEventListener('click', () => {
      const showPassword = input.type === 'password';
      input.type = showPassword ? 'text' : 'password';
      toggle.textContent = showPassword ? 'Sembunyikan' : 'Tampilkan';
      toggle.setAttribute('aria-pressed', String(showPassword));
      input.focus();
    });
    input.addEventListener('input', () => {
      error.hidden = true;
    });
    form.addEventListener('submit', event => {
      event.preventDefault();
      if(input.value.trim().toLowerCase() !== 'ppsdm'){
        error.hidden = false;
        input.select();
        return;
      }

      try {
        sessionStorage.setItem(accessKey, 'granted');
      } catch(storageError) {
        console.warn('Status akses password tidak dapat disimpan:', storageError);
      }
      dialog.close();
      roomApp.hidden = false;
      resolve(true);
    });
    dialog.showModal();
  });
}

document.addEventListener('DOMContentLoaded', async ()=>{
  const page = document.body.dataset.page;
  if(page === 'index' && !(await requireRoomPassword())) return;
  await Promise.all([loadCustomRooms(), loadRemovedRoomIds()]);
  if(page==='index') createIndex();
  if(page==='room') loadRoomPage();
  if(page==='summary') loadSummaryPage();
});

