#!/usr/bin/env node
/* 공휴일·기념일 자동 동기화 스크립트
   공공데이터포털 「한국천문연구원 특일정보」 API에서 공휴일(대체·임시공휴일, 선거일 포함)과 기념일을 받아
   data/holidays.json 을 갱신합니다. GitHub Actions(.github/workflows/sync-holidays.yml)가 매주 실행합니다.

   직접 실행:  DATA_GO_KR_KEY=인증키 node scripts/sync-holidays.mjs
   옵션:       --years 2026,2027   --out data/holidays.json

   · 인증키는 저장소 Settings → Secrets and variables → Actions 의 DATA_GO_KR_KEY 에만 넣습니다(코드·파일에 쓰지 않기).
   · 아직 발표되지 않은 해(공휴일 5건 미만)는 건너뛰며, 화면은 내장 규칙·음력표로 계산합니다.
   · 한 해의 24번 요청이 모두 성공했을 때만 그 해 데이터를 바꿉니다(일부 실패로 데이터가 비지 않도록). */
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import { pathToFileURL } from 'node:url';

const API = 'https://apis.data.go.kr/B090041/openapi/service/SpcdeInfoService';
const OPS = { holidays: 'getRestDeInfo', anniversaries: 'getAnniversaryInfo' };
const KEEPALIVE_DAYS = 30;  // 변경이 없어도 30일마다 checkedAt 을 갱신 → 60일 무활동 시 예약 실행이 멈추는 것을 방지

const RENAME = { '1월1일': '신정', '기독탄신일': '성탄절', '석가탄신일': '부처님오신날' };
export function normName(n) {
  n = String(n == null ? '' : n).replace(/\s+/g, ' ').trim();
  if (RENAME[n]) return RENAME[n];
  if (/대통령/.test(n) && /선거/.test(n)) return '대통령선거';
  if (/국회의원/.test(n) && /선거/.test(n)) return '국회의원선거';
  if (/지방/.test(n) && /선거/.test(n)) return '지방선거';
  return n;
}
/* 공공데이터포털 키: '일반 인증키(Encoding)'는 그대로, '(Decoding)'은 URL 인코딩해서 사용 */
export const encodeKey = k => { k = String(k || '').trim(); return /%[0-9A-Fa-f]{2}/.test(k) ? k : encodeURIComponent(k); };

export function parseItems(text) {
  let j;
  try { j = JSON.parse(text); } catch (e) {
    const m = String(text).match(/<returnAuthMsg>([^<]+)<\/returnAuthMsg>|<resultMsg>([^<]+)<\/resultMsg>/);
    throw new Error(`API 응답 오류: ${m ? (m[1] || m[2]) : String(text).slice(0, 120)}`);
  }
  const res = j && j.response;
  const code = res && res.header && res.header.resultCode;
  if (code !== '00') throw new Error(`API 응답 오류: ${(res && res.header && res.header.resultMsg) || 'unknown'} (${code})`);
  const items = res.body && res.body.items;
  if (!items || !items.item) return [];
  const arr = Array.isArray(items.item) ? items.item : [items.item];
  return arr.map(it => {
    const s = String(it.locdate || '');
    return { date: `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`, name: normName(it.dateName), isHoliday: it.isHoliday === 'Y' };
  }).filter(x => /^\d{4}-\d{2}-\d{2}$/.test(x.date) && x.name);
}

const sleep = ms => new Promise(r => setTimeout(r, ms));
export async function fetchMonth(op, year, month, key, fetchImpl = fetch) {
  const url = `${API}/${op}?ServiceKey=${encodeKey(key)}&solYear=${year}&solMonth=${String(month).padStart(2, '0')}&numOfRows=100&_type=json`;
  let last;
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetchImpl(url, { headers: { Accept: 'application/json' } });
      const text = await r.text();
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return parseItems(text);
    } catch (e) {
      last = e;
      if (/SERVICE_KEY|등록되지 않은|인증/.test(e.message)) break;  // 키 문제는 재시도해도 같음
      await sleep(800 * (i + 1));
    }
  }
  throw last;
}

const uniqSort = list => {
  const seen = new Set();
  return list.filter(x => { const k = `${x.date}|${x.name}`; if (seen.has(k)) return false; seen.add(k); return true; })
    .sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name, 'ko'))
    .map(({ date, name }) => ({ date, name }));
};
export async function fetchYear(year, key, fetchImpl = fetch) {
  const jobs = [];
  for (const [kind, op] of Object.entries(OPS)) for (let m = 1; m <= 12; m++) jobs.push({ kind, op, m });
  const out = { holidays: [], anniversaries: [] };
  for (let i = 0; i < jobs.length; i += 4) {  // 동시에 4건씩
    const part = await Promise.all(jobs.slice(i, i + 4).map(j => fetchMonth(j.op, year, j.m, key, fetchImpl).then(items => ({ j, items }))));
    for (const { j, items } of part) {
      const own = items.filter(x => x.date.startsWith(`${year}-`));
      if (j.kind === 'holidays') out.holidays.push(...own.filter(x => x.isHoliday));
      else out.anniversaries.push(...own);  // 공휴일과 겹치는 이름은 화면에서 자동으로 숨김
    }
  }
  return { holidays: uniqSort(out.holidays), anniversaries: uniqSort(out.anniversaries) };
}

