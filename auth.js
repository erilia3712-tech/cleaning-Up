(() => {
  const SUPABASE_URL = 'https://gbmvgggyvcwlglugczft.supabase.co';
  const SUPABASE_ANON_KEY = 'sb_publishable_0Kmcce09GNq6EOHEAI4yMg_279TFI19';
  const SESSION_STORAGE_KEY = 'cleaning_auth_session';
  const ROLE_EMAILS = {
    pj: 'pjppsdm@example.com',
    ob: 'obppsdm@example.com'
  };
  const isGitHubPages = window.location.hostname === 'erilia3712-tech.github.io';

  window.CLEANING_UP_SUPABASE = {url: SUPABASE_URL, anonKey: SUPABASE_ANON_KEY};
  window.CleaningUpAuth = {requireSession};

  if (document.body.dataset.page === 'login') {
    document.getElementById('login-form').addEventListener('submit', handleLogin);
  }

  async function handleLogin(event) {
    event.preventDefault();
    const errorMessage = document.getElementById('login-error');
    const submitButton = document.getElementById('login-submit');
    errorMessage.hidden = true;
    submitButton.disabled = true;

    try {
      const role = document.getElementById('login-role').value;
      const password = document.getElementById('login-password').value;
      let session;

      if (isGitHubPages) {
        const response = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
          method: 'POST',
          headers: {
            apikey: SUPABASE_ANON_KEY,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({email: ROLE_EMAILS[role], password})
        });
        const result = await readJsonResponse(response, 'Layanan login');
        if (!response.ok) {
          const message = result.code === 'invalid_credentials'
            ? 'Nama pengguna atau password salah, atau akun belum dibuat/diaktifkan di Supabase Auth.'
            : result.msg || result.message || 'Login gagal.';
          throw new Error(message);
        }

        session = {
          access_token: result.access_token,
          refresh_token: result.refresh_token,
          expires_at: Date.now() + Number(result.expires_in) * 1000
        };
        localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
      } else {
        const response = await fetch('/api/login', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({role, password})
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Login gagal.');
      }

      const requestedPath = new URLSearchParams(window.location.search).get('next');
      const defaultHome = new URL('./', window.location.href).href;
      const nextUrl = requestedPath
        ? new URL(requestedPath, window.location.origin)
        : new URL(defaultHome);
      window.location.href = nextUrl.origin === window.location.origin ? nextUrl.href : defaultHome;
    } catch (error) {
      errorMessage.textContent = error instanceof TypeError
        ? 'Layanan login tidak dapat dihubungi. Periksa koneksi internet lalu coba lagi.'
        : error.message;
      errorMessage.hidden = false;
    } finally {
      submitButton.disabled = false;
    }
  }

  async function requireSession() {
    if (!isGitHubPages) return true;

    document.body.style.visibility = 'hidden';
    let session;
    try {
      session = JSON.parse(localStorage.getItem(SESSION_STORAGE_KEY) || 'null');
    } catch {
      localStorage.removeItem(SESSION_STORAGE_KEY);
      session = null;
    }

    if (!session || !session.access_token) {
      redirectToLogin();
      return false;
    }

    try {
      if (session.expires_at <= Date.now() + 60000) {
        session = await refreshSession(session);
        localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
      }

      const response = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
        headers: {
          apikey: SUPABASE_ANON_KEY,
          Authorization: `Bearer ${session.access_token}`
        }
      });
      if (response.status === 401) {
        localStorage.removeItem(SESSION_STORAGE_KEY);
        redirectToLogin();
        return false;
      }
      if (!response.ok) throw new Error(`Verifikasi login gagal (HTTP ${response.status}).`);

      const user = await readJsonResponse(response, 'Verifikasi login');
      const email = typeof user.email === 'string' ? user.email.toLowerCase() : '';
      const role = Object.keys(ROLE_EMAILS).find(key => ROLE_EMAILS[key] === email);
      if (!role) {
        localStorage.removeItem(SESSION_STORAGE_KEY);
        redirectToLogin();
        return false;
      }

      addSessionToolbar(role);
      document.body.style.visibility = '';
      return true;
    } catch (error) {
      document.body.style.visibility = '';
      const message = document.createElement('p');
      message.className = 'login-error';
      message.setAttribute('role', 'alert');
      message.textContent = error.message || 'Tidak dapat memverifikasi login. Coba muat ulang halaman.';
      document.body.prepend(message);
      return false;
    }
  }

  async function refreshSession(session) {
    const response = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_ANON_KEY,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({refresh_token: session.refresh_token})
    });
    const result = await readJsonResponse(response, 'Perpanjangan sesi');
    if (!response.ok) {
      localStorage.removeItem(SESSION_STORAGE_KEY);
      redirectToLogin();
      throw new Error('Sesi login berakhir. Silakan masuk kembali.');
    }
    return {
      access_token: result.access_token,
      refresh_token: result.refresh_token,
      expires_at: Date.now() + Number(result.expires_in) * 1000
    };
  }

  async function readJsonResponse(response, serviceName) {
    const body = await response.text();
    if (!body.trim()) {
      throw new Error(`${serviceName} mengembalikan respons kosong (HTTP ${response.status}). Periksa koneksi dan konfigurasi Supabase.`);
    }

    try {
      return JSON.parse(body);
    } catch {
      throw new Error(`${serviceName} mengirim respons yang tidak valid (HTTP ${response.status}).`);
    }
  }

  function redirectToLogin() {
    const next = encodeURIComponent(`${window.location.pathname}${window.location.search}${window.location.hash}`);
    window.location.replace(`login.html?next=${next}`);
  }

  function addSessionToolbar(role) {
    const toolbar = document.createElement('div');
    toolbar.className = 'session-toolbar';
    toolbar.innerHTML = `<span>Masuk sebagai <strong>${role.toUpperCase()}</strong></span><button type="button">Keluar</button>`;
    toolbar.querySelector('button').addEventListener('click', () => {
      localStorage.removeItem(SESSION_STORAGE_KEY);
      window.location.href = 'login.html';
    });
    document.body.prepend(toolbar);
  }
})();
