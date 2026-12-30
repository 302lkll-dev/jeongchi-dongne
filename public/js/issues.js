(function () {
  const { h, $, load, list, empty, chips, regionSelect, outLink, fmtDate, place } = App;
  const box = $('#list'), sel = $('#region'); let kind = '', sido = new URLSearchParams(location.search).get('sido') || '';
  load(box, () => list('issues'), rows => {
    const show = () => {
      const r = rows.filter(x => (!kind || x.kind === kind) && (!sido || x.sido === sido));
      box.replaceChildren(...(r.length ? r.map(x => h('article', { class: 'card' }, h('p', { class: 'kicker' }, x.kind + ' · ' + place(x)), h('h3', {}, x.title), h('p', { class: 'pre' }, x.summary),
        h('div', { class: 'foot row' }, h('span', {}, [x.source_name, fmtDate(x.source_date)].filter(Boolean).join(' · ')), outLink(x.source_url, '원문 보기')))) : [empty((sido ? sido + '에 ' : '') + '등록된 내용이 아직 없습니다.')]));
    };
    chips($('#filters'), ['공개 민원', '지역 소식'], v => { kind = v; show(); });
    regionSelect(sel, sido ? [...rows, { sido }] : rows, v => { sido = v; show(); });
    sel.value = sido; show();
  });
})();
