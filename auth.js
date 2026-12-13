(() => {
  const SUPABASE_URL = 'https://gbmvgggyvcwlglugczft.supabase.co';
  const SUPABASE_ANON_KEY = 'sb_publishable_0Kmcce09GNq6EOHEAI4yMg_279TFI19';
  const isLoginPage = document.body.dataset.page === 'login';
  const isGitHubPages = window.location.hostname === 'erilia3712-tech.github.io';
  const isLocalStaticServer = !window.__APP_BASE_URL__ &&
    ['localhost', '127.0.0.1'].includes(window.location.hostname);
  const API_BASE_URL = isLocalStaticServer
    ? `${window.location.protocol}//${window.location.hostname}:3000`
    : isGitHubPages
      ? `${SUPABASE_URL}/functions/v1/cleaning-auth`
      : window.location.origin;
  const usesRemoteApi = API_BASE_URL !== window.location.origin;
  const SESSION_TOKEN_KEY = 'cleaning_session_token';
  const appBaseUrl = isGitHubPages
    ? `${window.location.origin}/cleaning-Up/`
    : `${window.location.origin}/`;

  window.CLEANING_UP_SUPABASE = {url: SUPABASE_URL, anonKey: SUPABASE_ANON_KEY};

  function getAppUrl(path = '') {
    return new URL(path, appBaseUrl).toString();
  }

  const originalFetch = window.fetch.bind(window);
  window.fetch = (input, options = {}) => {
    const inputUrl = input instanceof Request ? input.url : String(input);
    const requestUrl = new URL(inputUrl, window.location.href);
    if (requestUrl.origin !== window.location.origin || !requestUrl.pathname.startsWith('/api/')) {
      return originalFetch(input, options);
    }

    const headers = new Headers(options.headers || (input instanceof Request ? input.headers : undefined));
    const token = localStorage.getItem(SESSION_TOKEN_KEY);
    if (token) headers.set('Authorization', `Bearer ${token}`);

    let targetUrl = `${API_BASE_URL}${requestUrl.pathname}${requestUrl.search}`;
    if (isGitHubPages) {
      targetUrl = `${API_BASE_URL}?path=${encodeURIComponent(requestUrl.pathname)}`;
      headers.set('apikey', SUPABASE_ANON_KEY);
    }
    const credentials = API_BASE_URL === window.location.origin ? 'same-origin' : 'omit';
    const responsePromise = originalFetch(targetUrl, {...options, headers, credentials});
    if (requestUrl.pathname === '/api/logout') {
      return responsePromise.then(response => {
        if (response.ok) localStorage.removeItem(SESSION_TOKEN_KEY);
        return response;
      });
    }
    return responsePromise;
  };

  async function getSession() {
    try {
      const response = await fetch('/api/session', {cache: 'no-store'});
      if (!response.ok) return null;
      const result = await response.json();
      return result.ok ? result : null;
    } catch {
      return null;
    }
  }

  window.CleaningUpAuth = {
    requireSession: async () => {
      if (isLoginPage) return true;
      const session = await getSession();
      if (session) {
        if (usesRemoteApi) addRemoteSessionToolbar(session);
        return true;
      }
      window.location.replace(getAppUrl('login.html'));
      return false;
    }
  };

  function bindLogoutButton(button) {
    if (!button || button.dataset.authBound === 'true') return;
    button.dataset.authBound = 'true';
    button.textContent = 'Keluar / Ganti akun';

    const message = document.createElement('span');
    message.className = 'session-error';
    message.setAttribute('role', 'alert');
    message.hidden = true;
    button.parentElement.appendChild(message);

    button.addEventListener('click', async () => {
      button.disabled = true;
      message.hidden = true;

      try {
        const response = await fetch('/api/logout', {method: 'POST'});
        if (!response.ok) throw new Error(`Keluar gagal (HTTP ${response.status}). Coba lagi.`);
        localStorage.removeItem(SESSION_TOKEN_KEY);
        window.location.replace(getAppUrl('login.html'));
      } catch (error) {
        message.textContent = error.message || 'Tidak bisa keluar. Coba lagi.';
        message.hidden = false;
        button.disabled = false;
      }
    });
  }

  function addRemoteSessionToolbar(session) {
    if (document.getElementById('logout-btn')) return;

    const toolbar = document.createElement('div');
    toolbar.className = 'session-toolbar';
    const label = document.createElement('span');
    label.textContent = 'Sedang masuk sebagai ';
    const role = document.createElement('strong');
    role.textContent = session.role.toUpperCase();
    label.appendChild(role);

    const logoutButton = document.createElement('button');
    logoutButton.type = 'button';
    logoutButton.id = 'logout-btn';
    logoutButton.textContent = 'Keluar / Ganti akun';

    toolbar.append(label, logoutButton);
    document.body.prepend(toolbar);
    bindLogoutButton(logoutButton);
  }

  bindLogoutButton(document.getElementById('logout-btn'));

  if (!isLoginPage) return;

  const form = document.getElementById('login-form');
  const roleInput = document.getElementById('login-role');
  const passwordInput = document.getElementById('login-password');
  const submitButton = document.getElementById('login-submit');
  const errorElement = document.getElementById('login-error');

  getSession().then(session => {
    if (session) window.location.replace(getAppUrl());
  });

  form?.addEventListener('submit', async event => {
    event.preventDefault();
    errorElement.hidden = true;
    submitButton.disabled = true;

    try {
      const response = await fetch('/api/login', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          role: roleInput.value,
          password: passwordInput.value
        })
      });
      if (response.status === 405) {
        throw new Error('Layanan login online belum tersedia. Hubungi pengelola aplikasi.');
      }

      const responseBody = await response.text();
      let result;
      try {
        result = JSON.parse(responseBody);
      } catch {
        const status = `HTTP ${response.status}`;
        throw new Error(responseBody
          ? `Respons server login tidak valid (${status}). Muat ulang halaman dan coba lagi.`
          : `Server login mengirim respons kosong (${status}). Pastikan server aplikasi aktif, lalu muat ulang halaman.`);
      }

      if (!response.ok || !result.ok) {
        throw new Error(result.error || 'Login gagal');
      }

      if (usesRemoteApi) {
        if (!result.token) throw new Error('Server login belum mengirimkan sesi. Coba lagi.');
        localStorage.setItem(SESSION_TOKEN_KEY, result.token);
      }
      window.location.replace(getAppUrl());
    } catch (error) {
      errorElement.textContent = error instanceof TypeError && isGitHubPages
        ? 'Layanan login online belum tersambung. Coba lagi nanti atau hubungi pengelola aplikasi.'
        : error.message || 'Login gagal';
      errorElement.hidden = false;
      passwordInput.select();
    } finally {
      submitButton.disabled = false;
    }
  });
})();
