(function () {
  const { h, $, db, session, fromMail } = App;
  const root = $('#account');
  const box = (...kids) => root.replaceChildren(h('div', { class: 'card login-box' }, ...kids));
  const fail = e => (e && e.status === 429 ? '시도가 너무 많습니다. 잠시 뒤 다시 해 주세요.' : { invalid_credentials: '지금 비밀번호가 맞지 않습니다.', same_password: '지금과 다른 비밀번호를 입력해 주세요.', weak_password: '비밀번호가 너무 쉽습니다. 더 길게 만들어 주세요.' }[e && e.code] || '저장하지 못했습니다. 잠시 뒤 다시 시도해 주세요.');
  let n = 0;
  const field = (label, el) => { el.id = 'a' + ++n; return h('div', { class: 'field' }, h('label', { for: el.id }, label), el); };
  const input = (value, attrs) => { const el = h('input', { type: 'text', ...attrs }); el.value = value || ''; return el; };
  const pwInput = auto => h('input', { type: 'password', autocomplete: auto, required: true, minlength: auto === 'new-password' ? '8' : null, maxlength: '72' });

  // 저장 버튼 하나짜리 폼. run이 돌려준 글을 알림으로 보여줌
  function form(btnText, parts, run) {
    const msg = h('p', { class: 'result', role: 'status' }), btn = h('button', { class: 'btn primary' }, btnText);
    return h('form', { onsubmit: async e => {
      e.preventDefault(); btn.disabled = true; msg.className = 'result'; msg.textContent = '';
      try { msg.textContent = await run() || ''; msg.className = 'result ok'; if (!msg.textContent) msg.className = 'result'; }
      catch (x) { console.error(x); msg.textContent = x.show || fail(x); msg.className = 'result error'; }
      btn.disabled = false;
    } }, parts, btn, msg);
  }
  const stop = show => { throw { show }; };
  const must = ({ data, error }) => { if (error) throw error; return data; };

  function region(row, required) {
    const sido = h('select', { required }), sgg = h('select');
    sido.append(h('option', { value: '' }, '선택'), ...REGIONS.sido.map(s => h('option', { value: s.name }, s.name)));
    const fill = v => { const s = REGIONS.sido.find(x => x.name === sido.value); sgg.replaceChildren(h('option', { value: '' }, '전체'), ...(s ? s.sgg.map(g => h('option', { value: g.name }, g.name)) : [])); sgg.value = v || ''; };
    sido.value = (row && row.sido) || ''; fill(row && row.sigungu); sido.onchange = () => fill();
    return { sido, sgg };
  }
  // 되돌릴 수 없는 일은 한 번 더 눌러야 실행
  function twice(text, sure, run) {
    const b = h('button', { class: 'btn small danger', type: 'button', onclick: async () => {
      if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = sure; setTimeout(() => { delete b.dataset.sure; b.textContent = text; }, 5000); return; }
      b.disabled = true;
      try { await run(); } catch (e) { console.error(e); note.textContent = /admin account/.test(e.message) ? '관리자 계정은 여기서 탈퇴할 수 없습니다.' : '처리하지 못했습니다. 잠시 뒤 다시 시도해 주세요.'; b.disabled = false; }
    } }, text), note = h('p', { class: 'error', role: 'alert' });
    return h('div', {}, b, note);
  }

  function newPassword() {
    const a = pwInput('new-password'), b = pwInput('new-password');
    box(h('h1', {}, '새 비밀번호 정하기'), form('저장', [field('새 비밀번호 (8자 이상)', a), field('한 번 더', b)], async () => {
      if (a.value !== b.value) stop('비밀번호가 서로 다릅니다.');
      must(await db.auth.updateUser({ password: a.value }));
      show('새 비밀번호를 저장했습니다.');
    }));
  }

  function profileCard(p, uid) {
    const holder = h('section', { class: 'card', id: 'profile' });
    const name = input(p && p.name, { required: true, maxlength: '40' }), role = input(p && p.role, { maxlength: '60', placeholder: '예: 마을 활동가' });
    const bio = h('textarea', { rows: '5', maxlength: '1000' }), url = input(p && p.link_url, { type: 'url', placeholder: 'https://', maxlength: '500' });
    bio.value = (p && p.bio) || '';
    const r = region(p, true), ok = h('input', { type: 'checkbox', required: true });
    const reload = async () => { const { data } = await db.from('profiles').select('*').eq('user_id', uid).maybeSingle(); holder.replaceWith(profileCard(data, uid)); };
    const state = !p ? '신청하면 운영자가 확인한 뒤 지도에 공개합니다.' : p.is_published ? '지도에 공개 중입니다. 고치면 다시 확인을 거쳐 공개됩니다.' : '운영자 확인을 기다리고 있습니다.';
    holder.append(h('h2', {}, '지도 공개 프로필'), h('p', { class: 'notice' }, state),
      form(p ? '고쳐서 다시 신청' : '공개 신청', [field('이름 *', name), field('활동 / 직함', role), field('시·도 *', r.sido), field('시·군·구', r.sgg), field('소개', bio), field('링크', url),
        h('label', { class: 'check' }, ok, h('span', {}, '위 내용이 누구나 볼 수 있게 공개되며, 정치적 견해 같은 민감정보가 드러날 수 있다는 것을 알고 동의합니다.'))], async () => {
        if (!name.value.trim()) stop('이름을 입력해 주세요.');
        if (url.value && !/^https?:\/\//i.test(url.value)) stop('링크는 https:// 로 시작해야 합니다.');
        const data = { user_id: uid, name: name.value.trim(), role: role.value.trim(), sido: r.sido.value, sigungu: r.sgg.value, bio: bio.value.trim(), link_url: url.value.trim() || null, consented: true, is_published: false };
        const rows = must(await (p ? db.from('profiles').update(data).eq('id', p.id) : db.from('profiles').insert(data)).select('id'));
        if (!rows.length) throw new Error('not saved');
        await reload();
      }), p && twice('프로필 삭제', '한 번 더 누르면 삭제', async () => { must(await db.from('profiles').delete().eq('id', p.id)); await reload(); }));
    return holder;
  }

  // 구글로 처음 들어온 회원: 약관 동의와 닉네임
  function consent() {
    const nick = input('', { required: true, maxlength: '20', autocomplete: 'nickname' });
    const check = (...t) => h('label', { class: 'check' }, h('input', { type: 'checkbox', required: true }), h('span', {}, ...t));
    box(h('h1', {}, '마지막 단계예요'), h('p', {}, '닉네임을 정하고 약관에 동의하면 가입이 끝납니다.'),
      form('가입 마치기', [field('닉네임 (20자 이하)', nick), check('만 14세 이상입니다. (필수)'),
        check(h('a', { href: 'terms.html', target: '_blank' }, '이용약관'), '에 동의합니다. (필수)'),
        check('Google 계정의 이메일·이름·프로필 사진과 닉네임을 로그인과 강의 제공을 위해 탈퇴할 때까지 보관하는 데 동의합니다. (필수) ', h('a', { href: 'privacy.html', target: '_blank' }, '자세히'))], async () => {
        if (!nick.value.trim()) stop('닉네임을 입력해 주세요.');
        must(await db.rpc('agree_terms', { p_nickname: nick.value.trim() }));
        leave() || show('가입이 끝났습니다. 환영합니다!');
      }),
      h('div', { class: 'under' }, twice('동의하지 않고 계정 지우기', '한 번 더 누르면 지워집니다', async () => {
        must(await db.rpc('delete_my_account'));
        await db.auth.signOut({ scope: 'local' }); location.href = 'index.html';
      }), h('button', { class: 'btn small', type: 'button', onclick: out }, '로그아웃')));
  }
  // 로그인 전에 보던 페이지가 있으면 그리로 돌아감
  function leave() {
    const n = sessionStorage.getItem('next') || ''; sessionStorage.removeItem('next');
    if (!/^[a-z]+\.html(\?[\w=&%-]*)?(#[\w-]*)?$/.test(n) || n.startsWith('account.html')) return false;
    location.replace(n); return true;
  }

  async function show(note) {
    const s = await session();
    if (!s) return location.replace('login.html?next=' + encodeURIComponent('account.html' + (location.hash === '#profile' ? '#profile' : '')));
    root.replaceChildren(h('p', { class: 'empty', role: 'status' }, '불러오는 중…'));
    let me, mine;
    try {
      [me, mine] = (await Promise.all([db.from('members').select('*').eq('user_id', s.user.id).maybeSingle(), db.from('profiles').select('*').eq('user_id', s.user.id).maybeSingle()])).map(must);
    } catch (e) {
      console.error(e);
      // 탈퇴했거나 만료된 로그인일 수 있으므로 나갈 길을 둠
      return box(h('p', { class: 'error', role: 'alert' }, '내 정보를 불러오지 못했습니다.'), h('div', { class: 'cta' }, h('button', { class: 'btn', type: 'button', onclick: () => show() }, '다시 시도'), h('button', { class: 'btn', type: 'button', onclick: out }, '로그아웃')));
    }
    if (me && !me.agreed_at) return consent();
    if (leave()) return;
    const byEmail = ((s.user.app_metadata || {}).providers || ['email']).includes('email');
    const nick = input(me && me.nickname, { required: true, maxlength: '20' }), r = region(me);
    const cur = pwInput('current-password'), pw = pwInput('new-password');
    root.replaceChildren(...[
      h('div', { class: 'row' }, h('h1', {}, '내 정보'), h('button', { class: 'btn small', type: 'button', onclick: out }, '로그아웃')),
      note && h('p', { class: 'ok', role: 'status' }, note),
      h('section', { class: 'card' }, h('h2', {}, '회원 정보'), h('p', { class: 'muted' }, s.user.email + (byEmail ? '' : ' (Google 로그인)')),
        form('저장', [field('닉네임', nick), field('활동 지역 (선택)', r.sido), field('시·군·구', r.sgg)], async () => {
          if (!nick.value.trim()) stop('닉네임을 입력해 주세요.');
          const rows = must(await db.from('members').update({ nickname: nick.value.trim(), sido: r.sido.value, sigungu: r.sgg.value }).eq('user_id', s.user.id).select('user_id'));
          if (!rows.length) throw new Error('not saved');
          return '저장했습니다.';
        })),
      profileCard(mine, s.user.id),
      byEmail && h('section', { class: 'card' }, h('h2', {}, '비밀번호 바꾸기'), form('바꾸기', [field('지금 비밀번호', cur), field('새 비밀번호 (8자 이상)', pw)], async () => {
        must(await db.auth.signInWithPassword({ email: s.user.email, password: cur.value }));
        must(await db.auth.updateUser({ password: pw.value }));
        cur.value = pw.value = '';
        return '비밀번호를 바꿨습니다.';
      })),
      h('section', { class: 'card' }, h('h2', {}, '회원 탈퇴'), h('p', {}, '회원 정보와 공개 프로필이 바로 지워지고 되돌릴 수 없습니다.'),
        twice('탈퇴하기', '한 번 더 누르면 탈퇴됩니다', async () => {
          must(await db.rpc('delete_my_account'));
          await db.auth.signOut({ scope: 'local' }); location.href = 'index.html';
        }))
    ].filter(Boolean));
    if (location.hash === '#profile') $('#profile').scrollIntoView();
  }
  async function out() { await db.auth.signOut({ scope: 'local' }); location.href = 'index.html'; }

  if (!db) return box(h('h1', {}, '내 정보'), h('p', {}, '아직 회원 기능이 연결되지 않았습니다.'));
  const failed = fromMail.get('error') || new URLSearchParams(location.search).get('error');
  if (failed && fromMail.get('error_code') !== 'otp_expired') return box(h('h1', {}, '로그인하지 못했습니다'), h('p', {}, failed === 'access_denied' ? 'Google 로그인을 취소했습니다.' : 'Google 로그인을 마치지 못했습니다. 다시 시도해 주세요.'), h('div', { class: 'cta' }, h('a', { class: 'btn', href: 'login.html' }, '로그인으로')));
  if (fromMail.get('error_code')) return box(h('h1', {}, '링크를 쓸 수 없습니다'), h('p', {}, '시간이 지났거나 이미 쓴 링크입니다. 메일을 다시 받아 주세요.'), h('div', { class: 'cta' }, h('a', { class: 'btn', href: 'login.html' }, '로그인'), h('a', { class: 'btn', href: 'login.html#forgot' }, '비밀번호 찾기')));
  const kind = fromMail.get('type');
  session().then(s => (s && kind === 'recovery' ? newPassword() : show(kind === 'signup' ? '이메일 인증이 끝났습니다. 환영합니다!' : '')), () => show());
})();
