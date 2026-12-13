const SESSION_DURATION_MS = 8 * 60 * 60 * 1000;
const SESSION_TABLE_URL = `${Deno.env.get('SUPABASE_URL')}/rest/v1/cleaning_sessions`;
const ALLOWED_ORIGIN = Deno.env.get('APP_ORIGIN') || 'https://erilia3712-tech.github.io';

function getCorsHeaders(origin: string) {
  if (origin !== ALLOWED_ORIGIN) return null;
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Headers': 'authorization, apikey, content-type',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin'
  };
}

function sendJson(status: number, body: Record<string, unknown>, corsHeaders: Record<string, string>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {...corsHeaders, 'Content-Type': 'application/json; charset=utf-8'}
  });
}

function bytesToHex(bytes: Uint8Array) {
  return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
}

async function hashToken(token: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return bytesToHex(new Uint8Array(digest));
}

async function matchesPassword(candidate: string, expected: string) {
  const [candidateHash, expectedHash] = await Promise.all([
    crypto.subtle.digest('SHA-256', new TextEncoder().encode(candidate)),
    crypto.subtle.digest('SHA-256', new TextEncoder().encode(expected))
  ]);
  const left = new Uint8Array(candidateHash);
  const right = new Uint8Array(expectedHash);
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) {
    difference |= left[index] ^ right[index];
  }
  return difference === 0;
}

function getServiceHeaders() {
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!serviceKey) throw new Error('Supabase service role key is not configured.');
  return {
    apikey: serviceKey,
    Authorization: `Bearer ${serviceKey}`,
    'Content-Type': 'application/json'
  };
}

async function requestSessionStore(path: string, options: RequestInit = {}) {
  let response: Response;
  try {
    const headers = new Headers(getServiceHeaders());
    new Headers(options.headers).forEach((value, name) => headers.set(name, value));
    response = await fetch(`${SESSION_TABLE_URL}${path}`, {
      ...options,
      headers
    });
  } catch (error) {
    console.error('Session store request failed.', error);
    throw new Error('Session store is unavailable.');
  }
  if (!response.ok) {
    console.error(`Session store returned HTTP ${response.status}.`);
    throw new Error('Session store request failed.');
  }
  return response;
}

async function createSession(role: string) {
  const token = bytesToHex(crypto.getRandomValues(new Uint8Array(32)));
  const expiresAt = new Date(Date.now() + SESSION_DURATION_MS);
  const tokenHash = await hashToken(token);
  await requestSessionStore('', {
    method: 'POST',
    headers: {'Prefer': 'return=minimal'},
    body: JSON.stringify({
      token_hash: tokenHash,
      user_role: role,
      expires_at: expiresAt.toISOString()
    })
  });
  return {token, expiresAt};
}

async function getSession(token: string) {
  if (!/^[a-f0-9]{64}$/i.test(token)) return null;
  const tokenHash = await hashToken(token);
  const query = new URLSearchParams({
    select: 'user_role,expires_at',
    token_hash: `eq.${tokenHash}`,
    limit: '1'
  });
  const response = await requestSessionStore(`?${query}`);
  const sessions = await response.json();
  const session = sessions[0];
  if (!session) return null;
  if (Date.parse(session.expires_at) <= Date.now()) {
    await deleteSession(tokenHash);
    return null;
  }
  return {role: session.user_role};
}

async function deleteSession(tokenHash: string) {
  const query = new URLSearchParams({token_hash: `eq.${tokenHash}`});
  await requestSessionStore(`?${query}`, {method: 'DELETE'});
}

function getBearerToken(request: Request) {
  return request.headers.get('Authorization')?.match(/^Bearer\s+([a-f0-9]{64})$/i)?.[1] || null;
}

Deno.serve(async request => {
  const origin = request.headers.get('Origin') || '';
  const corsHeaders = getCorsHeaders(origin);
  if (!corsHeaders) return new Response('Origin not allowed', {status: 403});
  if (request.method === 'OPTIONS') return new Response(null, {status: 204, headers: corsHeaders});

  const path = new URL(request.url).searchParams.get('path');
  try {
    if (path === '/api/login' && request.method === 'POST') {
      const pjPassword = Deno.env.get('PJ_PASSWORD');
      const obPassword = Deno.env.get('OB_PASSWORD');
      if (!pjPassword || !obPassword) {
        return sendJson(503, {error: 'Login belum dikonfigurasi di server.'}, corsHeaders);
      }

      let body: {role?: unknown; password?: unknown};
      try {
        body = await request.json();
      } catch {
        return sendJson(400, {error: 'Format permintaan login tidak valid.'}, corsHeaders);
      }
      if (!body || typeof body !== 'object' ||
          (body.role !== 'pj' && body.role !== 'ob') ||
          typeof body.password !== 'string') {
        return sendJson(400, {error: 'Nama pengguna atau password tidak valid.'}, corsHeaders);
      }
      const expectedPassword = body.role === 'pj' ? pjPassword : obPassword;
      if (!await matchesPassword(body.password, expectedPassword)) {
        return sendJson(401, {error: 'Nama pengguna atau password salah.'}, corsHeaders);
      }

      const session = await createSession(body.role);
      return sendJson(200, {ok: true, role: body.role, token: session.token}, corsHeaders);
    }

    if (path === '/api/session' && request.method === 'GET') {
      const token = getBearerToken(request);
      const session = token ? await getSession(token) : null;
      if (!session) return sendJson(401, {error: 'Sesi login diperlukan.'}, corsHeaders);
      return sendJson(200, {ok: true, ...session}, corsHeaders);
    }

    if (path === '/api/logout' && request.method === 'POST') {
      const token = getBearerToken(request);
      if (token) await deleteSession(await hashToken(token));
      return sendJson(200, {ok: true}, corsHeaders);
    }

    return sendJson(404, {error: 'Endpoint login tidak ditemukan.'}, corsHeaders);
  } catch (error) {
    console.error('Cleaning Up authentication request failed.', error);
    return sendJson(503, {error: 'Layanan login sedang bermasalah. Coba lagi nanti.'}, corsHeaders);
  }
});
