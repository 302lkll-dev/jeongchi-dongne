// 모든 페이지가 함께 쓰는 코드: 화면 도구, 데이터 읽기, 머리말/꼬리말
(function () {
  const C = window.CONFIG;

  // 글자는 항상 textContent로 넣어, 글에 HTML이 섞여도 실행되지 않게 함
  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v === null || v === undefined || v === false) continue;
      if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k === 'class') el.className = v;
      else if (k in el && typeof v !== 'string') el[k] = v;
      else el.setAttribute(k, v === true ? '' : v);
    }
    el.append(...kids.flat().filter(k => k !== null && k !== undefined && k !== false));
    return el;
  }
  const $ = (s, root) => (root || document).querySelector(s);
  const safeUrl = u => (/^https?:\/\//i.test(u || '') ? u : null);
  const outLink = (url, text) => safeUrl(url) && h('a', { class: 'link', href: url, target: '_blank', rel: 'noopener noreferrer' }, text);
  const fmtDate = d => (d ? String(d).slice(0, 10).replaceAll('-', '.') : '');
  const todayKST = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
  const daysLeft = d => Math.round((Date.parse(d) - Date.parse(todayKST())) / 864e5);
  const place = r => [r.sido, r.sigungu].filter(Boolean).join(' ');
  function youtubeId(url) {
    const m = String(url || '').match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/))([\w-]{11})/);
    return m ? m[1] : null;
  }

  // ---------- 데이터 ----------
  const connected = !!(C.SUPABASE_URL && C.SUPABASE_KEY);
  // 로그인 보관: 회원은 계속 유지(localStorage), 관리자 화면 로그인은 탭을 닫으면 풀림(sessionStorage)
  let keep = null;
  const store = {
    getItem: k => sessionStorage.getItem(k) ?? localStorage.getItem(k),
    setItem(k, v) {
      const tabOnly = keep === 'tab' || (!keep && sessionStorage.getItem(k) !== null);
      (tabOnly ? localStorage : sessionStorage).removeItem(k);
      (tabOnly ? sessionStorage : localStorage).setItem(k, v);
    },
    removeItem(k) { sessionStorage.removeItem(k); localStorage.removeItem(k); }
  };
  // 메일 링크로 돌아온 경우의 정보. 라이브러리가 주소에서 지우기 전에 읽어 둠
  const fromMail = new URLSearchParams(location.hash.slice(1));
  const db = connected && window.supabase
    ? window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_KEY, { auth: { storage: store, flowType: 'implicit', detectSessionInUrl: document.body.dataset.page === 'account' } })
    : null;
  const ORDER = {
    lectures: ['sort_order', true], instructors: ['sort_order', true], print_items: ['sort_order', true],
    issues: ['source_date', false], youth_notices: ['apply_end', true], profiles: ['name', true]
  };

  // 영상 주소는 여기 없음. 볼 자격이 있을 때 lecture_video 로 따로 받음
  const LECTURE_COLS = 'id,title,category,summary,body,price_text,instructor_text,status_text,video_type,members_only,sort_order,is_published';
  // all=true 는 관리자 화면용(초안 포함)
  async function list(table, { all = false } = {}) {
    if (!connected) return window.SAMPLE[table] || [];
    if (!db) throw new Error('Supabase 라이브러리를 불러오지 못했습니다.');
    const [col, asc] = ORDER[table];
    const rows = [];
    for (let from = 0; ; from += 1000) {
      let q = db.from(table).select(table === 'lectures' && !all ? LECTURE_COLS : '*').order(col, { ascending: asc, nullsFirst: false }).order('id');
      if (!all) q = q.eq('is_published', true);
      const { data, error } = await q.range(from, from + 999);
      if (error) throw error;
      rows.push(...data);
      if (data.length < 1000) return rows;
    }
  }
  async function getLecture(id) {
    if (!connected) return window.SAMPLE.lectures.find(l => l.id === id) || null;
    if (!/^[0-9a-f-]{36}$/i.test(id || '')) return null;
    const { data, error } = await db.from('lectures').select(LECTURE_COLS).eq('id', id).maybeSingle();
    if (error) throw error;
    return data;
  }
  async function lectureVideo(id) {
    const { data, error } = await db.rpc('lecture_video', { p_id: id });
    if (error) throw error;
    return data[0] || null;
  }
  const session = async () => (db ? (await db.auth.getSession()).data.session : null);
  async function videoUrl(path) {
    const { data, error } = await db.storage.from('lecture-videos').createSignedUrl(path, 6 * 3600);
    if (error) throw error;
    return data.signedUrl;
  }

  // 불러오는 중 / 오류 / 비어 있음 상태를 한곳에서 처리
  async function load(box, fetcher, render) {
    box.replaceChildren(h('p', { class: 'empty', role: 'status' }, '불러오는 중…'));
    try {
      render(await fetcher());
    } catch (e) {
      console.error(e);
      box.replaceChildren(h('div', { class: 'empty', role: 'alert' },
        h('p', {}, '내용을 불러오지 못했습니다. 잠시 뒤 다시 시도해 주세요.'),
        h('button', { class: 'btn small', type: 'button', onclick: () => load(box, fetcher, render) }, '다시 시도')));
    }
  }
  const empty = text => h('p', { class: 'empty' }, text);

  // ---------- 공용 부품 ----------
  const hasVideo = l => l.video_type === 'file' || l.video_type === 'youtube';
  function lectureCard(l) {
    return h('a', { class: 'card lecture', href: 'course.html?id=' + encodeURIComponent(l.id) },
      h('div', { class: 'row' }, h('span', { class: 'tag' }, l.category), h('span', { class: 'muted' }, !hasVideo(l) ? l.status_text : l.members_only ? '회원 전용 영상' : '영상 보기')),
      h('h3', {}, l.title), h('p', {}, l.summary),
      h('div', { class: 'foot' }, [l.price_text, l.instructor_text].filter(Boolean).join(' · ')));
  }
  function regionSelect(select, rows, onchange) {
    const names = window.REGIONS.sido.map(s => s.name);
    const used = names.filter(n => rows.some(r => r.sido === n));
    select.replaceChildren(h('option', { value: '' }, '전국'), ...used.map(n => h('option', { value: n }, n)));
    select.onchange = () => onchange(select.value);
  }
  function chips(box, values, onpick) {
    const btns = ['전체', ...values].map((v, i) => h('button', {
      type: 'button', class: 'chip', 'aria-pressed': String(i === 0),
      onclick: e => { btns.forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget))); onpick(i ? v : ''); }
    }, v));
    box.replaceChildren(...btns);
  }

  // ---------- 머리말 / 꼬리말 ----------
  const NAV = [['map.html', '지도'], ['courses.html', '온라인 강의'], ['issues.html', '지역 현안'], ['youth.html', '청년 지원'], ['support.html', '활동 지원']];
  const here = document.body.dataset.nav || '';
  const logo = () => h('span', { class: 'logo', 'aria-hidden': 'true' }, h('i'), h('i'), h('i'), h('i'));
  document.body.prepend(
    h('a', { class: 'skip', href: '#main' }, '본문으로 건너뛰기'),
    h('header', { class: 'site' }, h('div', { class: 'wrap bar' },
      h('a', { class: 'brand', href: 'index.html' }, logo(), C.SITE_NAME),
      h('nav', { 'aria-label': '주요 메뉴' }, NAV.map(([href, t]) => h('a', { href, 'aria-current': here === href ? 'page' : null }, t))),
      h('a', { class: 'btn small login', id: 'loginBtn', href: 'login.html' }, '로그인'))));
  const showLogin = s => { const b = $('#loginBtn'); b.textContent = s ? '내 정보' : '로그인'; b.href = s ? 'account.html' : 'login.html'; };
  // 약관 동의를 마치지 않은 회원(구글 첫 로그인)은 동의 화면으로 보냄
  async function needConsent(s) {
    if (!s || document.body.dataset.page || /(terms|privacy|refund|admin)\.html$/.test(location.pathname) || localStorage.getItem('agreed') === s.user.id) return;
    const { data } = await db.from('members').select('agreed_at').eq('user_id', s.user.id).maybeSingle();
    if (data && data.agreed_at) localStorage.setItem('agreed', s.user.id);
    else if (data) location.href = 'account.html';
  }
  if (db) { session().then(s => { showLogin(s); return needConsent(s); }).catch(() => {}); db.auth.onAuthStateChange((_, s) => showLogin(s)); }
  document.body.append(h('footer', { class: 'site' }, h('div', { class: 'wrap' },
    h('strong', {}, C.SITE_NAME), h('p', {}, '지역을 배우고, 생각을 준비하는 공간'),
    h('p', { class: 'links' }, h('a', { href: 'terms.html' }, '이용약관'), h('a', { href: 'privacy.html' }, '개인정보처리방침'), h('a', { href: 'refund.html' }, '환불 규정'), h('a', { href: 'admin.html' }, '관리자')))));

  window.App = { h, $, C, db, connected, session, fromMail, keepLogin: how => { keep = how; }, list, getLecture, lectureVideo, videoUrl, load, empty, lectureCard, hasVideo, regionSelect, chips, outLink, safeUrl, fmtDate, daysLeft, place, youtubeId };
})();
