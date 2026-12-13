const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');

const host = '0.0.0.0';
const port = process.env.PORT || 3000;
const rootDir = __dirname;
const dataFile = path.join(rootDir, 'cleaning-data.json');
const roomsFile = path.join(rootDir, 'cleaning-rooms.json');
const sessionDurationMs = 8 * 60 * 60 * 1000;
const sessionCookieName = 'cleaning_session';
const isProduction = process.env.NODE_ENV === 'production';
const users = {
  pj: process.env.PJ_PASSWORD || (isProduction ? '' : 'ppsdm'),
  ob: process.env.OB_PASSWORD || (isProduction ? '' : 'bnn')
};
if (isProduction && (!users.pj || !users.ob)) {
  throw new Error('Set PJ_PASSWORD and OB_PASSWORD in the production environment.');
}
const sessions = new Map();

const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8'
};

function safePath(urlPath) {
  const decoded = decodeURIComponent(urlPath);
  const normalized = path.normalize(decoded).replace(/^\.+/, '');
  return path.join(rootDir, normalized === '/' ? 'index.html' : normalized);
}

function getLocalIpAddress() {
  const interfaces = os.networkInterfaces();
  const candidates = [];

  Object.values(interfaces).forEach(items => {
    items?.forEach(item => {
      if (item.family === 'IPv4' && !item.internal && !item.address.startsWith('169.254.')) {
        candidates.push(item.address);
      }
    });
  });

  return candidates[0] || '127.0.0.1';
}

