/**
 * JPass Studio - local database client.
 *
 * Thin wrapper around the Python API in server.py. When index.html is opened
 * directly from disk (file://), the API is unavailable and every method
 * resolves to an empty result so the analyzer keeps working offline.
 */
(function () {
  'use strict';

  const isFile = window.location.protocol === 'file:';
  const base = isFile ? '' : `${window.location.protocol}//${window.location.host}`;

  async function request(method, path, body) {
    if (isFile) {
      throw new Error('Local database API is not available from file:// — run run.py instead.');
    }
    const options = { method, headers: { 'Accept': 'application/json' } };
    if (body !== undefined) {
      options.headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify(body);
    }
    const response = await fetch(`${base}${path}`, options);
    let data;
    try {
      data = await response.json();
    } catch (err) {
      throw new Error(`Invalid response from local database (${response.status})`);
    }
    if (!response.ok || data.ok === false) {
      throw new Error(data.error || `Local database request failed (${response.status})`);
    }
    return data;
  }

  window.JPassDB = {
    available: !isFile,

    health: () => request('GET', '/api/health'),
    stats: async () => (await request('GET', '/api/stats')).stats,

    getDictionary: async () => {
      const data = await request('GET', '/api/dictionary');
      return {
        breachedPasswords: data.breached_passwords || [],
        keyboardSequences: data.keyboard_sequences || [],
      };
    },
    addDictionaryEntry: (kind, value) =>
      request('POST', '/api/dictionary', { kind, value }),

    saveAnalysis: (record) => request('POST', '/api/analysis', record),
    getHistory: async (limit = 50) =>
      (await request('GET', `/api/analysis?limit=${limit}`)).items || [],
    deleteAnalysis: (id) =>
      request('DELETE', id ? `/api/analysis?id=${id}` : '/api/analysis'),

    getVaultMeta: async () => (await request('GET', '/api/vault/meta')).meta,
    initVault: (meta) => request('POST', '/api/vault/meta', meta),
    getVaultItems: async () => (await request('GET', '/api/vault/items')).items || [],
    saveVaultItem: (item) => request('POST', '/api/vault/items', item),
    deleteVaultItem: (id) =>
      request('DELETE', id ? `/api/vault/items?id=${id}` : '/api/vault/items'),
  };
})();
