/* 시험용 가짜 Supabase: 메모리에만 둔다. window.__FAKE_DB = { kind: { id: data } } 로 미리 채울 수 있다.
 * select('id,updated_at,name:data->name') 처럼 고른 칸만 달라고 하면 그 칸만 돌려준다(진짜와 같이). 그림 저장소는 window.__FAKE_FILES 에 blob 으로 */
(function () {
  var store = window.__FAKE_DB || (window.__FAKE_DB = {});
  var files = window.__FAKE_FILES || (window.__FAKE_FILES = {});
  window.__FAKE_READS = window.__FAKE_READS || [];
  function builder() {
    var q = { op: 'select', filters: {}, ids: null, cols: 'id,data,updated_at', row: null, single: false };
    var api = {
      select: function (c) { if (c) q.cols = c; return api; },
      order: function () { return api; },
      limit: function () { return api; },
      eq: function (k, v) { q.filters[k] = v; return api; },
      in: function (k, v) { q.ids = v; return api; },
      upsert: function (row) { q.op = 'upsert'; q.row = row; return api; },
      delete: function () { q.op = 'delete'; return api; },
      maybeSingle: function () { q.single = true; return api; },
      then: function (ok, no) { return Promise.resolve(run(q)).then(ok, no); },
    };
    return api;
  }
  function shape(id, data, cols) {
    var out = {};
    cols.split(',').forEach(function (c) {
      var m = /^(\w+):data->(\w+)$/.exec(c);
      if (m) out[m[1]] = data[m[2]] === undefined ? null : JSON.parse(JSON.stringify(data[m[2]]));
      else if (c === 'id') out.id = id;
      else if (c === 'data') out.data = JSON.parse(JSON.stringify(data));
      else if (c === 'updated_at') out.updated_at = '';
    });
    return out;
  }
  function run(q) {
    if (q.op === 'upsert') {
      (store[q.row.kind] = store[q.row.kind] || {})[q.row.id] = JSON.parse(JSON.stringify(q.row.data));
      return { error: null };
    }
    var kind = store[q.filters.kind] || {};
    if (q.op === 'delete') { delete kind[q.filters.id]; return { error: null }; }
    var rows = Object.keys(kind).filter(function (id) { return (!q.filters.id || q.filters.id === id) && (!q.ids || q.ids.indexOf(id) >= 0) && (!q.filters['data->>ownerHash'] || kind[id].ownerHash === q.filters['data->>ownerHash']); })
      .map(function (id) { return shape(id, kind[id], q.cols); });
    window.__FAKE_READS.push({ kind: q.filters.kind, cols: q.cols, bytes: JSON.stringify(rows).length });
    return { error: null, data: q.single ? rows[0] || null : rows };
  }
  var storage = {
    from: function () {
      return {
        upload: function (key, blob) { files[key] = blob; return Promise.resolve({ error: null }); },
        getPublicUrl: function (key) { return { data: { publicUrl: URL.createObjectURL(files[key]) + '#' + key } }; },
      };
    },
  };
  window.supabase = { createClient: function () { return { from: builder, storage: storage }; } };
})();
