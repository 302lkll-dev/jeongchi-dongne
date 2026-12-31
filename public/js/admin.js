(function () {
  const { h, $, C, db, connected, list, fmtDate, youtubeId } = App;
  const root = $('#admin');
  const sidoNames = REGIONS.sido.map(s => s.name);
  const SIDO = { k: 'sido', label: '시·도', type: 'select', options: sidoNames, req: true };
  const SGG = { k: 'sigungu', label: '시·군·구', type: 'sigungu' };
  const ORDER = { k: 'sort_order', label: '표시 순서 (작을수록 먼저)', type: 'number' };
  const URL_ = (k, label) => ({ k, label, type: 'url', ph: 'https://' });
  // 글 종류를 늘리거나 항목을 바꿀 때는 이 표만 고치면 됩니다.
  const TABLES = {
    lectures: { name: '강의', title: 'title', fields: [
      { k: 'title', label: '강의 제목', req: true, max: 200 },
      { k: 'category', label: '분류', type: 'select', options: ['정치 입문', 'AI 활용', '선거법 기초'], req: true },
      { k: 'summary', label: '한 줄 소개', type: 'area' }, { k: 'body', label: '강의 상세 내용', type: 'area', rows: 8 },
      { k: 'video', label: '강의 영상', type: 'video' },
      { k: 'members_only', label: '회원만 볼 수 있음', type: 'check', def: true },
      { k: 'price_text', label: '수강료 표시', def: '무료' }, { k: 'instructor_text', label: '강사 표시', def: '강사 섭외 중' },
      { k: 'status_text', label: '영상이 없을 때 표시할 상태', def: '준비 중' }, ORDER] },
    issues: { name: '지역 현안', title: 'title', fields: [
      { k: 'kind', label: '종류', type: 'select', options: ['공개 민원', '지역 소식'], req: true }, SIDO, SGG,
      { k: 'title', label: '제목', req: true, max: 200 }, { k: 'summary', label: '내용', type: 'area', rows: 6 },
      { k: 'source_name', label: '출처 이름', ph: '예: 국민신문고' }, { k: 'source_date', label: '원문 날짜', type: 'date' }, URL_('source_url', '원문 주소')] },
    youth_notices: { name: '청년 지원', title: 'title', fields: [
      SIDO, SGG, { k: 'category', label: '분야', ph: '예: 복지, 정책 참여' }, { k: 'title', label: '공고 제목', req: true, max: 200 },
      { k: 'summary', label: '내용', type: 'area', rows: 5 }, { k: 'apply_start', label: '접수 시작', type: 'date' },
      { k: 'apply_end', label: '접수 마감 (지나면 자동으로 숨김)', type: 'date' }, URL_('source_url', '공고 원문 주소')] },
    profiles: { name: '지도 프로필', title: 'name', fields: [
      { k: 'name', label: '이름', req: true }, { k: 'role', label: '활동 / 직함' }, SIDO, SGG,
      { k: 'bio', label: '소개', type: 'area', rows: 5 }, URL_('link_url', '링크'),
      { k: 'consented', label: '본인에게 공개 동의를 받았습니다', type: 'check' }] },
    instructors: { name: '강사', title: 'name', fields: [
      { k: 'name', label: '이름', req: true }, { k: 'role', label: '직함 / 분야' }, { k: 'bio', label: '소개', type: 'area', rows: 5 }, ORDER] },
    print_items: { name: '인쇄물', title: 'name', fields: [
      { k: 'name', label: '품목', req: true }, { k: 'summary', label: '설명', type: 'area' }, ORDER] }
  };
  let tab = 'lectures', busy = false;

  const korean = e => {
    const m = (e && e.message) || String(e);
    if (/취소됨/.test(m)) return '업로드를 취소했습니다.';
    if (/413|exceeded the maximum|too large/i.test(m)) return '영상이 Supabase 파일 크기 한도를 넘었습니다.';
    if (/row-level security|permission denied|42501|403|jwt|만료|401/i.test(m)) return '저장 권한이 없거나 로그인이 만료되었습니다. 다시 로그인해 주세요.';
    if (/fetch|network/i.test(m)) return '인터넷 연결을 확인하고 다시 시도해 주세요.';
    return '처리하지 못했습니다: ' + m;
  };
  window.addEventListener('beforeunload', e => { if (busy) e.preventDefault(); });

  // ---------- 관리자 키 ----------
  function loginView(msg) {
    const key = h('input', { type: 'password', id: 'key', autocomplete: 'current-password', required: true });
    const err = h('p', { class: 'error', role: 'alert' }, msg || ''), btn = h('button', { class: 'btn primary' }, '들어가기');
    root.replaceChildren(h('form', { class: 'card login-box', onsubmit: async e => {
      e.preventDefault(); btn.disabled = true; err.textContent = '';
      const { error } = await (App.keepLogin('tab'), db.auth).signInWithPassword({ email: C.ADMIN_EMAIL, password: key.value });
      btn.disabled = false;
      if (error) {
        err.textContent = error.status === 429 ? '시도가 너무 많습니다. 잠시 뒤 다시 입력해 주세요.' : error.status === 400 ? '관리자 키가 맞지 않습니다.' : korean(error);
        key.select(); return;
      }
      start(true);
    } }, h('h1', {}, '관리자'), h('p', {}, '관리자 키를 입력하면 글과 강의를 올릴 수 있습니다.'), h('label', { for: 'key' }, '관리자 키'), key, err, btn));
    key.focus();
  }
  async function logout() { if (busy && !confirm('업로드 중입니다. 나갈까요?')) return; busy = false; await db.auth.signOut({ scope: 'local' }); loginView(); }

  // ---------- 목록 ----------
  function shell(...content) {
    root.replaceChildren(
      h('div', { class: 'row' }, h('h1', {}, '관리자'), h('button', { class: 'btn small', type: 'button', onclick: logout }, '나가기')),
      h('div', { class: 'chips' }, Object.entries(TABLES).map(([k, t]) => h('button', { type: 'button', class: 'chip', 'aria-pressed': String(k === tab), onclick: () => { if (busy) return; tab = k; listView(); } }, t.name)),
        h('button', { type: 'button', class: 'chip', 'aria-pressed': String(tab === 'members'), onclick: () => { if (busy) return; tab = 'members'; membersView(); } }, '회원')),
      ...content);
  }
  async function listView(note) {
    const t = TABLES[tab], mine = tab, box = h('div', { class: 'admin-list' }, h('p', { class: 'empty' }, '불러오는 중…'));
    shell(note && h('p', { class: 'ok', role: 'status' }, note), h('button', { class: 'btn primary', type: 'button', onclick: () => formView(null) }, '+ ' + t.name + ' 쓰기'), box);
    try {
      const rows = await list(tab, { all: true });
      if (mine !== tab) return;
      box.replaceChildren(...(rows.length ? rows.map(r => h('div', { class: 'item' },
        h('button', { class: 'item-main', type: 'button', onclick: () => formView(r) }, h('b', {}, r[t.title]),
          h('span', { class: 'muted' }, [r.is_published ? '공개' : r.user_id ? '검토 대기 (회원 신청)' : '비공개', r.category || r.kind || r.role, r.sido, r.video_type && { none: '영상 없음', file: '영상 파일', youtube: '유튜브' }[r.video_type], fmtDate(r.updated_at) + ' 수정'].filter(Boolean).join(' · '))),
        h('button', { class: 'btn small danger', type: 'button', onclick: () => del(r) }, '삭제'))) : [h('p', { class: 'empty' }, '아직 글이 없습니다.')]));
    } catch (e) { box.replaceChildren(h('p', { class: 'error', role: 'alert' }, korean(e))); }
  }
  async function membersView() {
    const box = h('div', { class: 'admin-list' }, h('p', { class: 'empty' }, '불러오는 중…'));
    shell(box);
    const { data, count, error } = await db.from('members').select('nickname,sido,sigungu,created_at', { count: 'exact' }).order('created_at', { ascending: false }).limit(200);
    if (tab !== 'members') return;
    if (error) return box.replaceChildren(h('p', { class: 'error', role: 'alert' }, korean(error)));
    box.replaceChildren(h('p', {}, '전체 회원 ' + count + '명' + (count > 200 ? ' (최근 200명 표시)' : '')),
      ...data.map(m => h('div', { class: 'item' }, h('div', { class: 'item-main' }, h('b', {}, m.nickname), h('span', { class: 'muted' }, [App.place(m), fmtDate(m.created_at) + ' 가입'].filter(Boolean).join(' · '))))),
      h('p', { class: 'muted' }, '이메일 확인과 계정 정지는 Supabase의 Authentication > Users에서 할 수 있습니다.'));
  }
  async function del(r) {
    if (!confirm('"' + r[TABLES[tab].title] + '" 을(를) 삭제할까요?' + (r.video_path ? ' 영상 파일도 함께 지워집니다.' : '') + ' 되돌릴 수 없습니다.')) return;
    const { data, error } = await db.from(tab).delete().eq('id', r.id).select('id');
    if (error || !data.length) return alert(korean(error || 'row-level security'));
    const clean = !r.video_path || await VideoUpload.remove(r.video_path);
    listView(clean ? '삭제했습니다.' : '글은 삭제했지만 영상 파일이 남았습니다. Supabase Storage에서 지워 주세요.');
  }

  // ---------- 쓰기 / 수정 ----------
  function formView(row) {
    const t = TABLES[tab], get = {}, err = h('p', { class: 'error', role: 'alert' });
    let sidoEl, video;
    const inputs = t.fields.map(f => {
      const id = 'f_' + f.k, val = row ? row[f.k] : f.def;
      let el;
      if (f.type === 'video') { video = videoField(row); return video.el; }
      if (f.type === 'check') {
        el = h('input', { type: 'checkbox', id, checked: !!val }); get[f.k] = () => el.checked;
        return h('label', { class: 'check' }, el, f.label);
      }
      if (f.type === 'area') el = h('textarea', { id, rows: String(f.rows || 3) });
      else if (f.type === 'select' || f.type === 'sigungu') el = h('select', { id, required: !!f.req });
      else el = h('input', { id, type: f.type || 'text', required: !!f.req, maxlength: f.max && String(f.max), placeholder: f.ph });
      if (f.type === 'select') el.append(h('option', { value: '' }, '선택'), ...f.options.map(o => h('option', { value: o }, o)));
      if (f.k === 'sido') sidoEl = el;
      if (f.type === 'sigungu') {
        const fill = keep => { const s = REGIONS.sido.find(x => x.name === sidoEl.value); el.replaceChildren(h('option', { value: '' }, '전체'), ...(s ? s.sgg.map(g => h('option', { value: g.name }, g.name)) : [])); el.value = keep || ''; };
        fill(val); sidoEl.addEventListener('change', () => fill());
      } else el.value = val ?? '';
      get[f.k] = () => f.type === 'number' ? Number(el.value) || 0 : f.type === 'date' || f.type === 'url' ? el.value || null : el.value.trim();
      return h('div', { class: 'field' }, h('label', { for: id }, f.label + (f.req ? ' *' : '')), el);
    });
    const pub = h('input', { type: 'checkbox', checked: row ? row.is_published : true });
    const save = h('button', { class: 'btn primary' }, '저장'), cancel = h('button', { class: 'btn', type: 'button', onclick: () => { if (video && video.cancel()) return; listView(); } }, '취소');
    shell(h('form', { class: 'editor card', onsubmit: submit }, h('h2', {}, t.name + (row ? ' 수정' : ' 쓰기')), inputs,
      h('label', { class: 'check' }, pub, '사이트에 공개'), err, h('div', { class: 'actions' }, save, cancel)));
    window.scrollTo(0, 0);

    async function submit(e) {
      e.preventDefault(); err.textContent = '';
      const data = { is_published: pub.checked };
      for (const k in get) data[k] = get[k]();
      const bad = t.fields.find(f => f.req && f.type !== 'video' && !data[f.k]);
      if (bad) return void (err.textContent = bad.label + '을(를) 입력해 주세요.');
      if (tab === 'profiles' && data.is_published && !data.consented) return void (err.textContent = '본인 동의를 확인해야 공개할 수 있습니다.');
      if (data.apply_start && data.apply_end && data.apply_start > data.apply_end) return void (err.textContent = '접수 마감이 시작보다 빠릅니다.');
      let uploaded = null;
      save.disabled = busy = true; save.textContent = '저장 중…';
      try {
        if (video) { const v = await video.save(); uploaded = v.uploaded; Object.assign(data, v.data); }
        const q = row ? db.from(tab).update(data).eq('id', row.id) : db.from(tab).insert(data);
        const { data: out, error } = await q.select('id');
        if (error) throw error;
        if (!out.length) throw new Error('row-level security');
      } catch (ex) {
        if (uploaded) await VideoUpload.remove(uploaded);   // 글 저장이 안 되면 올린 영상도 정리
        err.textContent = ex.userMessage || korean(ex);
        save.disabled = busy = false; save.textContent = '저장';
        return;
      }
      busy = false;
      const old = row && row.video_path;
      const clean = !old || old === data.video_path || await VideoUpload.remove(old);
      listView(clean ? '저장했습니다.' : '저장했지만 이전 영상 파일이 남았습니다. Supabase Storage에서 지워 주세요.');
    }
  }

  function videoField(row) {
    const type = h('select', { id: 'f_video' }, [['none', '영상 없음'], ['file', '영상 파일 올리기'], ['youtube', '유튜브 링크']].map(([v, l]) => h('option', { value: v }, l)));
    const file = h('input', { type: 'file', accept: 'video/mp4,video/webm,video/quicktime,.mp4,.m4v,.webm,.mov', 'aria-label': '영상 파일' });
    const url = h('input', { type: 'url', placeholder: 'https://youtu.be/...', 'aria-label': '유튜브 주소' });
    const bar = h('progress', { max: 100, value: 0, hidden: true }), msg = h('p', { class: 'muted', role: 'status' });
    let job = null;
    type.value = row ? row.video_type : 'none'; url.value = (row && row.video_url) || '';
    const fileBox = h('div', {}, file, h('p', { class: 'muted' }, (row && row.video_path ? '지금 영상이 있습니다. 새 파일을 고르면 교체됩니다. ' : '') + '최대 ' + C.MAX_VIDEO_MB + 'MB. mp4(H.264)를 권장합니다. 아이폰 mov는 일부 기기에서 재생되지 않을 수 있어요.'));
    const sync = () => { fileBox.hidden = type.value !== 'file'; url.hidden = type.value !== 'youtube'; };
    type.onchange = sync; sync();
    file.onchange = () => { msg.textContent = file.files[0] ? VideoUpload.check(file.files[0]) || '' : ''; };
    const stop = m => { throw Object.assign(new Error(m), { userMessage: m }); };
    return {
      el: h('div', { class: 'field' }, h('label', { for: 'f_video' }, '강의 영상'), type, fileBox, url, bar, msg),
      cancel() { if (!job) return false; job.cancel(); return true; },
      async save() {
        const none = { video_type: type.value, video_path: null, video_url: null };
        if (type.value === 'none') return { data: none };
        if (type.value === 'youtube') { if (!youtubeId(url.value)) stop('유튜브 영상 주소를 확인해 주세요.'); return { data: { ...none, video_url: url.value.trim() } }; }
        const f = file.files[0];
        if (!f) { if (row && row.video_path) return { data: { ...none, video_path: row.video_path } }; stop('올릴 영상 파일을 골라 주세요.'); }
        const bad = VideoUpload.check(f); if (bad) stop(bad);
        bar.hidden = false; msg.textContent = '영상 올리는 중 0%';
        job = VideoUpload.start(f, p => { bar.value = p; msg.textContent = '영상 올리는 중 ' + p + '% (화면을 끄거나 닫지 마세요)'; });
        try { const path = await job.done; msg.textContent = '영상 업로드 완료'; return { uploaded: path, data: { ...none, video_path: path } }; }
        catch (e) { bar.hidden = true; msg.textContent = ''; throw e; }
        finally { job = null; }
      }
    };
  }

  async function start(typed) {
    const { data } = await db.auth.getSession();
    if (!data.session) return loginView();
    const { data: ok, error } = await db.rpc('is_admin');
    if (error || !ok) {
      if (!error && typed) await db.auth.signOut({ scope: 'local' });
      return loginView(error ? korean(error) : !typed ? '' : '이 계정은 아직 관리자로 지정되지 않았습니다. supabase/02_admin.sql을 실행해 주세요.');
    }
    if (!TABLES[tab]) tab = 'lectures';
    if (TABLES[location.hash.slice(1)]) tab = location.hash.slice(1);
    listView();
  }
  if (!connected || !C.ADMIN_EMAIL) {
    root.replaceChildren(h('div', { class: 'card login-box' }, h('h1', {}, '관리자'), h('p', {}, '아직 Supabase가 연결되지 않아 글을 쓸 수 없습니다. Render의 Environment에 SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, ADMIN_EMAIL을 넣고 다시 배포해 주세요. 순서는 README에 있습니다.')));
  } else if (!db) root.replaceChildren(h('p', { class: 'error' }, 'Supabase 라이브러리를 불러오지 못했습니다.'));
  else start().catch(e => loginView(korean(e)));
})();