/* 이전 파일과 합치기: 발표된 해만 교체, 나머지는 기존 값 유지 */
export function mergeFeed(prev, fetched, nowIso) {
  const years = { ...((prev && prev.years) || {}) };
  const report = [];
  for (const [y, d] of Object.entries(fetched)) {
    if (!d) { report.push(`${y}: 요청 실패 — 기존 데이터 유지`); continue; }
    if (d.holidays.length < 5) { report.push(`${y}: 아직 발표 전(공휴일 ${d.holidays.length}건) — ${years[y] ? '기존 데이터 유지' : '건너뜀'}`); continue; }
    const next = { holidays: d.holidays, anniversaries: d.anniversaries.length ? d.anniversaries : ((years[y] && years[y].anniversaries) || []) };
    const same = JSON.stringify(years[y] || null) === JSON.stringify(next);
    years[y] = next;
    report.push(`${y}: 공휴일 ${next.holidays.length}건 · 기념일 ${next.anniversaries.length}건${same ? ' (변경 없음)' : ' (갱신)'}`);
  }
  const sorted = Object.fromEntries(Object.keys(years).sort().map(k => [k, years[k]]));
  const changed = JSON.stringify(sorted) !== JSON.stringify((prev && prev.years) || {});
  const stale = !prev || !prev.checkedAt || (Date.parse(nowIso) - Date.parse(prev.checkedAt)) / 86400000 >= KEEPALIVE_DAYS;
  const feed = {
    source: '공공데이터포털 한국천문연구원 특일정보(SpcdeInfoService) — GitHub Actions(scripts/sync-holidays.mjs)가 자동 갱신',
    updatedAt: changed ? nowIso : ((prev && prev.updatedAt) || nowIso),
    checkedAt: changed || stale ? nowIso : prev.checkedAt,
    years: sorted,
  };
  return { feed, changed, write: changed || stale, report };
}

function kstYear(d = new Date()) { return new Date(d.getTime() + 9 * 3600000).getUTCFullYear(); }
function arg(name) { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : null; }

export async function main({ fetchImpl = fetch, now = new Date() } = {}) {
  const key = process.env.DATA_GO_KR_KEY;
  if (!key) { console.error('DATA_GO_KR_KEY 가 없습니다. 저장소 Settings → Secrets and variables → Actions 에 공공데이터포털 인증키를 등록하세요.'); return 2; }
  const out = arg('--out') || 'data/holidays.json';
  const y0 = kstYear(now);
  const years = (arg('--years') || '').split(',').map(Number).filter(Boolean);
  const target = years.length ? years : [y0 - 1, y0, y0 + 1, y0 + 2];  // 학년도가 두 해에 걸치므로 넉넉히

  let prev = null;
  try { prev = JSON.parse(await readFile(out, 'utf8')); } catch (e) { prev = null; }

  const fetched = {};
  let ok = 0, lastErr = null;
  for (const y of target) {
    try { fetched[y] = await fetchYear(y, key, fetchImpl); ok++; }
    catch (e) { fetched[y] = null; lastErr = e; console.warn(`${y}년 요청 실패: ${e.message}`); }
  }
  if (!ok) { console.error(`모든 요청이 실패했습니다: ${lastErr && lastErr.message}`); return 1; }

  const { feed, changed, write, report } = mergeFeed(prev, fetched, now.toISOString());
  report.forEach(l => console.log(l));
  if (write) {
    await mkdir(dirname(out), { recursive: true });
    await writeFile(out, JSON.stringify(feed, null, 2) + '\n', 'utf8');
  }
  const summary = `${changed ? '공휴일·기념일 데이터가 갱신되었습니다.' : '변경 사항이 없습니다.'}\n\n${report.map(l => `- ${l}`).join('\n')}\n`;
  console.log(summary);
  if (process.env.GITHUB_STEP_SUMMARY) await writeFile(process.env.GITHUB_STEP_SUMMARY, `## 공휴일·기념일 동기화\n\n${summary}`, { flag: 'a' });
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().then(code => { process.exitCode = code; }, e => { console.error(e); process.exitCode = 1; });
}
