// api-config.js - Links admin terminal to the backend server (same-origin by default, or custom ?api= / saved URL)
(function () {
  try {
    const params = new URLSearchParams(window.location.search);
    const apiParam = params.get('api');
    if (apiParam !== null) {
      const cleaned = apiParam.trim().replace(/\/+$/, '');
      if (cleaned) localStorage.setItem('fc_api_base', cleaned);
      else localStorage.removeItem('fc_api_base');
    }
  } catch (e) {}

  function getApiBase() {
    if (typeof window.APP_API_BASE === 'string' && window.APP_API_BASE.trim()) {
      return window.APP_API_BASE.trim().replace(/\/+$/, '');
    }
    try {
      const stored = localStorage.getItem('fc_api_base');
      if (stored && stored.trim()) return stored.trim().replace(/\/+$/, '');
    } catch (e) {}
    return '';
  }

  window.getApiBase = getApiBase;
  window.setApiBase = function (url) {
    const cleaned = (url || '').trim().replace(/\/+$/, '');
    if (cleaned) localStorage.setItem('fc_api_base', cleaned);
    else localStorage.removeItem('fc_api_base');
  };
  window.apiUrl = function (path) {
    const base = getApiBase();
    if (!path) return base;
    if (/^https?:\/\//i.test(path)) return path;
    return base ? `${base}${path.startsWith('/') ? path : '/' + path}` : path;
  };

  const nativeFetch = window.fetch.bind(window);
  window.fetch = function (input, init) {
    if (typeof input === 'string' && input.startsWith('/api/')) {
      return nativeFetch(window.apiUrl(input), init);
    }
    return nativeFetch(input, init);
  };
})();
