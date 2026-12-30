(function () {
  const { h, $, load, list, empty, lectureCard, hasVideo, chips } = App;
  const box = $('#lectures'), who = $('#instructors');
  load(box, () => list('lectures'), rows => {
    $('#notice').hidden = rows.some(hasVideo);
    const show = c => { const r = rows.filter(l => !c || l.category === c); box.replaceChildren(...(r.length ? r.map(lectureCard) : [empty('이 분류의 강의는 아직 없습니다.')])); };
    chips($('#filters'), ['정치 입문', 'AI 활용', '선거법 기초'], show);
    show('');
  });
  load(who, () => list('instructors'), rows => who.replaceChildren(...(rows.length
    ? rows.map(p => h('article', { class: 'card' }, h('p', { class: 'kicker' }, p.role), h('h3', {}, p.name), h('p', { class: 'pre' }, p.bio)))
    : [empty('강사가 확정되면 이곳에서 소개할게요.')])));
})();
