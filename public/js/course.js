(function () {
  const { h, $, C, load, hasVideo, session, getLecture, lectureVideo, videoUrl, youtubeId } = App;
  const box = $('#course'), id = new URLSearchParams(location.search).get('id');
  load(box, async () => {
    const l = await getLecture(id);
    if (!l || !hasVideo(l)) return { l };
    if (l.members_only && !await session()) return { l, locked: true };
    const v = await lectureVideo(l.id);
    return { l, v, src: v && v.video_type === 'file' && v.video_path ? await videoUrl(v.video_path) : null };
  }, ({ l, v, src, locked }) => {
    if (!l) return box.replaceChildren(h('div', { class: 'empty' }, h('p', {}, '강의를 찾을 수 없습니다.'), h('a', { class: 'link', href: 'courses.html' }, '전체 강의 보기')));
    document.title = l.title + ' | ' + C.SITE_NAME;
    const yt = v && v.video_type === 'youtube' && youtubeId(v.video_url);
    let player = h('div', { class: 'player none' }, '강의 영상을 준비하고 있어요.');
    if (locked) {
      const next = encodeURIComponent('course.html?id=' + l.id);
      player = h('div', { class: 'player none lock' }, h('div', {}, h('b', {}, '회원에게 공개된 강의입니다.'), h('p', {}, '가입하면 바로 볼 수 있어요.'),
        h('div', { class: 'cta' }, h('a', { class: 'btn primary', href: 'login.html?next=' + next + '#signup' }, '회원가입'), h('a', { class: 'btn', href: 'login.html?next=' + next }, '로그인'))));
    }
    if (yt) player = h('iframe', { class: 'player', src: 'https://www.youtube-nocookie.com/embed/' + yt, title: l.title, allow: 'fullscreen; picture-in-picture; encrypted-media', allowfullscreen: true, referrerpolicy: 'strict-origin-when-cross-origin' });
    if (src) {
      player = h('video', { class: 'player', src, controls: true, playsinline: true, preload: 'metadata' });
      player.onerror = () => $('#playErr').hidden = false;
    }
    box.replaceChildren(
      h('a', { class: 'back', href: 'courses.html' }, '← 전체 강의'),
      h('p', {}, h('span', { class: 'tag' }, l.category), l.is_published === false && h('span', { class: 'tag draft' }, '비공개 미리보기')),
      h('h1', {}, l.title), player,
      h('p', { id: 'playErr', class: 'error', hidden: true }, '영상을 재생할 수 없습니다. 새로고침해도 안 되면 이 브라우저가 지원하지 않는 형식일 수 있습니다.'),
      h('p', { class: 'muted' }, [l.price_text, l.instructor_text].filter(Boolean).join(' · ')),
      h('p', { class: 'lead' }, l.summary), l.body && h('div', { class: 'pre body' }, l.body));
  });
})();
