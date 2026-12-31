(function () {
  const { h, $, db, session } = App;
  const root = $('#login');
  // 로그인 뒤 돌아갈 곳은 이 사이트 안의 페이지만 허용
  const want = new URLSearchParams(location.search).get('next') || '';
  const next = /^[a-z]+\.html(\?[\w=&%-]*)?(#[\w-]*)?$/.test(want) ? want : 'account.html';
  const back = new URL('account.html', location.href).href;

  window.authError = e => {
    const c = (e && e.code) || '', m = (e && e.message) || '';
    if (c === 'invalid_credentials') return '이메일 또는 비밀번호가 맞지 않습니다.';
    if (c === 'email_not_confirmed') return '아직 쓸 수 없는 계정입니다. 운영자에게 알려 주세요.';
    if (c === 'user_already_exists' || c === 'email_exists') return '이미 가입된 이메일입니다. 로그인해 주세요.';
    if (c === 'weak_password') return '비밀번호가 너무 쉽습니다. 더 길고 추측하기 어렵게 만들어 주세요.';
    if (c === 'same_password') return '지금과 다른 비밀번호를 입력해 주세요.';
    if (c === 'signup_disabled') return '지금은 새로 가입할 수 없습니다.';
    if (c === 'email_address_invalid') return '이메일 주소를 확인해 주세요.';
    if (c === 'email_address_not_authorized' || /sending .*email/i.test(m)) return '지금은 메일을 보낼 수 없습니다. 운영자에게 알려 주세요.';
    if (c === 'over_email_send_rate_limit') return '지금은 메일을 더 보낼 수 없습니다. 나중에 다시 시도해 주세요.';
    if (c === 'too_many' || (e && e.status === 429)) return '시도가 너무 많습니다. 잠시 뒤 다시 해 주세요.';
    if (/fetch|network/i.test(m)) return '인터넷 연결을 확인하고 다시 시도해 주세요.';
    return '처리하지 못했습니다. 잠시 뒤 다시 시도해 주세요.';
  };
  const field = (id, label, attrs) => h('div', { class: 'field' }, h('label', { for: id }, label), h('input', { id, required: true, ...attrs }));
  const check = (id, ...label) => h('label', { class: 'check' }, h('input', { type: 'checkbox', id, required: true }), h('span', {}, ...label));
  const val = id => $('#' + id).value.trim();

  function form(title, submitText, parts, run, ...after) {
    const err = h('p', { class: 'error', role: 'alert' }), btn = h('button', { class: 'btn primary wide' }, submitText);
    root.replaceChildren(h('form', { class: 'card login-box', onsubmit: async e => {
      e.preventDefault(); err.textContent = ''; btn.disabled = true;
      try { const msg = await run(); if (msg) err.textContent = msg; } catch (x) { console.error(x); err.textContent = authError(x); }
      btn.disabled = false;
    } }, h('h1', {}, title), parts, err, btn, h('div', { class: 'under' }, after)));
  }
  function done(title, text, ...more) { root.replaceChildren(h('div', { class: 'card login-box', role: 'status' }, h('h1', {}, title), h('p', {}, text), more)); }
  // 구글은 카카오톡·인스타그램 같은 앱 안의 브라우저에서 로그인을 막으므로, 그때는 밖으로 여는 길을 안내
  function google() {
    const ua = navigator.userAgent, msg = h('p', { class: 'error', role: 'alert' });
    const url = location.href.split('#')[0];
    if (/KAKAOTALK/i.test(ua)) return h('div', { class: 'social' }, h('a', { class: 'btn wide', href: 'kakaotalk://web/openExternal?url=' + encodeURIComponent(url) }, 'Google로 계속하기 (다른 브라우저로 열기)'),
      h('p', { class: 'muted' }, '카카오톡 안에서는 Google 로그인이 막혀 있어 기본 브라우저로 엽니다.'));
    if (/Instagram|FBAN|FBAV|Line\/|NAVER\(inapp|DaumApps|; wv\)/i.test(ua)) return h('p', { class: 'muted social' }, 'Google 로그인은 이 앱 안에서는 쓸 수 없습니다. 메뉴에서 "다른 브라우저로 열기"를 눌러 주세요.');
    return h('div', { class: 'social' }, h('button', { class: 'btn wide', type: 'button', onclick: async e => {
      const b = e.currentTarget; b.disabled = true; msg.textContent = '';
      App.keepLogin('stay'); sessionStorage.setItem('next', next);
      const { error } = await db.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: back, queryParams: { prompt: 'select_account' } } });
      if (error) { msg.textContent = authError(error); b.disabled = false; }
    } }, 'Google로 계속하기'), msg);
  }
  window.addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
  const link = (hash, text) => h('a', { class: 'link', href: hash }, text);

  function login() {
    form('로그인', '로그인', [field('email', '이메일', { type: 'email', autocomplete: 'email' }), field('pw', '비밀번호', { type: 'password', autocomplete: 'current-password' })], async () => {
      App.keepLogin('stay');
      const { error } = await db.auth.signInWithPassword({ email: val('email'), password: $('#pw').value });
      if (error) return authError(error);
      location.href = next;
    }, google(), link('#signup', '회원가입'), link('#forgot', '비밀번호 찾기'));
  }
  function signup() {
    form('회원가입', '가입하기', [
      field('email', '이메일', { type: 'email', autocomplete: 'email' }),
      field('pw', '비밀번호 (8자 이상)', { type: 'password', autocomplete: 'new-password', minlength: '8', maxlength: '72' }),
      field('pw2', '비밀번호 확인', { type: 'password', autocomplete: 'new-password' }),
      field('nick', '닉네임 (20자 이하)', { type: 'text', autocomplete: 'nickname', maxlength: '20' }),
      check('age', '만 14세 이상입니다. (필수)'),
      check('terms', h('a', { href: 'terms.html', target: '_blank' }, '이용약관'), '에 동의합니다. (필수)'),
      check('priv', '이메일·비밀번호·닉네임을 로그인과 강의 제공을 위해 탈퇴할 때까지 보관하는 데 동의합니다. (필수) ', h('a', { href: 'privacy.html', target: '_blank' }, '자세히'))
    ], async () => {
      if (!val('nick')) return '닉네임을 입력해 주세요.';
      if ($('#pw').value !== $('#pw2').value) return '비밀번호가 서로 다릅니다.';
      App.keepLogin('stay');
      const email = val('email');
      const password = $('#pw').value;
      const { error } = await db.functions.invoke('signup', { body: { email, password, nickname: val('nick'), agreed: true } });
      if (error) {
        const code = error.context && error.context.json ? (await error.context.json().catch(() => ({}))).code : '';
        return authError(code ? { code } : { message: error.message });
      }
      const { error: e2 } = await db.auth.signInWithPassword({ email, password });
      if (e2) { location.hash = ''; return; }   // 가입은 됐으니 로그인 화면으로
      location.href = next;
    }, google(), link('#', '이미 회원이에요'));
  }
  function forgot() {
    form('비밀번호 찾기', '재설정 메일 받기', [field('email', '가입한 이메일', { type: 'email', autocomplete: 'email' })], async () => {
      const { error } = await db.auth.resetPasswordForEmail(val('email'), { redirectTo: back });
      if (error) return authError(error);
      done('메일을 확인해 주세요', '가입된 이메일이라면 비밀번호를 새로 정하는 링크를 보냈습니다.', h('button', { class: 'btn', type: 'button', onclick: login }, '로그인으로'));
    }, link('#', '로그인으로'));
  }
  const route = () => ({ '#signup': signup, '#forgot': forgot }[location.hash] || login)();
  if (!db) return done('로그인', '아직 회원 기능이 연결되지 않았습니다.');
  window.addEventListener('hashchange', route);
  session().then(s => (s ? location.replace(next) : route()), route);
})();
