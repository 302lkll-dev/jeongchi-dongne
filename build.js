// Render 배포용: public 폴더를 dist로 복사하고, 환경 변수로 dist/js/config.js를 만듭니다.
// 설치할 패키지는 없습니다. 실행: node build.js
const fs = require('fs'), path = require('path');
const get = k => (process.env[k] || '').trim();
const stop = m => { console.error('\n[배포 중단] ' + m + '\n'); process.exit(1); };

const cfg = {
  SITE_NAME: get('SITE_NAME') || '정치동네',
  SUPABASE_URL: get('SUPABASE_URL').replace(/\/+$/, '').replace(/\/rest\/v1$/, ''),
  SUPABASE_KEY: get('SUPABASE_PUBLISHABLE_KEY'),
  ADMIN_EMAIL: get('ADMIN_EMAIL'),
  KAKAO_URL: get('KAKAO_URL'),
  MAX_VIDEO_MB: Number(get('MAX_VIDEO_MB') || 50)
};

// config.js는 누구나 볼 수 있으므로 비밀 키가 들어오면 배포를 막음
function isSecret(key) {
  if (key.startsWith('sb_secret_')) return true;
  try { return JSON.parse(Buffer.from(key.split('.')[1], 'base64url')).role === 'service_role'; } catch { return false; }
}
if (isSecret(cfg.SUPABASE_KEY)) stop('SUPABASE_PUBLISHABLE_KEY에 비밀 키(secret/service_role)가 들어 있습니다. Publishable key로 바꾸고, 그 비밀 키는 Supabase에서 새로 발급하세요.');
const need = { SUPABASE_URL: cfg.SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY: cfg.SUPABASE_KEY };
const missing = Object.keys(need).filter(k => !need[k]);
if (missing.length && missing.length < 2) stop('환경 변수가 빠졌습니다: ' + missing.join(', '));
if (cfg.SUPABASE_URL && !/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(cfg.SUPABASE_URL)) stop('SUPABASE_URL은 https://프로젝트.supabase.co 형식이어야 합니다.');
if (cfg.KAKAO_URL && !/^https:\/\//.test(cfg.KAKAO_URL)) stop('KAKAO_URL은 https:// 로 시작해야 합니다.');
if (!(cfg.MAX_VIDEO_MB > 0)) stop('MAX_VIDEO_MB는 숫자여야 합니다.');

const out = path.join(__dirname, 'dist');
fs.rmSync(out, { recursive: true, force: true });
fs.cpSync(path.join(__dirname, 'public'), out, { recursive: true });
// 허용한 곳의 코드와 주소만 쓰도록 모든 페이지에 보안 정책을 넣음
const CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net; font-src https://cdn.jsdelivr.net; img-src 'self' data:; connect-src 'self' https://*.supabase.co; media-src https://*.supabase.co; frame-src https://www.youtube-nocookie.com; object-src 'none'; base-uri 'self'; form-action 'self'";
for (const f of fs.readdirSync(out).filter(f => f.endsWith('.html'))) {
  const p = path.join(out, f);
  fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace('<meta charset="utf-8">', '<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="' + CSP + '">'));
}
fs.writeFileSync(path.join(out, 'js', 'config.js'), 'window.CONFIG = ' + JSON.stringify(cfg, null, 2) + ';\n');
console.log(missing.length ? '배포 준비 완료 (Supabase 미연결: 예시 글로 표시)' : '배포 준비 완료 (Supabase 연결됨)');
if (!missing.length && !cfg.ADMIN_EMAIL) console.warn('ADMIN_EMAIL이 비어 있어 관리자 페이지는 아직 쓸 수 없습니다.');
