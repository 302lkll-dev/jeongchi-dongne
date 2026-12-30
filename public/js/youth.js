(function () {
  const { h, $, load, list, empty, regionSelect, outLink, fmtDate, daysLeft } = App;
  const box = $('#list'), sel = $('#region'); let sido = new URLSearchParams(location.search).get('sido') || '';
  load(box, async () => (await list('youth_notices')).filter(x => !x.apply_end || daysLeft(x.apply_end) >= 0), rows => {
    const show = () => {
      const r = rows.filter(x => !sido || x.sido === sido);
      box.replaceChildren(...(r.length ? r.map(x => {
        const d = x.apply_end ? daysLeft(x.apply_end) : null;
        return h('article', { class: 'card' }, h('p', { class: 'kicker' }, [x.sido, x.sigungu, x.category].filter(Boolean).join(' · ')),
          h('p', { class: 'muted' }, d === null ? '마감일 공고 확인' : '공고상 마감 ' + (d === 0 ? 'D-DAY' : 'D-' + d)),
          h('h3', {}, x.title), h('p', { class: 'pre' }, x.summary),
          (x.apply_start || x.apply_end) && h('p', {}, '공고상 접수: ' + fmtDate(x.apply_start) + ' ~ ' + fmtDate(x.apply_end)),
          x.source_url && h('div', { class: 'foot' }, outLink(x.source_url, '공고 원문 보기')));
      }) : [empty((sido ? sido + '에 ' : '') + '지금 접수 중인 공고가 없습니다.')]));
    };
    regionSelect(sel, sido ? [...rows, { sido }] : rows, v => { sido = v; show(); });
    sel.value = sido; show();
  });
})();
