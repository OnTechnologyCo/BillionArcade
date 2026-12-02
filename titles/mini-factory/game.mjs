import { COLS, DIRS, PRODUCTS, MACHINES, MISSIONS, DEPOSITS, tileIndex, rowsFor, unlocked, goalFor, goalDone, newGame, place, clearFactory, upgrade, claimMission, validateState, step } from './engine.mjs';
const $ = id => document.getElementById(id);
const arrows = ['→', '↓', '←', '↑'];
const homeSvg = '<svg viewBox="0 0 24 24"><path d="M3 11 12 3l9 8M5 10v10h5v-6h4v6h5V10" stroke-linecap="round" stroke-linejoin="round"/></svg>';
document.querySelectorAll('.home').forEach(el => el.innerHTML = homeSvg);
const shapes = {
  belt: '<rect x="3" y="5" width="26" height="22" rx="5" fill="#8fa5b4"/><rect x="5" y="8" width="22" height="16" rx="3" fill="#334850"/><path d="m10 11 5 5-5 5m7-10 5 5-5 5" fill="none" stroke="#b5cbd0" stroke-width="2"/>',
  miner: '<rect x="4" y="7" width="24" height="21" rx="5" fill="#efa45a"/><path d="M8 7h16v7H8z" fill="#fbdc99"/><path d="m13 16 6 0-1 8-2 3-2-3z" fill="#72573f"/><path d="M10 19h12m-11 3h10" stroke="#f2d2aa" stroke-width="2"/>',
  furnace: '<rect x="4" y="6" width="24" height="22" rx="5" fill="#f28572"/><rect x="8" y="2" width="6" height="7" rx="1" fill="#c8d7ce"/><rect x="8" y="12" width="16" height="12" rx="4" fill="#773f36"/><path d="M16 23c-8-1-4-7-2-9 0 3 3 2 2-3 7 6 8 10 0 12" fill="#ffc77b"/>',
  press: '<rect x="4" y="6" width="24" height="22" rx="5" fill="#83b9ec"/><path d="M10 11v12m12-12v12" stroke="#395d7b" stroke-width="3"/><rect x="8" y="11" width="16" height="5" rx="2" fill="#e0eddf"/><rect x="9" y="21" width="14" height="3" rx="1" fill="#385a71"/>',
  assembler: '<rect x="4" y="6" width="24" height="22" rx="5" fill="#86d6af"/><rect x="8" y="12" width="16" height="12" rx="4" fill="#315f50"/><path d="M16 12V8" stroke="#edf4d5" stroke-width="2"/><circle cx="16" cy="8" r="2" fill="#ffe5a0"/><circle cx="12" cy="17" r="2" fill="#ccf7bd"/><circle cx="20" cy="17" r="2" fill="#ccf7bd"/><path d="M13 21h6" stroke="#a4deba"/>',
  dock: '<rect x="4" y="6" width="24" height="22" rx="5" fill="#b3a3ec"/><rect x="8" y="11" width="16" height="14" rx="2" fill="#5c5680"/><path d="M8 14h16M8 17h16M8 20h16" stroke="#b6aadf"/><path d="m12 6 4-4 4 4" stroke="#dcd4f7" stroke-width="2" fill="none"/>',
  erase: '<path d="m7 21 12-16 10 8-12 16H9l-5-4z" fill="#daa69b"/><path d="m7 21 9-12 10 8-9 12H9l-5-4z" fill="#f5cdb2"/><path d="m9 18 10 8" stroke="#ad7f71" stroke-width="2"/>',
  inspect: '<circle cx="14" cy="14" r="9" fill="none" stroke="#b2cdd2" stroke-width="4"/><path d="m21 21 8 8" stroke="#b2cdd2" stroke-width="4"/><path d="M14 9v10m-5-5h10" stroke="#b2cdd2" stroke-width="2"/>'
};
const icon = type => `<svg viewBox="0 0 32 32" aria-hidden="true">${shapes[type]}</svg>`;
const toolOrder = ['belt', 'miner', 'furnace', 'press', 'assembler', 'dock', 'erase', 'inspect'];
let storageFailed = false, saveEnabled = true, damagedSave = false;
const storage = {
  get(key) { try { return localStorage.getItem(key); } catch { storageFailed = true; return null; } },
  set(key, value) { try { localStorage.setItem(key, value); return true; } catch { storageFailed = true; return false; } }
};
function loadProfile() {
  const fresh = { version: 1, sound: true, best: 0, sessions: {} };
  const raw = storage.get('mf_save'); if (!raw) return fresh;
  try {
    const p = JSON.parse(raw);
    if (p.version !== 1 || typeof p.sound !== 'boolean' || !Number.isInteger(p.best) || p.best < 0 || p.best > 20 || !p.sessions || typeof p.sessions !== 'object') throw Error('Invalid profile');
    for (const [mode, s] of Object.entries(p.sessions)) if (!['campaign', 'sandbox'].includes(mode) || !validateState(s, mode)) throw Error('Invalid factory');
    return p;
  } catch {
    storage.set('mf_corrupt_backup', raw); damagedSave = true; return fresh;
  }
}
let profile = loadProfile(), sim = null, playing = false, paused = true, tool = 'belt', direction = 0, selectedCell = null;
let audioContext = null, lastSound = 0, lastFrame = 0, accumulator = 0, uiTimer = 0, saveTimer = 0, visualTime = 0;
let pointer = null, hoverCell = null, toastTimer, lastFocus = null, modalKind = '';
const canvas = $('board'), ctx = canvas.getContext('2d'), particles = [];
const metrics = { frames: 0, totalMs: 0, maxMs: 0, errors: 0, maxParticles: 0 };
let tileSize = 42, boardWidth = 336, boardHeight = 252;
function save() {
  if (!saveEnabled) return;
  if (sim) profile.sessions[sim.mode] = sim;
  storage.set('mf_save', JSON.stringify(profile)); storage.set('mf_best', String(profile.best));
}
function toast(message) {
  $('toast').textContent = message; $('toast').classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').classList.remove('show'), 2600);
}
function sound(kind = 'place') {
  if (!profile.sound || performance.now() - lastSound < 90) return;
  try {
    audioContext ??= new (window.AudioContext || window.webkitAudioContext)();
    if (audioContext.state === 'suspended') audioContext.resume().catch(() => {});
    lastSound = performance.now();
    const osc = audioContext.createOscillator(), gain = audioContext.createGain(), t = audioContext.currentTime;
    const freq = { place: 340, ship: 710, win: 880, rotate: 450, error: 160 }[kind] || 340;
    osc.type = 'sine'; osc.frequency.setValueAtTime(freq, t); osc.frequency.exponentialRampToValueAtTime(freq * 1.35, t + .09);
    gain.gain.setValueAtTime(.0001, t); gain.gain.exponentialRampToValueAtTime(.055, t + .01); gain.gain.exponentialRampToValueAtTime(.0001, t + .16);
    osc.connect(gain); gain.connect(audioContext.destination); osc.start(t); osc.stop(t + .18);
  } catch { /* 오디오가 막혀도 게임은 진행한다. */ }
}
function refreshSound() {
  document.querySelectorAll('.sound').forEach(el => {
    el.innerHTML = `<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z"/>${profile.sound ? '<path d="M16 8c3 2 3 6 0 8m3-11c5 4 5 10 0 14"/>' : '<path d="m17 9 5 6m0-6-5 6"/>'}</svg>`;
    el.setAttribute('aria-label', profile.sound ? '소리 끄기' : '소리 켜기');
  });
}
function toggleSound() { profile.sound = !profile.sound; refreshSound(); save(); if (profile.sound) sound(); }
document.querySelectorAll('.sound').forEach(el => el.onclick = toggleSound);
function updateMenu() {
  const stored = profile.sessions.campaign;
  $('campaign').innerHTML = stored ? `이어서 생산하기 <span>${stored.finished ? '완료 ✓' : '주문 ' + String(stored.mission + 1).padStart(2, '0') + ' →'}</span>` : '공장 문 열기 <span>→</span>';
  $('saveNote').textContent = storageFailed ? '이 브라우저에서는 저장이 제한됩니다 · 현재 플레이 가능' : damagedSave ? '손상된 저장을 백업했어요 · 새 공장을 시작할 수 있어요' : '자동 저장 · 터치와 마우스 지원';
}
function launch(mode) {
  sim = profile.sessions[mode] || newGame(mode); profile.sessions[mode] = sim;
  playing = true; paused = false; tool = 'belt'; direction = 0; selectedCell = null; particles.length = 0;
  $('menu').hidden = true; $('play').hidden = false; $('modal').hidden = true; modalKind = '';
  renderTools(); updateUI(); resizeBoard(); save();
  if (sim.finished) showFinished(); else if (goalDone(sim)) showWin();
  if (storageFailed) toast('저장이 제한되어 있어요. 창을 닫으면 진행을 잃을 수 있어요.');
}
$('campaign').onclick = () => launch('campaign'); $('sandbox').onclick = () => launch('sandbox');
function menu() { save(); playing = false; paused = true; sim = null; $('modal').hidden = true; modalKind = ''; $('play').hidden = true; $('menu').hidden = false; updateMenu(); }
function showModal(title, body, actions = [], kind = 'info', kicker = '미니 팩토리') {
  paused = true; pointer = null; lastFocus = document.activeElement; modalKind = kind;
  $('modalTitle').textContent = title; $('modalKicker').textContent = kicker; $('modalBody').innerHTML = body;
  $('modalActions').replaceChildren();
  for (const a of actions) {
    const el = document.createElement(a.href ? 'a' : 'button'); el.textContent = a.text;
    if (a.href) el.href = a.href; else { el.className = a.primary ? 'primary' : 'secondary'; el.onclick = a.run; }
    $('modalActions').append(el);
  }
  $('modalClose').hidden = kind === 'win' || kind === 'finished'; $('modal').hidden = false;
  requestAnimationFrame(() => ($('modalClose').hidden ? $('modalActions').querySelector('button') : $('modalClose')).focus({ preventScroll: true }));
  save(); updateUI();
}
function closeModal() {
  if (modalKind === 'win' || modalKind === 'finished') return;
  $('modal').hidden = true; modalKind = ''; paused = !playing; accumulator = 0;
  if (lastFocus?.isConnected && !lastFocus.closest('[hidden]')) lastFocus.focus({ preventScroll: true });
  updateUI();
}
$('modalClose').onclick = closeModal;
function showPause() {
  if (!playing || !$('modal').hidden) return;
  showModal('잠깐, 쉬어 가요', '<p>공장을 안전하게 멈췄어요.<br>배치와 생산 진행은 자동으로 저장됩니다.</p>', [
    { text: '생산 계속하기 →', primary: true, run: closeModal },
    { text: '게임 시작 화면', run: menu }, { text: '⌂ 아케이드 홈', href: '/' }
  ], 'pause', '일시정지');
}
$('pause').onclick = showPause;
function help() {
  showModal('작은 공장, 시작하기', '<div class="step"><b>1</b><div><strong>도구를 고르고 칸을 누르세요</strong><br>컨베이어는 드래그로 연결해요. 주황 광맥에는 채굴기를 놓아요.</div></div><div class="step"><b>2</b><div><strong>화살표는 제품이 나가는 방향</strong><br>회전 버튼이나 R 키로 출구를 돌려요. 막히면 제품이 기다려요.</div></div><div class="step"><b>3</b><div><strong>기계를 순서대로 연결하세요</strong><br>채굴 → 제련(철판) → 프레스(기어) → 조립(로봇) → 출하</div></div><div class="step"><b>4</b><div><strong>주문을 완료하면 공장이 성장해요</strong><br>회수 시 건설비 전액 환급. 설정에서 속도 연구와 공장 비우기가 가능해요.</div></div><p class="quiet">PC: 1~6 도구 선택 · R 회전 · 스페이스 일시정지<br>별 3개: 3분 이내 · 별 2개: 6분 이내 · 이후 별 1개<br>시간이 지나도 주문은 실패하지 않아요.</p>', [{ text: '좋아요, 시작해요', primary: true, run: closeModal }], 'help', '플레이 가이드');
}
$('menuHelp').onclick = help; $('help').onclick = help;
$('credits').onclick = () => showModal('제작 정보', '<p>미니 팩토리 1.0.0<br>억만 아케이드용 독립 제작 게임</p><p>게임 코드·기계 그림·썸네일은 이 프로젝트를 위해 AI의 도움을 받아 새로 작성했습니다. 효과음은 브라우저에서 합성하고, 글꼴은 기기의 시스템 글꼴을 사용합니다.</p><p>외부 게임 코드·모델·음원·이미지는 포함하지 않았습니다. 상세 제작 이력은 패키지의 CREDITS.txt와 RIGHTS_MANIFEST.json에 기록되어 있습니다.</p>', [{ text: '닫기', primary: true, run: closeModal }], 'credits');
function research() {
  if (sim.upgrade >= 2) { toast('최고 속도 연구가 완료됐어요.'); return; }
  if (!upgrade(sim)) { toast('연구에 필요한 코인이 부족해요.'); return; }
  sound('win'); toast('모든 기계의 생산 속도가 빨라졌어요!'); save(); updateUI();
  if (modalKind === 'settings') settings();
}
function settings() {
  if (!sim) return;
  showModal('공장 설정', `<div class="setting-row"><span>효과음</span><button id="settingSound">${profile.sound ? '켜짐' : '꺼짐'}</button></div><div class="setting-row"><span>생산 속도 <b>${(1 + sim.upgrade * .4).toFixed(1)}배</b></span><button id="settingUpgrade" ${sim.upgrade === 2 ? 'disabled' : ''}>${sim.upgrade === 2 ? '연구 완료' : '연구 · ' + [220, 480][sim.upgrade] + ' 코인'}</button></div><p>작업장 ${COLS} × ${rowsFor(sim)} · 누적 출하 ${sim.totalShipped.toLocaleString()}개<br>창을 떠나면 자동으로 일시정지됩니다.</p>`, [
    { text: '생산 계속하기', primary: true, run: closeModal },
    { text: '공장 비우기 · 건설비 전액 환급', run: confirmClear },
    { text: '현재 모드 처음부터 시작', run: confirmReset },
    { text: '게임 시작 화면', run: menu }, { text: '⌂ 아케이드 홈', href: '/' }
  ], 'settings', '잠시 생산을 멈췄어요');
  $('settingSound').onclick = () => { toggleSound(); $('settingSound').textContent = profile.sound ? '켜짐' : '꺼짐'; };
  $('settingUpgrade').onclick = research;
}
$('settings').onclick = settings; $('research').onclick = research;
function confirmClear() {
  showModal('작업장을 비울까요?', '<p>모든 기계를 회수하고 건설비를 전액 돌려받아요. 운반·가공 중인 제품은 사라지며, 완료한 주문과 코인·연구는 유지됩니다.</p>', [
    { text: '기계 회수하기', primary: true, run: () => { clearFactory(sim); selectedCell = null; save(); closeModal(); toast('건설비를 돌려받았어요. 새 라인을 만들어 보세요.'); } },
    { text: '취소', run: settings }
  ], 'confirm');
}
function confirmReset() {
  showModal('새 공장을 시작할까요?', '<p>현재 모드의 배치와 코인·주문 진행을 초기화합니다. 다른 모드의 공장과 최고 완료 기록은 유지됩니다.</p>', [
    { text: '처음부터 시작', primary: true, run: () => { const mode = sim.mode; profile.sessions[mode] = newGame(mode); launch(mode); } },
    { text: '취소', run: settings }
  ], 'confirm');
}
$('missions').onclick = () => {
  if (sim.mode === 'sandbox') {
    showModal('마음껏 설계하세요', '<p>모든 기계와 가장 넓은 작업장이 열려 있어요. 주문 제한 없이 모든 제품을 판매하고 나만의 생산 라인을 설계하세요.</p>', [{ text: '계속 건설하기', primary: true, run: closeModal }], 'missions'); return;
  }
  showModal('스무 장의 주문서', '<div class="mission-list">' + MISSIONS.map(m => `<div class="mission-cell ${sim.stars[m.index] ? 'done' : sim.mission === m.index ? 'current' : ''}">${m.index + 1}<small>${sim.stars[m.index] ? '★'.repeat(sim.stars[m.index]) : sim.mission === m.index ? '진행 중' : '잠김'}</small></div>`).join('') + '</div><p>주문을 순서대로 완료하면 기계와 작업장이 열립니다.</p>', [{ text: '공장으로 돌아가기', primary: true, run: closeModal }], 'missions', '주문 진행');
};
function showWin() {
  if (modalKind === 'win') return;
  const m = goalFor(sim), stars = sim.elapsed <= 180 ? 3 : sim.elapsed <= 360 ? 2 : 1;
  sound('win');
  showModal(m.index === 19 ? '우리 공장, 해냈어요!' : '주문 납품 완료!', `<div class="stars">${'★'.repeat(stars)}<span style="opacity:.2">${'★'.repeat(3 - stars)}</span></div><p style="text-align:center">${m.title}<br>작은 기계들이 또 하나의 주문을 완성했어요.</p><div class="reward"><span>주문 완료 보너스</span><b>+${m.reward} 코인</b></div>`, [{ text: m.index === 19 ? '공장 완성하기 →' : '다음 주문 받기 →', primary: true, run: () => {
    const result = claimMission(sim); if (!result) return;
    profile.best = Math.max(profile.best, result.index + 1); save();
    $('modal').hidden = true; modalKind = ''; paused = false; renderTools(); updateUI(); resizeBoard();
    if (sim.finished) showFinished(); else toast(goalFor(sim).tip);
  } }], 'win', `주문 ${String(m.index + 1).padStart(2, '0')} / 20`);
}
function showFinished() {
  showModal('나만의 공장 완성', `<div class="stars">★ ★ ★</div><p style="text-align:center">20개 주문을 모두 완료했어요!<br>획득한 별 ${sim.stars.reduce((a, b) => a + b, 0)} / 60<br>자유 건설에서 더 큰 아이디어를 펼쳐 보세요.</p>`, [
    { text: '자유 건설 시작 →', primary: true, run: () => launch('sandbox') }, { text: '게임 시작 화면', run: menu }, { text: '⌂ 아케이드 홈', href: '/' }
  ], 'finished', '축하합니다');
}
function chooseTool(type) {
  if (MACHINES[type] && !unlocked(sim, type)) return;
  tool = type; selectedCell = null; renderTools(); updateUI();
}
function renderTools() {
  $('tools').innerHTML = toolOrder.map((type, i) => {
    const m = MACHINES[type], enabled = !m || unlocked(sim, type), label = m?.name || (type === 'erase' ? '회수' : '살펴보기');
    return `<button class="tool ${type === tool ? 'selected' : ''}" data-tool="${type}" ${enabled ? '' : 'disabled'} aria-pressed="${type === tool}" aria-label="${label}">${icon(type)}<span><strong>${label}</strong><small>${!enabled ? '주문 ' + (m.unlock + 1) : m ? m.cost + ' 코인' : type === 'erase' ? '전액 환급' : '기계 상태'}</small></span></button>`;
  }).join('');
  document.querySelectorAll('[data-tool]').forEach(el => el.onclick = () => chooseTool(el.dataset.tool));
}
function updateUI() {
  if (!sim || !playing) return;
  $('money').textContent = Math.floor(sim.money).toLocaleString();
  $('modeLabel').textContent = sim.mode === 'campaign' ? '주문을 완성하는 작은 공장' : '자유롭게 연결하는 공장';
  $('missionTag').textContent = sim.mode === 'campaign' ? `주문 ${String(sim.mission + 1).padStart(2, '0')} / 20` : '자유 건설 · 모든 기계 해금';
  $('missionTitle').textContent = sim.mode === 'campaign' ? goalFor(sim).title : '나만의 생산 라인';
  $('goals').innerHTML = sim.mode === 'campaign' ? Object.entries(goalFor(sim).goals).map(([key, target]) => `<div class="goal"><div class="goal-label"><span>${PRODUCTS[key].name}</span><b>${Math.min(sim.delivered[key] || 0, target)} / ${target}</b></div><div class="bar"><div style="width:${Math.min(100, (sim.delivered[key] || 0) / target * 100)}%"></div></div>`).join('') : `<div class="goal"><div class="goal-label"><span>누적 출하 ${sim.totalShipped}개</span><b>수입 ${sim.totalEarned.toLocaleString()} 코인</b></div><div class="bar"><div style="width:100%"></div></div>`;
  $('tip').textContent = sim.mode === 'campaign' ? goalFor(sim).tip : '주문 제한 없이 모든 제품을 판매할 수 있어요. 세 광맥을 연결해 나만의 공장을 만들어 보세요.';
  $('totalShip').textContent = sim.totalShipped.toLocaleString() + '개';
  $('speedLabel').textContent = (1 + sim.upgrade * .4).toFixed(1) + '배';
  $('research').textContent = sim.upgrade === 2 ? '최고 속도 연구 완료' : `속도 연구 · ${[220, 480][sim.upgrade]} 코인`;
  $('research').disabled = sim.upgrade === 2;
  $('floorSize').textContent = `${COLS} × ${rowsFor(sim)} 작업장`;
  $('runState').textContent = paused ? '잠시 쉬는 중' : '생산 중';
  $('toolHint').textContent = MACHINES[tool]?.hint || (tool === 'erase' ? '기계 회수 · 건설비 전액 환급' : '기계를 누르면 상태와 출구를 볼 수 있어요');
  $('rotate').innerHTML = `출구 <b>${arrows[direction]}</b> <small>회전</small>`;
  if (!selectedCell) $('boardHint').textContent = sim.mode === 'campaign' && sim.mission === 0 && !sim.grid[tileIndex(2, 2)] ? '반짝이는 빈칸에 컨베이어를 놓으세요' : '드래그로 길 연결 · 회전으로 출구 변경';
  if (selectedCell) describeCell(selectedCell.x, selectedCell.y);
}
function describeCell(x, y) {
  const tile = sim.grid[tileIndex(x, y)];
  if (!tile) { $('boardHint').textContent = DEPOSITS.some(p => p.x === x && p.y === y) ? '철광석 광맥 · 채굴기를 놓을 수 있어요' : '빈 작업장 · 도구를 선택해 설치하세요'; return; }
  const m = MACHINES[tile.type];
  $('boardHint').textContent = `${m.name} · ${tile.item ? PRODUCTS[tile.item].name + (tile.timer > 0 ? ' 작업 중' : ' 이동 대기') : '준비 중'} · 출구 ${arrows[tile.dir]}`;
}
function rotate() {
  direction = (direction + 1) % 4;
  if (selectedCell && !['erase'].includes(tool)) {
    const t = sim.grid[tileIndex(selectedCell.x, selectedCell.y)]; if (t) t.dir = direction;
  }
  sound('rotate'); updateUI(); save();
}
$('rotate').onclick = rotate;
function resizeBoard() {
  if (!playing || !sim) return;
  const rect = $('canvasWrap').getBoundingClientRect(), rows = rowsFor(sim);
  tileSize = Math.max(10, Math.floor(Math.min(rect.width / COLS, (rect.height - 8) / rows)));
  boardWidth = tileSize * COLS; boardHeight = tileSize * rows;
  const dpr = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(boardWidth * dpr); canvas.height = Math.round(boardHeight * dpr);
  canvas.style.width = boardWidth + 'px'; canvas.style.height = boardHeight + 'px';
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  draw();
}
new ResizeObserver(resizeBoard).observe($('canvasWrap'));
window.addEventListener('resize', resizeBoard);
function cellAt(e) {
  const rect = canvas.getBoundingClientRect();
  const x = Math.floor((e.clientX - rect.left) / (rect.width / COLS)), y = Math.floor((e.clientY - rect.top) / (rect.height / rowsFor(sim)));
  return x >= 0 && x < COLS && y >= 0 && y < rowsFor(sim) ? { x, y } : null;
}
function buildAt(cell, dragging = false) {
  if (!cell) return;
  selectedCell = cell;
  if (tool === 'inspect') {
    const t = sim.grid[tileIndex(cell.x, cell.y)]; if (t) direction = t.dir;
    describeCell(cell.x, cell.y); updateUI(); return;
  }
  if (dragging && tool === 'belt') {
    const existing = sim.grid[tileIndex(cell.x, cell.y)];
    if (existing && existing.type !== 'belt') return;
  }
  const result = place(sim, cell.x, cell.y, tool, direction);
  if (!result.ok) { toast(result.reason); sound('error'); }
  else sound('place');
  updateUI();
}
canvas.addEventListener('pointerdown', e => {
  if (!playing || paused || e.button !== 0 || pointer) return;
  const cell = cellAt(e); if (!cell) return;
  e.preventDefault(); canvas.setPointerCapture(e.pointerId); pointer = { id: e.pointerId, cell }; buildAt(cell);
});
canvas.addEventListener('pointermove', e => {
  if (!sim || paused) return;
  hoverCell = cellAt(e);
  if (!pointer || pointer.id !== e.pointerId || !hoverCell || !['belt', 'erase'].includes(tool)) return;
  e.preventDefault();
  let { x, y } = pointer.cell; const target = hoverCell;
  while (x !== target.x || y !== target.y) {
    const dx = x !== target.x ? Math.sign(target.x - x) : 0, dy = dx ? 0 : Math.sign(target.y - y);
    if (tool === 'belt') {
      direction = DIRS.findIndex(d => d[0] === dx && d[1] === dy);
      const old = sim.grid[tileIndex(x, y)]; if (old?.type === 'belt') old.dir = direction;
    }
    x += dx; y += dy; buildAt({ x, y }, true);
  }
  pointer.cell = { ...target };
});
function releasePointer(e) { if (pointer?.id === e.pointerId) { pointer = null; save(); } }
canvas.addEventListener('pointerup', releasePointer); canvas.addEventListener('pointercancel', releasePointer);
canvas.addEventListener('lostpointercapture', () => { pointer = null; });
canvas.addEventListener('pointerleave', () => { hoverCell = null; });
canvas.addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('keydown', e => {
  if (!$('modal').hidden) {
    if (e.key === 'Escape') { e.preventDefault(); closeModal(); }
    if (e.key === 'Tab') {
      const items = [...$('modal').querySelectorAll('button:not(:disabled),a[href]')].filter(el => !el.hidden && el.getClientRects().length);
      const first = items[0], last = items.at(-1);
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last?.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); }
    }
    return;
  }
  if (!playing) return;
  if (e.code === 'Space' || e.key === 'Escape') { e.preventDefault(); showPause(); }
  else if (e.key.toLowerCase() === 'r') { e.preventDefault(); rotate(); }
  else if (/^[1-6]$/.test(e.key)) { e.preventDefault(); chooseTool(toolOrder[Number(e.key) - 1]); }
});
window.addEventListener('blur', showPause);
document.addEventListener('visibilitychange', () => { if (document.hidden) { save(); showPause(); } });
window.addEventListener('pagehide', save);
// 그래픽은 코드로 독립 제작하며 캔버스 상태를 매 프레임 복원한다.
function rect(x, y, w, h, r, fill) {
  ctx.fillStyle = fill; ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill();
}
function circle(x, y, r, fill) { ctx.fillStyle = fill; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
function arrowMark(x, y, dir, color, scale = 1) {
  const [dx, dy] = DIRS[dir], px = -dy, py = dx;
  ctx.strokeStyle = color; ctx.lineWidth = 1.8 * scale; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x - dx * 4 * scale, y - dy * 4 * scale); ctx.lineTo(x + dx * 4 * scale, y + dy * 4 * scale);
  ctx.moveTo(x + (dx * 1 - px * 3) * scale, y + (dy * 1 - py * 3) * scale); ctx.lineTo(x + dx * 4 * scale, y + dy * 4 * scale); ctx.lineTo(x + (dx * 1 + px * 3) * scale, y + (dy * 1 + py * 3) * scale); ctx.stroke();
}
function drawProduct(item, x, y, scale = 1) {
  if (item === 'ore') {
    ctx.fillStyle = '#69472f'; ctx.beginPath(); ctx.moveTo(x - 7 * scale, y + 2 * scale); ctx.lineTo(x - 2 * scale, y - 6 * scale); ctx.lineTo(x + 5 * scale, y - 5 * scale); ctx.lineTo(x + 8 * scale, y + 3 * scale); ctx.lineTo(x, y + 7 * scale); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f4ab6e'; ctx.beginPath(); ctx.moveTo(x - 6 * scale, y); ctx.lineTo(x - 2 * scale, y - 7 * scale); ctx.lineTo(x + 5 * scale, y - 6 * scale); ctx.lineTo(x + 6 * scale, y + 1 * scale); ctx.lineTo(x, y + 4 * scale); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#ffce8f'; ctx.lineWidth = scale; ctx.beginPath(); ctx.moveTo(x - 2 * scale, y - 4 * scale); ctx.lineTo(x + 2 * scale, y); ctx.lineTo(x + 4 * scale, y - 3 * scale); ctx.stroke();
  } else if (item === 'plate') {
    rect(x - 7 * scale, y - 5 * scale, 14 * scale, 12 * scale, 2 * scale, '#477897');
    rect(x - 7 * scale, y - 7 * scale, 14 * scale, 10 * scale, 2 * scale, '#a6dff6');
    rect(x - 5 * scale, y - 5 * scale, 10 * scale, 2 * scale, scale, '#e2f3ec');
  } else if (item === 'gear') {
    ctx.fillStyle = '#ffc467'; ctx.beginPath();
    for (let j = 0; j < 32; j++) { const a = j / 32 * Math.PI * 2, r = (j % 4 < 2 ? 8 : 6) * scale; const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r; if (!j) ctx.moveTo(px, py); else ctx.lineTo(px, py); }
    ctx.closePath(); ctx.fill(); circle(x, y, 3 * scale, '#795d3c'); circle(x - scale, y - scale, 1.6 * scale, '#f9e2a0');
  } else {
    rect(x - 7 * scale, y - 6 * scale, 14 * scale, 13 * scale, 4 * scale, '#8de4b1');
    rect(x - 5 * scale, y - 3 * scale, 10 * scale, 5 * scale, 2 * scale, '#244e43');
    circle(x - 2.5 * scale, y - .5 * scale, scale, '#e5efbc'); circle(x + 2.5 * scale, y - .5 * scale, scale, '#e5efbc');
    ctx.strokeStyle = '#c5edc6'; ctx.lineWidth = scale; ctx.beginPath(); ctx.moveTo(x, y - 6 * scale); ctx.lineTo(x, y - 9 * scale); ctx.stroke(); circle(x, y - 9 * scale, 1.5 * scale, '#ffca72');
  }
}
function drawMachine(t, px, py, size) {
  const k = size / 48, cx = px + size / 2, cy = py + size / 2, m = MACHINES[t.type];
  if (t.type === 'belt') {
    rect(px + 3*k, py + 5*k, size - 6*k, size - 8*k, 5*k, '#172e32');
    rect(px + 3*k, py + 3*k, size - 6*k, size - 9*k, 5*k, '#6b8986');
    rect(px + 7*k, py + 6*k, size - 14*k, size - 15*k, 3*k, '#304a4b');
    ctx.save(); ctx.translate(cx, cy - 2*k); ctx.rotate(t.dir * Math.PI/2);
    ctx.beginPath(); ctx.rect(-15*k, -15*k, 30*k, 30*k); ctx.clip();
    ctx.strokeStyle = '#819c934b'; ctx.lineWidth = 2*k;
    for (let n = -3; n < 5; n++) { const a = (n * 11 + (paused ? 0 : visualTime * 17) % 11) * k; ctx.beginPath(); ctx.moveTo(a - 20*k, -12*k); ctx.lineTo(a - 13*k, 0); ctx.lineTo(a - 20*k, 12*k); ctx.stroke(); }
    ctx.restore();
    if (!t.item) arrowMark(cx, cy-2*k, t.dir, '#b4cbb685', k);
  } else {
    const bounce = t.item && t.timer > 0 && !paused ? Math.sin(visualTime * 12) * .55*k : 0;
    rect(px+3*k, py+9*k, size-6*k, size-10*k, 7*k, '#152f2f80');
    rect(px+4*k, py+6*k+bounce, size-8*k, size-9*k, 6*k, '#284640');
    const g = ctx.createLinearGradient(px, py, px, py+size); g.addColorStop(0, m.color); g.addColorStop(1, m.color+'bb');
    rect(px+4*k, py+3*k+bounce, size-8*k, size-12*k, 6*k, g);
    rect(px+7*k, py+5*k+bounce, size-14*k, 3*k, 2*k, '#fff4');
    if (t.type === 'miner') {
      rect(px+11*k, py+12*k, 26*k, 21*k, 4*k, '#6b593e');
      ctx.fillStyle = '#e4d9b2'; ctx.beginPath(); ctx.moveTo(cx-7*k,py+14*k); ctx.lineTo(cx+7*k,py+14*k); ctx.lineTo(cx+4*k,py+27*k); ctx.lineTo(cx,py+33*k); ctx.lineTo(cx-4*k,py+27*k); ctx.closePath(); ctx.fill();
      ctx.strokeStyle='#857854';ctx.lineWidth=2*k;for(let n=0;n<3;n++){ctx.beginPath();ctx.moveTo(cx-5*k,py+(18+n*4)*k);ctx.lineTo(cx+5*k,py+(15+n*4)*k);ctx.stroke();}
    } else if (t.type === 'furnace') {
      rect(px+8*k,py+0*k,8*k,11*k,2*k,'#bac7b2');
      rect(px+11*k,py+13*k,26*k,19*k,5*k,'#733e35');
      circle(cx,py+24*k,(7+(t.item&&!paused?Math.sin(visualTime*8):0))*k,'#f3a553');circle(cx+2*k,py+24*k,4*k,'#ffe2a4');
    } else if (t.type === 'press') {
      rect(px+12*k,py+13*k,4*k,19*k,k,'#305169');rect(px+32*k,py+13*k,4*k,19*k,k,'#305169');
      const down=t.item&&!paused?(1+Math.sin(visualTime*5))*3*k:0;
      rect(px+10*k,py+12*k+down,28*k,7*k,2*k,'#d7e3cf');rect(px+10*k,py+29*k,28*k,4*k,2*k,'#38576e');
    } else if (t.type === 'assembler') {
      rect(px+11*k,py+14*k,26*k,18*k,5*k,'#315b4e');circle(cx-6*k,py+21*k,2.7*k,'#c5f0b1');circle(cx+6*k,py+21*k,2.7*k,'#c5f0b1');
      rect(cx-5*k,py+27*k,10*k,1.4*k,k,'#9acb9c');rect(cx-k,py+8*k,2*k,6*k,k,'#d4ecc4');circle(cx,py+8*k,2*k,'#ffe296');
    } else {
      rect(px+10*k,py+12*k,28*k,24*k,3*k,'#565774');
      for(let n=0;n<4;n++)rect(px+12*k,py+(14+n*5)*k,24*k,2*k,k,'#a5a5c7');
      rect(px+18*k,py+5*k,12*k,4*k,k,'#edf1cf');
    }
    const [dx,dy]=DIRS[t.dir];circle(cx+dx*18*k,cy+dy*18*k,6*k,'#143531');arrowMark(cx+dx*18*k,cy+dy*18*k,t.dir,'#d7efc8',.7*k);
    circle(px+8*k,py+35*k,1.3*k,t.item?'#efffc5':'#355747');
  }
  if (t.item) {
    let ix=cx,iy=cy;
    if(t.type==='belt'){const frac=1-Math.min(1,t.timer/MACHINES.belt.duration),[dx,dy]=DIRS[t.dir];ix+=(frac-.5)*size*.55*dx;iy+=(frac-.5)*size*.55*dy-2*k;}
    else {ix=px+size-10*k;iy=py+12*k;circle(ix,iy,10*k,'#0a2324cc');}
    drawProduct(t.item,ix,iy,(t.type==='belt'?1:.7)*k);
  }
}
function draw() {
  if (!sim || !playing) return;
  ctx.clearRect(0,0,boardWidth,boardHeight);ctx.globalAlpha=1;
  const size=tileSize,rows=rowsFor(sim),k=size/48;
  for(let y=0;y<rows;y++)for(let x=0;x<COLS;x++){
    const px=x*size,py=y*size;
    rect(px+1,py+1,size-2,size-2,4*k,(x+y)%2?'#72927a':'#7b9b82');
    rect(px+2,py+2,size-4,1,0,'#b8cba22a');
    if(DEPOSITS.some(p=>p.x===x&&p.y===y)){
      rect(px+4*k,py+4*k,size-8*k,size-8*k,5*k,'#92724e');
      for(let j=0;j<5;j++){const a=j*1.6;circle(px+size/2+Math.sin(a)*size*.22,py+size/2+Math.cos(a)*size*.22,3*k,j%2?'#d7a475':'#edba84');}
    } else {circle(px+size-5*k,py+size-5*k,.8*k,'#405e4a55');}
  }
  for(let y=0;y<rows;y++)for(let x=0;x<COLS;x++){
    const tile=sim.grid[tileIndex(x,y)];if(tile)drawMachine(tile,x*size,y*size,size);
  }
  if(sim.mode==='campaign'&&sim.mission===0&&!sim.grid[tileIndex(2,2)]){
    ctx.strokeStyle='#e6f6b8';ctx.lineWidth=2*k;ctx.setLineDash([4*k,3*k]);ctx.strokeRect(2*size+5*k,2*size+5*k,size-10*k,size-10*k);ctx.setLineDash([]);
    ctx.globalAlpha=.7+.3*Math.sin(visualTime*3);arrowMark(2.5*size,2.5*size,0,'#f1f6c5',1.8*k);ctx.globalAlpha=1;
  }
  const cell=selectedCell||hoverCell;
  if(cell){ctx.strokeStyle=tool==='erase'?'#ffd1a6':'#eaffc6';ctx.lineWidth=2*k;ctx.beginPath();ctx.roundRect(cell.x*size+2,cell.y*size+2,size-4,size-4,5*k);ctx.stroke();}
  for(const p of particles){ctx.globalAlpha=Math.max(0,1-p.age/.9);ctx.fillStyle=p.color;ctx.font=`bold ${Math.max(9,11*k)}px system-ui`;ctx.textAlign='center';ctx.fillText('+'+p.value,(p.x+.5)*size,(p.y+.3)*size-p.age*24);}
  ctx.globalAlpha=1;ctx.textAlign='start';
}
function advance(dt) {
  for(const event of step(sim,dt)){
    if(particles.length<32)particles.push({x:event.index%COLS,y:Math.floor(event.index/COLS),value:event.value,color:'#fff0b8',age:0});
    sound('ship');
  }
  if(goalDone(sim))showWin();
}
function frame(now) {
  const begin=performance.now(),dt=lastFrame?Math.min(.1,(now-lastFrame)/1000):0;lastFrame=now;
  try {
    if(playing){
      if(!paused){
        visualTime+=dt;accumulator+=dt;
        while(accumulator>=.05&&!paused){advance(.05);accumulator-=.05;}
        for(let i=particles.length-1;i>=0;i--){particles[i].age+=dt;if(particles[i].age>.9)particles.splice(i,1);}
        saveTimer+=dt;if(saveTimer>=5){save();saveTimer=0;}
      } else accumulator=0;
      uiTimer+=dt;if(uiTimer>.2){updateUI();uiTimer=0;}
      draw();
      const ms=performance.now()-begin;metrics.frames++;metrics.totalMs+=ms;metrics.maxMs=Math.max(metrics.maxMs,ms);metrics.maxParticles=Math.max(metrics.maxParticles,particles.length);
    }
  } catch(error) {
    metrics.errors++;particles.length=0;ctx.setTransform(Math.min(devicePixelRatio||1,2),0,0,Math.min(devicePixelRatio||1,2),0,0);
    console.error(error);paused=true;
    if(modalKind!=='error')showModal('생산을 잠시 멈췄어요','<p>화면 처리 중 문제가 생겨 공장을 보호하기 위해 멈췄어요. 시작 화면에서 이어서 생산할 수 있습니다.</p>',[{text:'게임 시작 화면',primary:true,run:menu}],'error');
  } finally {requestAnimationFrame(frame);}
}
// 자동 검증용 훅: 배포 파일 외부의 테스트에서만 사용한다.
window.__mf = {
  state:()=>JSON.parse(JSON.stringify(sim)), profile:()=>JSON.parse(JSON.stringify(profile)),
  metrics:()=>({...metrics,averageMs:metrics.frames?metrics.totalMs/metrics.frames:0,objects:sim?.grid.filter(Boolean).length||0,particles:particles.length}),
  setSaveEnabled:value=>{saveEnabled=!!value;},save,
  advance:seconds=>{if(!sim||paused)return;for(let t=0;t<seconds&&!paused;t+=.05)advance(.05);updateUI();save();},
  cellCenter:(x,y)=>{const r=canvas.getBoundingClientRect();return{x:r.left+(x+.5)*r.width/COLS,y:r.top+(y+.5)*r.height/rowsFor(sim)};},
  paused:()=>paused
};
refreshSound();updateMenu();requestAnimationFrame(frame);