function getRequestBaseUrl(req) {
  const forwardedHost = (req.headers['x-forwarded-host'] || '').split(',')[0].trim();
  const requestHost = forwardedHost || req.headers.host || `${host}:${port}`;
  const forwardedProtocol = (req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
  const protocol = forwardedProtocol === 'https' || req.socket.encrypted ? 'https' : 'http';

  try {
    const requestUrl = new URL(`${protocol}://${requestHost}`);
    const hostname = requestUrl.hostname.replace(/^\[|\]$/g, '').toLowerCase();
    if (['localhost', '127.0.0.1', '0.0.0.0', '::1'].includes(hostname)) {
      return `http://${getLocalIpAddress()}:${port}`;
    }
    return requestUrl.origin;
  } catch {
    return `http://${getLocalIpAddress()}:${port}`;
  }
}

function injectBaseUrl(html, req) {
  const baseUrl = getRequestBaseUrl(req);
  return html.replace('</head>', `<script>window.__APP_BASE_URL__ = ${JSON.stringify(baseUrl)};</script></head>`);
}

function injectSessionControls(html, role) {
  if (!role) return html;

  const controls = `<div class="session-toolbar"><span>Sedang masuk sebagai <strong>${role.toUpperCase()}</strong></span><button type="button" id="logout-btn">Keluar / Ganti akun</button></div>`;

  return html.replace(/(<body\b[^>]*>)/i, `$1${controls}`);
}

function getCookies(req) {
  return Object.fromEntries((req.headers.cookie || '').split(';').map(cookie => {
    const separator = cookie.indexOf('=');
    if (separator < 0) return ['', ''];
    return [cookie.slice(0, separator).trim(), cookie.slice(separator + 1).trim()];
  }).filter(([name]) => name));
}

function getSession(req) {
  const bearer = (req.headers.authorization || '').match(/^Bearer\s+([a-f0-9]+)$/i);
  const token = bearer ? bearer[1] : getCookies(req)[sessionCookieName];
  if (!token) return null;

  const session = sessions.get(token);
  if (!session) return null;
  if (session.expiresAt <= Date.now()) {
    sessions.delete(token);
    return null;
  }
  return session;
}

function setSessionCookie(res, req, token, maxAge) {
  const secure = req.socket.encrypted || process.env.COOKIE_SECURE === 'true' ? '; Secure' : '';
  res.setHeader('Set-Cookie', `${sessionCookieName}=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAge}${secure}`);
}

function readRequestBody(req, res, callback, maxLength = 8192) {
  let body = '';
  let tooLarge = false;
  req.on('data', chunk => {
    if (tooLarge) return;
    body += chunk;
    if (body.length > maxLength) {
      tooLarge = true;
      sendJson(res, 413, {error: 'Permintaan terlalu besar'});
    }
  });
  req.on('end', () => {
    if (!tooLarge) callback(body);
  });
}

function handleAuthApi(req, res, requestUrl) {
  if (requestUrl.pathname === '/api/session' && req.method === 'GET') {
    const session = getSession(req);
    sendJson(res, session ? 200 : 401, session ? {ok: true, role: session.role} : {ok: false});
    return true;
  }

  if (requestUrl.pathname === '/api/login' && req.method === 'POST') {
    readRequestBody(req, res, body => {
      let payload;
      try {
        payload = JSON.parse(body || '{}');
      } catch {
        sendJson(res, 400, {error: 'Data login tidak valid'});
        return;
      }

      const role = typeof payload.role === 'string' ? payload.role.toLowerCase() : '';
      const password = typeof payload.password === 'string' ? payload.password : '';
      const expectedPassword = users[role];
      if (!expectedPassword) {
        sendJson(res, 401, {error: 'Nama pengguna atau password salah'});
        return;
      }

      const providedHash = crypto.createHash('sha256').update(password).digest();
      const expectedHash = crypto.createHash('sha256').update(expectedPassword).digest();
      if (!crypto.timingSafeEqual(providedHash, expectedHash)) {
        sendJson(res, 401, {error: 'Nama pengguna atau password salah'});
        return;
      }

      const now = Date.now();
      sessions.forEach((session, token) => {
        if (session.expiresAt <= now) sessions.delete(token);
      });
      const token = crypto.randomBytes(32).toString('hex');
      sessions.set(token, {role, expiresAt: now + sessionDurationMs});
      setSessionCookie(res, req, token, sessionDurationMs / 1000);
      sendJson(res, 200, {ok: true, role, token});
    });
    return true;
  }

  if (requestUrl.pathname === '/api/logout' && req.method === 'POST') {
    const bearer = (req.headers.authorization || '').match(/^Bearer\s+([a-f0-9]+)$/i);
    const token = bearer ? bearer[1] : getCookies(req)[sessionCookieName];
    if (token) sessions.delete(token);
    setSessionCookie(res, req, '', 0);
    sendJson(res, 200, {ok: true});
    return true;
  }

  return false;
}

function readSharedData() {
  try {
    return JSON.parse(fs.readFileSync(dataFile, 'utf8')) || {};
  } catch {
    return {};
  }
}

function writeSharedData(data) {
  fs.writeFileSync(dataFile, JSON.stringify(data, null, 2), 'utf8');
}

function readCustomRooms() {
  try {
    const rooms = JSON.parse(fs.readFileSync(roomsFile, 'utf8'));
    return Array.isArray(rooms) ? rooms : [];
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
}

function handleRoomsApi(req, res, requestUrl) {
  if (requestUrl.pathname !== '/api/rooms') return false;

  if (req.method === 'GET') {
    try {
      sendJson(res, 200, readCustomRooms());
    } catch (error) {
      console.error('Gagal membaca daftar ruangan:', error);
      sendJson(res, 500, {error: 'Daftar ruangan tidak dapat dimuat'});
    }
    return true;
  }

  if (req.method === 'POST' || req.method === 'PUT') {
    readRequestBody(req, res, body => {
      let rooms;
      try {
        rooms = JSON.parse(body || '[]');
      } catch {
        sendJson(res, 400, {error: 'Data ruangan tidak valid'});
        return;
      }

      const validFloors = ['Lantai Bawah', 'Lantai Atas'];
      const validRooms = Array.isArray(rooms) && rooms.length <= 100 && rooms.every(room =>
        room &&
        typeof room.id === 'string' &&
        /^[a-z0-9-]+$/i.test(room.id) &&
        typeof room.name === 'string' &&
        room.name.trim().length > 0 &&
        room.name.length <= 100 &&
        validFloors.includes(room.floor) &&
        (room.type === 'room' || room.type === 'toilet') &&
        (room.type !== 'toilet' || room.gender === 'cewe' || room.gender === 'cowo')
      );

      if (!validRooms || new Set(rooms.map(room => room.id)).size !== rooms.length) {
        sendJson(res, 400, {error: 'Data ruangan tidak valid'});
        return;
      }

      try {
        fs.writeFileSync(roomsFile, JSON.stringify(rooms, null, 2), 'utf8');
        sendJson(res, 200, {ok: true});
      } catch (error) {
        console.error('Gagal menyimpan daftar ruangan:', error);
        sendJson(res, 500, {error: 'Daftar ruangan tidak dapat disimpan'});
      }
    }, 65536);
    return true;
  }

  sendJson(res, 405, {error: 'Method tidak didukung'});
  return true;
}

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff'
  });
  res.end(JSON.stringify(payload));
}

