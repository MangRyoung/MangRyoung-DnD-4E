/* 시험용 가짜 Supabase: 메모리에만 둔다. window.__FAKE_DB = { kind: { id: data } } 로 미리 채울 수 있다. */
(function () {
  var store = window.__FAKE_DB || (window.__FAKE_DB = {});
  function builder() {
    var q = { op: 'select', filters: {}, row: null, single: false };
    var api = {
      select: function () { return api; },
      order: function () { return api; },
      limit: function () { return api; },
      eq: function (k, v) { q.filters[k] = v; return api; },
      upsert: function (row) { q.op = 'upsert'; q.row = row; return api; },
      delete: function () { q.op = 'delete'; return api; },
      maybeSingle: function () { q.single = true; return api; },
      then: function (ok, no) { return Promise.resolve(run(q)).then(ok, no); },
    };
    return api;
  }
  function run(q) {
    if (q.op === 'upsert') {
      (store[q.row.kind] = store[q.row.kind] || {})[q.row.id] = JSON.parse(JSON.stringify(q.row.data));
      return { error: null };
    }
    var kind = store[q.filters.kind] || {};
    if (q.op === 'delete') { delete kind[q.filters.id]; return { error: null }; }
    var rows = Object.keys(kind).filter(function (id) { return (!q.filters.id || q.filters.id === id) && (!q.filters['data->>ownerHash'] || kind[id].ownerHash === q.filters['data->>ownerHash']); })
      .map(function (id) { return { id: id, data: JSON.parse(JSON.stringify(kind[id])), updated_at: '' }; });
    return { error: null, data: q.single ? rows[0] || null : rows };
  }
  window.supabase = { createClient: function () { return { from: builder }; } };
})();
