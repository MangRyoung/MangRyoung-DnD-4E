/* 시트 공유: Supabase docs 표(kind, id, data)에 캐릭터 한 명 = 문서 하나.
 * 문서에는 고른 것의 id · 이름과 계산된 수치만 들어간다(룰 본문은 넣지 않는다). */
(function () {
  'use strict';
  var cfg = window.D4E_CONFIG || {},
    client = null;
  function cl() {
    if (client) return client;
    if (!cfg.supabaseUrl || !cfg.supabaseKey || !window.supabase) return null;
    /* 12-29 망령 「오히려 DB가 관리 더 중요해」: 저장 요청에 로그인 표를 붙인다 — docs 는 로그인한 계정만 고칠 수 있다(웹툴 js/dcauth.js) */
    client = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey, { global: window.OM_DC ? { fetch: window.OM_DC.fetch } : {} });
    return client;
  }
  /* 12-19 망령 「supa 용량 문제도 검토」: 무료 요금제는 내려받기가 한 달 5GB. 시트 문서에는 그림(토큰 · 초상 · 스탠딩 · 컷신)이 통째로 들어 있어,
     목록에는 fields(data 안의 열쇠들)만 받아 { id, updated_at, data: {열쇠: 값} } 꼴로 맞춘다. fields 가 없으면 문서 전체 */
  function columns(fields) {
    if (!fields) return 'id,data,updated_at';
    return (
      'id,updated_at,' +
      fields
        .map(function (f) {
          return f + ':data->' + f;
        })
        .join(',')
    );
  }
  function unpack(row, fields) {
    if (!row || !fields) return row;
    var d = {};
    fields.forEach(function (f) {
      if (row[f] != null) d[f] = row[f];
    });
    return { id: row.id, updated_at: row.updated_at, data: d, lite: true };
  }
  /* ownerHash 를 주면 그 서명의 시트만 가져온다(내 시트 맞추기용 — 남의 초상까지 내려받지 않게) */
  async function list(kind, ownerHash, fields) {
    var c = cl();
    if (!c) throw new Error('공유 DB 설정이 없어요.');
    var q = c
      .from(cfg.table)
      .select(columns(fields))
      .eq('kind', kind || cfg.kind);
    if (ownerHash) q = q.eq('data->>ownerHash', ownerHash);
    var r = await q.order('updated_at', { ascending: false }).limit(2000);
    if (r.error) throw new Error(r.error.message);
    return (r.data || []).map(function (row) {
      return unpack(row, fields);
    });
  }
  /* 고른 문서들만 통째로 */
  async function getMany(ids, kind) {
    var c = cl();
    if (!c) throw new Error('공유 DB 설정이 없어요.');
    if (!ids.length) return [];
    var r = await c
      .from(cfg.table)
      .select(columns())
      .eq('kind', kind || cfg.kind)
      .in('id', ids);
    if (r.error) throw new Error(r.error.message);
    return r.data || [];
  }
  /* 세션 노트의 액자 안에서 저장 · 삭제하면 노트에 알린다(노트가 카드를 다시 읽게) */
  function tellNotes(what, kind, id) {
    if (window.parent === window) return;
    window.parent.postMessage({ d4e: what, kind: kind || cfg.kind, id: id }, location.origin);
  }
  async function put(id, data, kind) {
    var c = cl();
    if (!c) throw new Error('공유 DB 설정이 없어요.');
    var r = await c.from(cfg.table).upsert({ kind: kind || cfg.kind, id: id, data: data }, { onConflict: 'kind,id' });
    if (r.error) throw new Error(r.error.message);
    tellNotes('saved', kind, id);
  }
  async function del(id, kind) {
    var c = cl();
    if (!c) throw new Error('공유 DB 설정이 없어요.');
    var r = await c
      .from(cfg.table)
      .delete()
      .eq('kind', kind || cfg.kind)
      .eq('id', id);
    if (r.error) throw new Error(r.error.message);
    tellNotes('deleted', kind, id);
  }
  async function get(id, kind, fields) {
    var c = cl();
    if (!c) throw new Error('공유 DB 설정이 없어요.');
    var r = await c
      .from(cfg.table)
      .select(columns(fields))
      .eq('kind', kind || cfg.kind)
      .eq('id', id)
      .maybeSingle();
    if (r.error) throw new Error(r.error.message);
    return unpack(r.data, fields);
  }
  /* 그림 저장소(노트 · 웹툴과 같이 쓰는 공개 버킷 oremas — anon 은 새 이름으로 올리기만). 돌려주는 것은 공개 주소. jpg(맵툴용 아르마 그림)는 .jpg 로 */
  async function upload(path, blob) {
    var c = cl();
    if (!c) throw new Error('공유 DB 설정이 없어요.');
    var bucket = c.storage.from(cfg.bucket || 'oremas'),
      key = path + '_' + Date.now().toString(36) + (blob.type === 'image/jpeg' ? '.jpg' : '.webp');
    var r = await bucket.upload(key, blob, { contentType: blob.type || 'image/webp', cacheControl: '31536000', upsert: false });
    if (r.error) throw new Error(r.error.message);
    return bucket.getPublicUrl(key).data.publicUrl;
  }
  window.D4EShare = {
    upload: upload,
    list: list,
    put: put,
    del: del,
    get: get,
    getMany: getMany,
    ready: function () {
      return !!cl();
    },
    client: cl
  };
})();
