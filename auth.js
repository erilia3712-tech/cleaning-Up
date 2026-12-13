(() => {
  const SUPABASE_URL = 'https://gbmvgggyvcwlglugczft.supabase.co';
  const SUPABASE_ANON_KEY = 'sb_publishable_0Kmcce09GNq6EOHEAI4yMg_279TFI19';
  const isLoginPage = document.body.dataset.page === 'login';

  window.CLEANING_UP_SUPABASE = {url: SUPABASE_URL, anonKey: SUPABASE_ANON_KEY};

  async function getSession() {
    try {
      const response = await fetch('/api/session', {
        credentials: 'same-origin',
        cache: 'no-store'
      });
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
      if (await getSession()) return true;
      window.location.replace('/login.html');
      return false;
    }
  };

  if (!isLoginPage) return;

  const form = document.getElementById('login-form');
  const roleInput = document.getElementById('login-role');
  const passwordInput = document.getElementById('login-password');
  const submitButton = document.getElementById('login-submit');
  const errorElement = document.getElementById('login-error');

  getSession().then(session => {
    if (session) window.location.replace('/');
  });

  form?.addEventListener('submit', async event => {
    event.preventDefault();
    errorElement.hidden = true;
    submitButton.disabled = true;

    try {
      const response = await fetch('/api/login', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          role: roleInput.value,
          password: passwordInput.value
        })
      });
      const result = await response.json();

      if (!response.ok || !result.ok) {
        throw new Error(result.error || 'Login gagal');
      }

      window.location.replace('/');
    } catch (error) {
      errorElement.textContent = error.message || 'Login gagal';
      errorElement.hidden = false;
      passwordInput.select();
    } finally {
      submitButton.disabled = false;
    }
  });
})();
