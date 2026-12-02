// 미니 팩토리: 외부 코드 없이 작성한 고정 시간 간격 생산 시뮬레이션.
export const COLS = 8;
export const MAX_ROWS = 10;
export const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
export const PRODUCTS = {
  ore: { name: '철광석', color: '#f5a765', value: 2 },
  plate: { name: '철판', color: '#8ad6f6', value: 5 },
  gear: { name: '기어', color: '#ffd16a', value: 9 },
  robot: { name: '로봇', color: '#70edb0', value: 16 }
};
export const MACHINES = {
  belt: { name: '컨베이어', cost: 5, duration: .42, unlock: 0, color: '#8399af', hint: '화살표 방향으로 운반 · 드래그로 길 연결' },
  miner: { name: '채굴기', cost: 70, duration: 1.6, unlock: 0, color: '#efa45a', hint: '주황색 광맥 위에 설치 · 철광석 생산' },
  furnace: { name: '제련기', cost: 100, duration: 1.25, unlock: 1, input: 'ore', output: 'plate', color: '#f28572', hint: '철광석 → 철판 · 화살표는 제품 출구' },
  press: { name: '프레스', cost: 140, duration: 1.45, unlock: 3, input: 'plate', output: 'gear', color: '#82b9ef', hint: '철판 → 기어 · 제련기 뒤에 연결' },
  assembler: { name: '조립기', cost: 200, duration: 1.8, unlock: 5, input: 'gear', output: 'robot', color: '#83d5ab', hint: '기어 → 로봇 · 프레스 뒤에 연결' },
  dock: { name: '출하장', cost: 50, duration: .3, unlock: 0, color: '#af9bf0', hint: '모든 제품 판매 · 주문 제품은 목표에도 반영' }
};
export const MISSIONS = [
  ['첫 출하', { ore: 8 }, 140, '빈칸을 컨베이어로 연결해 보세요.'],
  ['뜨거운 시작', { plate: 10 }, 160, '컨베이어 한 칸을 제련기로 바꾸세요.'],
  ['철판 주문서', { plate: 18 }, 180, '출하가 멈췄다면 화살표 방향을 확인하세요.'],
  ['맞물리는 톱니', { gear: 12 }, 200, '제련기 다음에 프레스를 연결하세요.'],
  ['두 번째 생산 라인', { gear: 22 }, 230, '공장이 8줄로 확장됐어요. 아래 광맥도 활용하세요.'],
  ['안녕, 꼬마 로봇', { robot: 8 }, 260, '프레스 다음에 조립기를 배치하세요.'],
  ['로봇 출근 시간', { robot: 16 }, 280, '속도 연구로 공장 전체를 빠르게 만들 수 있어요.'],
  ['함께 만드는 공장', { plate: 24, gear: 16 }, 320, '라인을 나누거나 생산 기계를 바꿔 두 제품을 출하하세요.'],
  ['반짝이는 조립실', { robot: 24 }, 350, '밀린 제품은 앞쪽 빈칸이 생기면 다시 움직여요.'],
  ['새로운 작업장', { plate: 35, gear: 25 }, 380, '공장이 10줄로 확장됐어요. 세 번째 광맥을 찾아보세요.'],
  ['원자재 비축', { ore: 50, plate: 35 }, 400, '원자재도 바로 출하할 수 있어요.'],
  ['정밀 생산', { gear: 45 }, 430, '기계 출구와 다음 기계의 입력 재료를 확인하세요.'],
  ['꼬마 로봇 군단', { robot: 35 }, 460, '여러 광맥에서 독립된 생산 라인을 만들 수 있어요.'],
  ['물류의 달인', { plate: 50, robot: 25 }, 490, '출하장에 들어간 모든 제품이 수입이 돼요.'],
  ['기계들의 합주', { gear: 60, robot: 25 }, 520, '두 제품을 동시에 또는 차례로 생산해 보세요.'],
  ['대량 납품', { robot: 55 }, 550, '속도 연구는 세 단계까지 가능해요.'],
  ['균형 잡힌 라인', { plate: 60, gear: 50, robot: 25 }, 600, '판매 수입으로 라인을 확장하세요.'],
  ['쉬지 않는 컨베이어', { ore: 80, gear: 60 }, 650, '공장을 비우면 건설비를 전액 돌려받아요.'],
  ['출하 전야', { gear: 60, robot: 65 }, 700, '최종 주문을 향해 생산량을 끌어올려 보세요.'],
  ['우리 동네 로봇 공장', { robot: 100 }, 1000, '마지막 주문이에요. 나만의 공장을 완성하세요!']
].map(([title, goals, reward, tip], index) => ({ index, title, goals, reward, tip }));
export const DEPOSITS = [{ x: 0, y: 2 }, { x: 0, y: 6 }, { x: 0, y: 9 }];
export const tileIndex = (x, y) => y * COLS + x;
export const rowsFor = s => s.mode === 'sandbox' || s.mission >= 9 ? 10 : s.mission >= 4 ? 8 : 6;
export const unlocked = (s, type) => Object.hasOwn(MACHINES, type) && (s.mode === 'sandbox' || s.mission >= MACHINES[type].unlock);
export const goalFor = s => MISSIONS[Math.min(s.mission, 19)];
export const goalDone = s => s.mode === 'campaign' && !s.finished && Object.entries(goalFor(s).goals).every(([k, v]) => (s.delivered[k] || 0) >= v);
const newTile = (type, dir = 0) => ({ type, dir, item: null, timer: type === 'miner' ? MACHINES.miner.duration : 0, processed: false });
export function newGame(mode = 'campaign') {
  const s = { mode, mission: 0, money: mode === 'sandbox' ? 3000 : 130, upgrade: 0,
    grid: Array(COLS * MAX_ROWS).fill(null), delivered: {}, elapsed: 0, totalShipped: 0,
    totalEarned: 0, finished: false, stars: [], time: 0 };
  s.grid[tileIndex(0, 2)] = newTile('miner');
  for (const x of [1, 3, 4, 5, 6]) s.grid[tileIndex(x, 2)] = newTile('belt');
  s.grid[tileIndex(7, 2)] = newTile('dock');
  return s;
}
export function place(s, x, y, type, dir = 0) {
  if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || x >= COLS || y < 0 || y >= rowsFor(s)) return { ok: false, reason: '공장 바닥 안에 설치해 주세요.' };
  const i = tileIndex(x, y), old = s.grid[i];
  if (type === 'erase') {
    if (!old) return { ok: true };
    s.money += MACHINES[old.type].cost; s.grid[i] = null;
    return { ok: true };
  }
  if (!unlocked(s, type)) return { ok: false, reason: '주문 미션을 완료하면 열려요.' };
  if (type === 'miner' && !DEPOSITS.some(p => p.x === x && p.y === y)) return { ok: false, reason: '채굴기는 주황색 광맥 위에 놓아 주세요.' };
  dir = ((Math.trunc(dir) % 4) + 4) % 4;
  if (old?.type === type) { old.dir = dir; return { ok: true }; }
  const price = MACHINES[type].cost - (old ? MACHINES[old.type].cost : 0);
  if (s.money < price) return { ok: false, reason: '코인이 부족해요. 출하하거나 다른 기계를 회수하세요.' };
  s.money -= price; s.grid[i] = newTile(type, dir);
  return { ok: true };
}
export function clearFactory(s) {
  for (let i = 0; i < s.grid.length; i++) if (s.grid[i]) {
    s.money += MACHINES[s.grid[i].type].cost; s.grid[i] = null;
  }
}
export function upgrade(s) {
  const cost = [220, 480][s.upgrade];
  if (cost === undefined || s.money < cost) return false;
  s.money -= cost; s.upgrade++; return true;
}
export function claimMission(s) {
  if (!goalDone(s)) return null;
  const m = goalFor(s), stars = s.elapsed <= 180 ? 3 : s.elapsed <= 360 ? 2 : 1;
  s.money += m.reward; s.stars[s.mission] = Math.max(stars, s.stars[s.mission] || 0);
  const result = { ...m, stars };
  if (s.mission === 19) s.finished = true;
  else { s.mission++; s.delivered = {}; s.elapsed = 0; }
  return result;
}
function accepts(tile, item) {
  return tile && tile.item === null && tile.type !== 'miner' &&
    (tile.type === 'belt' || tile.type === 'dock' || MACHINES[tile.type].input === item);
}
// 상태를 먼저 읽고 이동을 마지막에 적용해 한 프레임에 여러 칸을 건너뛰지 않게 한다.
export function step(s, dt) {
  dt = Math.max(0, Math.min(.1, Number(dt) || 0));
  if (goalDone(s) || s.finished) return [];
  s.time += dt; s.elapsed += dt;
  const events = [], moves = [], reserved = new Set(), speed = 1 + s.upgrade * .4;
  for (let i = 0; i < s.grid.length; i++) {
    const tile = s.grid[i]; if (!tile) continue;
    tile.timer = Math.max(0, tile.timer - dt * speed);
    if (tile.type === 'miner' && tile.item === null && tile.timer === 0) {
      tile.item = 'ore'; tile.processed = true; tile.timer = .15;
    }
    if (!tile.item || tile.timer > 0) continue;
    if (tile.type === 'dock') {
      const item = tile.item, value = PRODUCTS[item].value;
      s.money += value; s.totalEarned += value; s.totalShipped++;
      s.delivered[item] = (s.delivered[item] || 0) + 1;
      events.push({ type: 'ship', index: i, item, value });
      tile.item = null; tile.processed = false; continue;
    }
    if (MACHINES[tile.type].output && !tile.processed) {
      tile.item = MACHINES[tile.type].output; tile.processed = true;
    }
    const x = i % COLS, y = Math.floor(i / COLS), [dx, dy] = DIRS[tile.dir];
    const nx = x + dx, ny = y + dy;
    if (nx < 0 || nx >= COLS || ny < 0 || ny >= rowsFor(s)) continue;
    const j = tileIndex(nx, ny);
    if (reserved.has(j) || !accepts(s.grid[j], tile.item)) continue;
    moves.push({ from: i, to: j, item: tile.item }); reserved.add(j);
  }
  for (const m of moves) {
    const src = s.grid[m.from], dst = s.grid[m.to];
    dst.item = m.item; dst.timer = MACHINES[dst.type].duration; dst.processed = false;
    src.item = null; src.processed = false;
    src.timer = src.type === 'miner' ? MACHINES.miner.duration : 0;
  }
  return events;
}
export function validateState(s, expectedMode) {
  if (!s || s.mode !== expectedMode || !Number.isInteger(s.mission) || s.mission < 0 || s.mission > 19 ||
    !Number.isInteger(s.upgrade) || s.upgrade < 0 || s.upgrade > 2 || !Array.isArray(s.grid) || s.grid.length !== 80 ||
    !Array.isArray(s.stars) || s.stars.length > 20 || s.stars.some(v => !Number.isInteger(v) || v < 1 || v > 3) ||
    typeof s.finished !== 'boolean' || (s.finished && (s.mode !== 'campaign' || s.mission !== 19)) || !s.delivered || typeof s.delivered !== 'object') return false;
  for (const k of ['money', 'elapsed', 'totalShipped', 'totalEarned', 'time']) if (!Number.isFinite(s[k]) || s[k] < 0 || s[k] > 1e12) return false;
  for (const [k, v] of Object.entries(s.delivered)) if (!Object.hasOwn(PRODUCTS, k) || !Number.isSafeInteger(v) || v < 0) return false;
  return s.grid.every((t, i) => t === null || (t && Object.hasOwn(MACHINES, t.type) && unlocked(s, t.type) && Math.floor(i / COLS) < rowsFor(s) &&
    (t.type !== 'miner' || DEPOSITS.some(p => tileIndex(p.x, p.y) === i)) && Number.isInteger(t.dir) && t.dir >= 0 && t.dir < 4 &&
    (t.item === null || Object.hasOwn(PRODUCTS, t.item)) && Number.isFinite(t.timer) && t.timer >= 0 && t.timer <= 10 && typeof t.processed === 'boolean' &&
    (t.item === null || t.type === 'belt' || t.type === 'dock' || (t.type === 'miner' ? t.item === 'ore' : t.item === (t.processed ? MACHINES[t.type].output : MACHINES[t.type].input)))));
}
