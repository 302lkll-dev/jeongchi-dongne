(function () {
  const { h, $, load, list, outLink } = App;
  const R = window.REGIONS, NS = 'http://www.w3.org/2000/svg', FULL = '0 0 690 1000', KOREA = '30 425 580 580';
  const svg = $('#map'), search = $('#search'), hits = $('#hits'), panel = $('#panel');
  let profiles = [], sido = null, sgg = null, zoomed = false;
  const s = (tag, attrs, text) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text) e.textContent = text; return e; };
  const short = n => ({ 충청북도: '충북', 충청남도: '충남', 경상북도: '경북', 경상남도: '경남', 전남광주통합특별시: '전남광주', 전북특별자치도: '전북' }[n] || n.slice(0, 2));
  const countOf = (a, b) => profiles.filter(p => p.sido === a && (!b || p.sigungu === b)).length;

  function shape(r, cls, pick, label) {
    const p = s('path', { d: r.d, class: cls, tabindex: 0, role: 'button', 'aria-label': label });
    p.append(s('title', {}, label));
    p.addEventListener('click', pick);
    p.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
    return p;
  }
  function drawMap() {
    svg.replaceChildren();
    if (!sido) {
      svg.setAttribute('viewBox', zoomed ? KOREA : FULL);
      if (!zoomed) svg.append(s('path', { d: R.nk, class: 'nk' }));
      R.sido.forEach(r => svg.append(shape(r, 'kr', () => pickSido(r), r.name)));
      // 붙어 있는 시·도 이름이 겹치지 않도록 위치를 조금씩 옮김
      const move = { 11: [12, -4], 28: [-34, 4], 41: [22, 34], 36: [-4, -8], 30: [16, 8], 44: [-28, 12], 26: [30, 10], 31: [30, 0], 43: [0, -14] };
      R.sido.forEach(r => { const m = move[r.code] || [0, 0]; svg.append(s('text', { x: r.c[0] + m[0], y: r.c[1] + m[1], 'font-size': zoomed ? 17 : 20 }, short(r.name))); });
      [[R.ulleung, '울릉도'], [R.dokdo, '독도']].forEach(([p, t]) => svg.append(s('circle', { cx: p[0], cy: p[1], r: 4, class: 'dot' }), s('text', { x: p[0], y: p[1] + 24, 'font-size': 16 }, t)));
      $('#zoom').textContent = zoomed ? '한반도 전체 보기' : '대한민국 확대';
      return;
    }
    // 멀리 떨어진 섬(울릉·옹진) 때문에 본토가 작아지지 않게 확대 범위를 정함
    const parts = sido.sgg.filter(g => !['울릉군', '옹진군'].includes(g.name));
    const b = [0, 1, 2, 3].map(i => Math[i < 2 ? 'min' : 'max'](...parts.map(g => g.b[i])));
    if (sgg && !parts.includes(sgg)) [0, 1].forEach(i => { b[i] = Math.min(b[i], sgg.b[i]); b[i + 2] = Math.max(b[i + 2], sgg.b[i + 2]); });
    const pad = Math.max(b[2] - b[0], b[3] - b[1]) * 0.06, w = b[2] - b[0] + pad * 2, ht = b[3] - b[1] + pad * 2;
    svg.setAttribute('viewBox', [b[0] - pad, b[1] - pad, w, ht].join(' '));
    R.sido.forEach(r => r !== sido && svg.append(s('path', { d: r.d, class: 'nk' })));
    sido.sgg.forEach(g => svg.append(shape(g, 'kr' + (g === sgg ? ' on' : ''), () => pickSgg(g), sido.name + ' ' + g.name)));
    if (sgg) svg.append(s('text', { x: sgg.c[0], y: sgg.c[1], 'font-size': Math.max(w, ht) / 24 }, sgg.name));
    $('#zoom').textContent = '전체 지도로';
  }
  function tile(name, n, onclick, on) {
    return h('button', { class: 'tile', type: 'button', onclick, 'aria-pressed': String(!!on) }, h('b', {}, name), h('span', {}, n ? '공개 프로필 ' + n + '명' : '지역 정보 보기'));
  }
  function drawPanel() {
    $('#mapPlace').textContent = sido ? sido.name + (sgg ? ' ' + sgg.name : '') : '대한민국 전체';
    $('#mapGuide').textContent = sgg ? '선택한 지역입니다' : sido ? '시·군·구를 선택해 주세요' : '지도를 눌러 지역을 선택해 주세요';
    if (!sido) {
      panel.replaceChildren(h('p', { class: 'lead' }, '시·도를 선택해 자세히 살펴보세요.'), h('h3', {}, '시·도 선택'),
        h('div', { class: 'tiles' }, R.sido.map(r => tile(r.name, countOf(r.name), () => pickSido(r)))),
        h('a', { class: 'btn wide', href: 'account.html#profile' }, '내 공개 프로필 관리'));
      return;
    }
    const rows = profiles.filter(p => p.sido === sido.name && (!sgg || p.sigungu === sgg.name));
    const where = sgg ? sido.name + ' ' + sgg.name : sido.name;
    panel.replaceChildren(
      h('button', { class: 'back', type: 'button', onclick: () => (sgg ? pickSgg(null) : pickSido(null)) }, sgg ? '← ' + sido.name + ' 전체' : '← 시·도 다시 선택'),
      h('h3', {}, where + ' 공개 프로필 ' + rows.length + '명'),
      ...(rows.length ? rows.map(p => h('article', { class: 'card' }, h('p', { class: 'kicker' }, [p.sigungu || p.sido, p.role].filter(Boolean).join(' · ')), h('h3', {}, p.name), h('p', { class: 'pre' }, p.bio), outLink(p.link_url, '더 알아보기')))
        : [h('p', { class: 'empty' }, '아직 이 지역에 등록된 공개 프로필이 없습니다.')]),
      h('p', { class: 'jump' }, h('a', { class: 'link', href: 'issues.html?sido=' + encodeURIComponent(sido.name) }, '이 지역 현안'), h('a', { class: 'link', href: 'youth.html?sido=' + encodeURIComponent(sido.name) }, '이 지역 청년 지원')),
      ...(sgg ? [] : [h('h3', {}, '시·군·구 선택'), h('div', { class: 'tiles' }, sido.sgg.map(g => tile(g.name, countOf(sido.name, g.name), () => pickSgg(g))))]));
  }
  const draw = () => { drawMap(); drawPanel(); };
  function pickSido(r) { sido = r; sgg = null; draw(); }
  function pickSgg(g) { sgg = g; draw(); }

  $('#zoom').onclick = () => { if (sido) { zoomed = false; pickSido(null); } else { zoomed = !zoomed; drawMap(); } };
  const all = R.sido.flatMap(a => [{ a, g: null, t: a.name }, ...a.sgg.map(g => ({ a, g, t: a.name + ' ' + g.name }))]);
  search.oninput = () => {
    const q = search.value.replace(/\s/g, '');
    const found = q ? all.filter(x => x.t.replace(/\s/g, '').includes(q)).slice(0, 8) : [];
    hits.replaceChildren(...(q && !found.length ? [h('p', { class: 'empty' }, '일치하는 지역이 없습니다.')] : found.map(x => h('button', { type: 'button', onclick: () => { sido = x.a; sgg = x.g; search.value = ''; hits.replaceChildren(); draw(); } }, x.t))));
  };
  search.onkeydown = e => { if (e.key === 'Enter') { const b = hits.querySelector('button'); if (b) b.click(); } };
  drawMap();
  load(panel, () => list('profiles'), rows => { profiles = rows; draw(); });
})();
