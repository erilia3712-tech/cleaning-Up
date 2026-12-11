(() => {
  const SUPABASE_URL = 'https://gbmvgggyvcwlglugczft.supabase.co';
  const SUPABASE_ANON_KEY = 'sb_publishable_0Kmcce09GNq6EOHEAI4yMg_279TFI19';

  window.CLEANING_UP_SUPABASE = {url: SUPABASE_URL, anonKey: SUPABASE_ANON_KEY};
  window.CleaningUpAuth = {requireSession: async () => true};

  if (document.body.dataset.page === 'login') {
    window.location.replace('./');
  }
})();
