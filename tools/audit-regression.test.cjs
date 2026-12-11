const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');

function loadSnippet(file, startMarker, endMarker, extra = {}) {
  const src = read(file);
  const i = src.indexOf(startMarker);
  assert.ok(i >= 0, `${file}: marker ${startMarker} not found`);
  const j = src.indexOf(endMarker, i);
  assert.ok(j > i, `${file}: end marker ${endMarker} not found`);
  const sandbox = { console, ...extra };
  vm.createContext(sandbox);
  vm.runInContext('window=this;', sandbox);
  vm.runInContext(src.slice(i, j) + '\n;this.__exports={...this};', sandbox);
  return sandbox.__exports;
}

function lum(hex) {
  const rgb = hex.replace('#', '').match(/../g).map(h => parseInt(h, 16) / 255)
    .map(v => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
}
function contrast(a, b) {
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}

test('XSS: благодарность принимает только стикер из белого списка', () => {
  const { safeThxSticker } = loadSnippet('grow.js', 'const THX_ST=', 'const THX_PH=');
  assert.equal(safeThxSticker('🌟'), '🌟');
  assert.equal(safeThxSticker('<img src=x onerror=alert(1)>'), '💛');
  assert.equal(safeThxSticker('"><script>alert(1)</script>'), '💛');
  assert.equal(safeThxSticker(null), '💛');
});

test('XSS: ни одна благодарность не выводит сырой x.sticker', () => {
  for (const f of ['grow.js', 'today.js', 'prof.js']) {
    assert.ok(!/\$\{(?:x\.sticker|x\.sticker\|\|'💛')\}/.test(read(f)), `${f}: найден сырой вывод x.sticker`);
  }
});

test('XSS: фон питомца проходит проверку по списку GM_BGS', () => {
  const { safeCosBg } = loadSnippet('game.js', 'const GM_BGS=', 'const GM_COSL');
  assert.equal(safeCosBg('bg_forest'), 'bg_forest');
  assert.equal(safeCosBg('x" onpointerenter="alert(1)'), 'bg_meadow');
  assert.equal(safeCosBg('"><img src=x onerror=alert(1)>'), 'bg_meadow');
});

test('XSS: название блока ротации и фон питомца экранируются в шаблонах', () => {
  assert.ok(!/\$\{bl\.title\}/.test(read('app.js')), 'app.js: сырой bl.title');
  for (const f of ['pet25d.js', 'game.js']) {
    assert.ok(!/data-sc="\$\{bg\}"/.test(read(f)), `${f}: сырой bg в data-sc`);
  }
});

test('CSV: формулы и даты с =,+,-,@ нейтрализуются', () => {
  const { csvSafeCell } = loadSnippet('ext1.js', 'function csvSafeCell', 'function downloadCSV');
  assert.equal(csvSafeCell('=HYPERLINK("https://evil","x")'), "'=HYPERLINK(\"https://evil\",\"x\")");
  assert.equal(csvSafeCell('  +7 978 123-45-67'), "'  +7 978 123-45-67");
  assert.equal(csvSafeCell('@mention'), "'@mention");
  assert.equal(csvSafeCell('-5'), "'-5");
  assert.equal(csvSafeCell('Поломка карусели'), 'Поломка карусели');
  assert.equal(csvSafeCell(42), '42');
  assert.equal(csvSafeCell(''), '');
});

test('Время: parkToday возвращает московскую дату независимо от часового пояса машины', () => {
  const realNow = Date.now;
  // 2026-12-01 22:30 UTC = 2026-12-02 01:30 MSK
  class MockDate extends Date { constructor(...a) { super(...(a.length ? a : ['2026-12-01T22:30:00Z'])); } }
  const { parkToday } = loadSnippet('app.js', 'const DW_MSK_FMT=', 'window.parkToday=parkToday;', { Date: MockDate });
  Date.now = () => Date.parse('2026-12-01T22:30:00Z');
  try {
    assert.equal(parkToday(), '2026-12-02');
  } finally {
    Date.now = realNow;
  }
});

test('Гонка: заметка ротации сохраняет захваченный день и проверяет живой textarea', () => {
  const src = read('roted.js');
  const sv = src.slice(src.indexOf('const day=S.day,ta='), src.indexOf('function myShift'));
  assert.ok(/const day=S\.day/.test(sv), 'день не захвачен при рендере');
  assert.ok(/day,note:ta\.value/.test(sv), 'upsert не использует захваченные day и textarea');
  assert.ok(/ta\.isConnected/.test(sv), 'нет проверки isConnected');
});

test('Лоток: ошибка сохранения не даёт +5 сек и повторяет замороженный запрос', () => {
  const src = read('gold.js');
  const fn = src.slice(src.indexOf('async function goldFinish'), src.indexOf('function goldResult'));
  assert.ok(!/R\.time\s*=\s*5/.test(fn), 'goldFinish всё ещё добавляет +5 сек при ошибке');
  assert.ok(/JSON\.stringify\(payload\)|p_run:R\.id/.test(fn), 'payload не заморожен');
});

test('Дизайн: контраст цвета ошибки во всех тёмных карточках >= 4.5:1', () => {
  const css = read('styles.css');
  assert.ok(/--danger-text:/.test(css), 'нет токена --danger-text');
  const darkBase = css.match(/html\[data-dark="1"\]\{([^}]+)\}/)[1];
  const baseDanger = darkBase.match(/--danger-text:(#[0-9a-fA-F]{6})/)[1];
  const darkBlocks = [...css.matchAll(/html\[data-theme="[^"]+"\]\[data-dark="1"\]\{([^}]+)\}/g)];
  assert.ok(darkBlocks.length >= 2, 'не найдены тёмные тематические блоки');
  for (const m of darkBlocks) {
    const card = m[1].match(/--card:(#[0-9a-fA-F]{6})/);
    if (!card) continue;
    const danger = (m[1].match(/--danger-text:(#[0-9a-fA-F]{6})/) || [null, baseDanger])[1];
    const bg = m[1].match(/--bg:(#[0-9a-fA-F]{6})/)[1];
    assert.ok(contrast(danger, card[1]) >= 4.5, `контраст на карточке ${card[1]}: ${contrast(danger, card[1]).toFixed(2)}`);
    assert.ok(contrast(danger, bg) >= 4.5, `контраст на фоне ${bg}: ${contrast(danger, bg).toFixed(2)}`);
  }
});

test('Доступность входа: main-лендмарк, required, показ пароля и понятные запасные адреса', () => {
  assert.ok(/<main id="app">/.test(read('index.html')), 'нет <main id="app">');
  const app = read('app.js');
  const auth = app.slice(app.indexOf('function authView'), app.indexOf('const loginView'));
  assert.ok(/id="ph"[^>]*required/.test(auth), 'поле телефона без required');
  assert.ok(/id="pw"[^>]*required/.test(auth), 'поле пароля без required');
  assert.ok(/id="pw-show"/.test(auth), 'нет кнопки показа пароля');
  assert.ok(!/>запасной адрес<\/a>/.test(auth), 'остались одинаковые ссылки «запасной адрес»');
});

test('Дизайн: кнопки удаления не используют тёмно-красный #9b2c2c inline', () => {
  for (const f of ['app.js', 'dgx.js', 'ext1.js', 'ext2.js', 'ext3.js', 'ext4.js', 'myfiles.js']) {
    assert.ok(!/style="color:#9b2c2c/i.test(read(f)), `${f}: остался inline #9b2c2c`);
  }
  assert.ok(/\.btn\.ghost\.danger\{[^}]*var\(--danger-text\)/.test(read('styles.css')), 'нет стиля .btn.ghost.danger');
});

test('Устойчивость: аварийный экран при зависании загрузки index.html', () => {
  const html = read('index.html');
  assert.ok(/dw-boot-help/.test(html), 'нет блока аварийной помощи');
  assert.ok(/12000/.test(html), 'нет таймаута watchdog');
  assert.ok(/__dwReady/.test(html), 'watchdog не проверяет готовность приложения');
  assert.ok(/__dwReady\s*=\s*true/.test(read('app.js')), 'app.js не выставляет __dwReady');
});

test('Идемпотентность: гача сохраняет незавершённый запрос и предлагает повтор', () => {
  const src = read('gacha.js');
  assert.ok(/dw_gx_pending/.test(src), 'нет сохранения незавершённой крутки');
  assert.ok(/gxPending/.test(src), 'нет хелперов gxPending');
  const fn = src.slice(src.indexOf('const pull=gold=>'), src.indexOf('paint();\n}\n\n// ---------- ежедневные'));
  assert.ok(src.includes('const req=pending?pending.req:gxReq()'), 'крутка не переиспользует сохранённый req');
});

test('Анимация: сбой связи при проверке членства не показывает «Ждём подтверждения»', () => {
  const src = read('animation_home.js');
  const fn = src.slice(src.indexOf('async function animationTryEnter'), src.indexOf('async function animationHome'));
  assert.ok(/if\(r\.error\)\{[\s\S]*__dwReady\s*=\s*true/.test(fn), 'ошибка членства не показывает экран повтора');
});

test('Сервер и a11y: секрет /api/push, _headers в сборке и закрытие окон по Escape', () => {
  const push = read('functions/api/push.js');
  assert.ok(/PUSH_TRIGGER_SECRET/.test(push) && /x-push-secret/.test(push), 'push не поддерживает секрет триггера');
  assert.ok(/65536/.test(push), 'push без лимита размера тела');
  const headers = read('_headers');
  assert.ok(/X-Content-Type-Options:\s*nosniff/.test(headers), 'нет nosniff в _headers');
  assert.ok(/frame-ancestors/.test(headers), 'нет защиты от встраивания в _headers');
  assert.ok(/_headers/.test(read('tools/build-public.cjs')), 'build-public не копирует _headers');
  assert.ok(/e\.key==='Escape'/.test(read('app.js')), 'app.js не закрывает оверлеи по Escape');
});