function handleDataApi(req, res, requestUrl) {
  const match = requestUrl.pathname.match(/^\/api\/data\/([a-z0-9-]+)$/i);
  if (!match) return false;

  const roomId = match[1];
  if (req.method === 'GET') {
    sendJson(res, 200, readSharedData()[roomId] || {});
    return true;
  }

  if (req.method === 'PUT') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      try {
        const parsed = JSON.parse(body || '{}');
        const allData = readSharedData();
        allData[roomId] = parsed && typeof parsed === 'object' ? parsed : {};
        writeSharedData(allData);
        sendJson(res, 200, {ok: true});
      } catch {
        sendJson(res, 400, {ok: false, error: 'Data tidak valid'});
      }
    });
    return true;
  }

  sendJson(res, 405, {error: 'Method tidak didukung'});
  return true;
}

function sendFile(res, filePath, role, req) {
  const ext = path.extname(filePath).toLowerCase();
  const contentType = mimeTypes[ext] || 'application/octet-stream';
  if (role) res.setHeader('Cache-Control', 'no-store');

  if (ext === '.html') {
    fs.readFile(filePath, 'utf8', (err, html) => {
      if (err) {
        res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Internal Server Error');
        return;
      }
      res.writeHead(200, { 'Content-Type': contentType });
      res.end(injectSessionControls(injectBaseUrl(html, req), role));
    });
    return;
  }

  res.writeHead(200, { 'Content-Type': contentType });
  fs.createReadStream(filePath).pipe(res);
}

const server = http.createServer((req, res) => {
  const requestUrl = new URL(req.url, `http://${req.headers.host || `${host}:${port}`}`);
  const isApiRequest = requestUrl.pathname.startsWith('/api/');
  const allowedOrigins = new Set((process.env.PUBLIC_APP_ORIGIN || '')
    .split(',')
    .map(origin => origin.trim())
    .filter(Boolean));
  if (!isProduction) {
    allowedOrigins.add('http://localhost:5500');
    allowedOrigins.add('http://127.0.0.1:5500');
  }
  const requestOrigin = req.headers.origin;
  const hasAllowedOrigin = Boolean(requestOrigin && allowedOrigins.has(requestOrigin));

  if (isApiRequest && hasAllowedOrigin) {
    res.setHeader('Access-Control-Allow-Origin', requestOrigin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  }

  if (isApiRequest && req.method === 'OPTIONS') {
    if (!hasAllowedOrigin) {
      sendJson(res, 403, {error: 'Origin tidak diizinkan'});
      return;
    }
    res.writeHead(204);
    res.end();
    return;
  }

  if (handleAuthApi(req, res, requestUrl)) return;

  if (requestUrl.pathname === '/login.html') {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, {'Content-Type': 'text/plain; charset=utf-8'});
      res.end('Method Not Allowed');
      return;
    }
    const session = getSession(req);
    sendFile(res, path.join(rootDir, 'login.html'), session?.role || null, req);
    return;
  }

  const session = getSession(req);
  if ((requestUrl.pathname === '/api/rooms' || requestUrl.pathname.startsWith('/api/data/')) && !session) {
    sendJson(res, 401, {error: 'Sesi login diperlukan'});
    return;
  }

  if (requestUrl.pathname === '/' || requestUrl.pathname === '/index.html') {
    if (!session) {
      res.writeHead(302, {Location: '/login.html'});
      res.end();
      return;
    }
  }

  const protectedPages = ['/room.html', '/summary.html'];
  if (protectedPages.includes(requestUrl.pathname) && !session) {
    res.writeHead(302, {Location: '/login.html'});
    res.end();
    return;
  }

  if (requestUrl.pathname === '/styles.css' && (req.method === 'GET' || req.method === 'HEAD')) {
    sendFile(res, path.join(rootDir, 'styles.css'));
    return;
  }

  if (handleRoomsApi(req, res, requestUrl)) return;
  if (handleDataApi(req, res, requestUrl)) return;

  let filePath = safePath(requestUrl.pathname);

  if (!filePath.startsWith(rootDir)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      if (requestUrl.pathname === '/' || requestUrl.pathname === '/index.html') {
        filePath = path.join(rootDir, 'index.html');
      } else if (requestUrl.pathname.startsWith('/')) {
        const fallback = path.join(rootDir, 'index.html');
        fs.stat(fallback, (fallbackErr) => {
          if (!fallbackErr) {
            sendFile(res, fallback, session?.role || null, req);
            return;
          }
          res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
          res.end('Not Found');
        });
        return;
      }
    }

    sendFile(res, filePath, session?.role || null, req);
  });
});

server.listen(port, host, () => {
  console.log(`Server berjalan di http://${getLocalIpAddress()}:${port}`);
});
