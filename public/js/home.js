(function () {
  const { $, session, load, list, empty, lectureCard, hasVideo, h } = App;
  const R = window.REGIONS;
  // 첫 화면 작은 지도
  $('#miniMap').innerHTML = '<svg viewBox="30 0 620 1000" aria-hidden="true"><path class="nk" d="' + R.nk + '"/>' +
    R.sido.map(s => '<path class="kr" d="' + s.d + '"/>').join('') +
    [R.ulleung, R.dokdo].map(p => '<circle class="dot" cx="' + p[0] + '" cy="' + p[1] + '" r="6"/>').join('') + '</svg>';
  session().then(s => { if (s) { $('#heroCta').textContent = '온라인 강의 보기'; $('#heroCta').href = 'courses.html'; } }, () => {});
  const box = $('#lectures');
  load(box, () => list('lectures'), rows => {
    box.replaceChildren(...(rows.length ? rows.slice(0, 3).map(lectureCard) : [empty('준비 중인 강의가 곧 올라옵니다.')]));
    if (rows.some(hasVideo)) {   // 영상이 하나라도 공개되면 "준비 중" 안내를 내림
      $('#heroNote').remove();
      $('#lectureTitle').textContent = '지금 만날 수 있는 배움';
      $('#lectureDesc').textContent = '필요한 강의를 골라 바로 시청해 보세요.';
    }
  });
})();
