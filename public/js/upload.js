// 강의 영상 업로드. 6MB씩 나눠 올리고(TUS), 잠깐 끊기면 이어서 올립니다.
window.VideoUpload = {
  TYPES: { mp4: 'video/mp4', m4v: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime' },
  check(file) {
    const ext = file.name.split('.').pop().toLowerCase();
    if (!this.TYPES[ext]) return 'mp4, webm, mov 파일만 올릴 수 있습니다.';
    if (!file.size) return '빈 파일입니다.';
    if (file.size > App.C.MAX_VIDEO_MB * 1024 * 1024) return '파일이 ' + Math.ceil(file.size / 1048576) + 'MB입니다. 최대 ' + App.C.MAX_VIDEO_MB + 'MB까지 올릴 수 있어요. 용량을 줄이거나 유튜브 링크를 쓰세요.';
    return null;
  },
  // { done: Promise<저장된 파일 이름>, cancel() }
  start(file, onProgress) {
    const ext = file.name.split('.').pop().toLowerCase(), path = crypto.randomUUID() + '.' + ext;
    let up, fail, stopped = false;
    const done = new Promise((resolve, reject) => {
      fail = reject;
      up = new tus.Upload(file, {
        endpoint: App.C.SUPABASE_URL.replace(/\/$/, '') + '/storage/v1/upload/resumable',
        chunkSize: 6 * 1024 * 1024,          // Supabase 규격: 반드시 6MB
        retryDelays: [0, 3000, 5000, 10000, 20000],
        uploadDataDuringCreation: true,
        storeFingerprintForResuming: false,
        metadata: { bucketName: 'lecture-videos', objectName: path, contentType: this.TYPES[ext], cacheControl: '3600' },
        async onBeforeRequest(req) {          // 긴 업로드 중 로그인 토큰이 바뀌어도 이어지게
          const { data } = await App.db.auth.getSession();
          if (!data.session) throw new Error('로그인이 만료되었습니다.');
          req.setHeader('authorization', 'Bearer ' + data.session.access_token);
          req.setHeader('apikey', App.C.SUPABASE_KEY);
        },
        onProgress: (sent, total) => onProgress(Math.floor(sent / total * 100)),
        onSuccess: () => resolve(path),
        onError: reject
      });
      up.start();
    });
    return { done, cancel() { if (stopped) return; stopped = true; up.abort(true).catch(() => {}); fail(new Error('취소됨')); } };
  },
  async remove(path) {
    const { error } = await App.db.storage.from('lecture-videos').remove([path]);
    if (error) console.warn('이전 영상 삭제 실패', path, error);
    return !error;
  }
};
