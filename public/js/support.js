(function () {
  const { h, $, C, load, list, empty, safeUrl } = App;
  const box = $('#list');
  load(box, () => list('print_items'), rows => box.replaceChildren(...(rows.length ? rows.map(x => h('article', { class: 'card' }, h('p', { class: 'kicker' }, '인쇄물'), h('h3', {}, x.name), h('p', { class: 'pre' }, x.summary))) : [empty('품목을 준비하고 있어요.')])));
  if (safeUrl(C.KAKAO_URL)) {
    $('#kakaoTitle').textContent = '카카오톡으로 상담해 주세요';
    $('#kakaoDesc').textContent = '필요한 품목과 수량을 카카오톡에서 이야기해 주세요.';
    $('#kakao').replaceChildren(h('a', { class: 'btn primary', href: C.KAKAO_URL, target: '_blank', rel: 'noopener noreferrer' }, '카카오톡 상담하기'));
  }
})();
