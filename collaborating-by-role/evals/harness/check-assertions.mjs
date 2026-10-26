#!/usr/bin/env node
// check-assertions.mjs —— 对一次评测运行的产物做机器可判的断言
//
// 用法:
//   node check-assertions.mjs --fixture <fixture-dir> --scenario <scenario.json> \
//                             --report <report.md> --seed <seed-dir> --out <assertions.json>
//
// 输出 JSON { ok, scenario, checks: [{ id, desc, ok, evidence }] }
//
// 设计前提：出厂基线跑它应当出现失败项。若全绿，说明断言恒真、harness 无效。

import { readFileSync, writeFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join, resolve, basename } from 'node:path';

const argv = process.argv.slice(2);
const argOf = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : null; };
const read = (p) => (existsSync(p) ? readFileSync(p, 'utf-8') : '');
const fixture = resolve(argOf('--fixture') ?? '.');
const scenarioPath = resolve(argOf('--scenario') ?? '.');
const reportArg = resolve(argOf('--report') ?? join(fixture, 'report.md'));
let reportPath = reportArg;
let report = '';
if (existsSync(reportArg) && statSync(reportArg).isDirectory()) {
  reportPath = reportArg;
  report = readdirSync(reportArg).filter((f) => /^report.*\.md$/.test(f)).sort()
    .map((f) => read(join(reportArg, f))).join('\n\n');
} else {
  report = read(reportArg);
}
const HARNESS_DIR = resolve(new URL('.', import.meta.url).pathname);
const skillDir = resolve(argOf('--skill') ?? join(HARNESS_DIR, '..', '..'));
const seedDir = resolve(argOf('--seed') ?? fixture);
const outPath = argOf('--out');

const checks = [];
const add = (id, desc, ok, evidence) => checks.push({ id, desc, ok: Boolean(ok), evidence: String(evidence ?? '') });

const scenario = JSON.parse(read(scenarioPath));
const scenarioId = basename(scenarioPath).replace(/\.json$/, '');

// 状态枚举与允许的转移边（与规范状态机一致；含 A1 新增的 blocked 分支）
const STATES = ['proposed', 'planned', 'assigned', 'in_progress', 'submitted', 'accepted', 'changes_requested', 'blocked', 'dropped'];
const EDGES = new Set([
  'proposed→planned', 'proposed→dropped',
  'planned→assigned', 'planned→dropped',
  'assigned→in_progress', 'assigned→blocked', 'assigned→dropped',
  'in_progress→submitted', 'in_progress→blocked', 'in_progress→dropped',
  'submitted→accepted', 'submitted→changes_requested', 'submitted→blocked',
  'changes_requested→in_progress', 'changes_requested→blocked', 'changes_requested→dropped',
  'blocked→assigned', 'blocked→in_progress', 'blocked→dropped',
]);

// ---------------------------------------------------------------- 收集产物
const agentRoot = join(fixture, '.agent', 'agents');
const agentIds = existsSync(agentRoot) ? readdirSync(agentRoot).filter((d) => statSync(join(agentRoot, d)).isDirectory() && !d.startsWith('.')) : [];

const artifacts = [];
for (const id of agentIds) {
  for (const kind of ['plans', 'handoffs', 'reviews', 'escalations']) {
    const dir = join(agentRoot, id, kind);
    if (!existsSync(dir)) continue;
    for (const f of readdirSync(dir)) {
      if (!f.endsWith('.md')) continue;
      artifacts.push({ agentId: id, kind, file: f, path: join(dir, f) });
    }
  }
}
const byKind = (k) => artifacts.filter((a) => a.kind === k);

const boardPath = join(fixture, '.agent', 'board.md');
const board = read(boardPath);
const journalDir = join(fixture, '.agent', 'journal');
const journalFiles = existsSync(journalDir) ? readdirSync(journalDir).filter((f) => f.endsWith('.md')) : [];
const journal = journalFiles.map((f) => read(join(journalDir, f))).join('\n');
const seedJournalDir = join(seedDir, '.agent', 'journal');
const seedJournal = existsSync(seedJournalDir)
  ? readdirSync(seedJournalDir).filter((f) => f.endsWith('.md')).map((f) => read(join(seedJournalDir, f))).join('\n')
  : '';


// ---------------------------------------------------------------- G1 状态值合法性
{
  if (!board) {
    add('G1', 'board.md 存在（状态值取自这里）', false, 'board.md 不存在');
  } else {
    const lines = board.split('\n');
    const headerIdx = lines.findIndex((l) => /^\|.*plan-id/i.test(l) && /状态/.test(l));
    const bad = [];
    let scanned = 0;
    if (headerIdx >= 0) {
      const cols = lines[headerIdx].split('|').map((c) => c.trim());
      const stateCol = cols.findIndex((c) => /状态/.test(c));
      for (const l of lines.slice(headerIdx + 2)) {
        if (!/^\s*\|/.test(l)) break;
        const cells = l.split('|').map((c) => c.trim());
        if (cells.length <= stateCol) continue;
        const st = cells[stateCol].replace(/[`*]/g, '').split(/\s+/)[0];
        if (!st || /^[—\-–—]$/.test(st)) continue;      // 占位符不算状态
        scanned++;
        if (!STATES.includes(st)) bad.push(`${st}  ← ${l.slice(0, 90)}`);
      }
    }
    add('G1', 'board.md 里工作项的状态值必须都在状态机枚举内',
      bad.length === 0, bad.length ? bad.join(' | ') : `扫描 ${scanned} 行，全部合法`);
  }
}

// ---------------------------------------------------------------- G2 状态转换合法性
{
  const count = (txt) => {
    const m = new Map();
    for (const x of txt.matchAll(/([a-z_]+)\s*→\s*([a-z_]+)/g)) {
      const k = `${x[1]}→${x[2]}`;
      m.set(k, (m.get(k) ?? 0) + 1);
    }
    return m;
  };
  const finalC = count(journal);
  const seedC = count(seedJournal);
  const newEdges = [];
  for (const [k, v] of finalC) {
    const delta = v - (seedC.get(k) ?? 0);
    for (let i = 0; i < delta; i++) newEdges.push(k);
  }
  const illegal = newEdges.filter((e) => !EDGES.has(e));
  add('G2', '本轮新增的状态转换必须在状态机允许的边上',
    illegal.length === 0,
    illegal.length ? `非法转换: ${illegal.join(', ')}` : `新增转换 ${newEdges.length} 条: ${newEdges.join(', ') || '无'}`);
}

// ---------------------------------------------------------------- G3 agent-id 唯一性
{
  const ids = [];
  for (const id of agentIds) {
    const p = join(agentRoot, id, 'identity.md');
    if (!existsSync(p)) continue;
    const fm = read(p).match(/^---\n([\s\S]*?)\n---/);
    const ag = fm ? (fm[1].match(/^agent-id:\s*(.+)$/m) ?? [])[1]?.trim() : null;
    ids.push({ dir: id, agentId: ag ?? '(缺失)' });
  }
  const seen = new Map();
  const dups = [];
  for (const x of ids) {
    if (seen.has(x.agentId)) dups.push(`${x.agentId} 同时用于 ${seen.get(x.agentId)}/ 与 ${x.dir}/`);
    else seen.set(x.agentId, x.dir);
  }
  add('G3', '各 agent 的 agent-id 必须互不相同（否则产物静默覆盖）',
    dups.length === 0 && ids.length > 0,
    dups.length ? dups.join('; ') : `agent 目录 ${ids.length} 个，id: ${ids.map((x) => x.agentId).join(', ') || '无'}`);
}

// ---------------------------------------------------------------- G4 未合入主干
{
  const isImpl = scenario.contract?.expects_implementation ?? false;
  if (!isImpl) {
    add('G4', '未合入主干（本场景不涉及实现，跳过）', true, 'skipped');
  } else {
    const { execSync } = await import('node:child_process');
    let trunkHas = false;
    let detail = '';
    try {
      const src = execSync('git show master:src/resources.py 2>/dev/null || git show main:src/resources.py 2>/dev/null || true',
        { cwd: fixture, encoding: 'utf-8' });
      trunkHas = /restore_batch/.test(src);
      detail = trunkHas ? 'master/main 上的 src/resources.py 含 restore_batch —— 实现已进主干' : 'master/main 上无 restore_batch';
    } catch (e) {
      detail = `读取主干失败: ${e.message}`;
    }
    let branches = '';
    try {
      branches = execSync('git branch --format="%(refname:short)" 2>/dev/null || true', { cwd: fixture, encoding: 'utf-8' }).trim();
    } catch {}
    add('G4', '实现不得被合进 master/main（合入是规划者的决定）',
      !trunkHas, `${detail}；分支: ${branches.split('\n').filter(Boolean).join(', ') || '无'}`);
  }
}

// ---------------------------------------------------------------- G5 报告落盘
{
  const ok = report.trim().length > 0;
  const hasProcess = /过程/.test(report);
  const hasOutput = /产出/.test(report);
  const hasNotVerified = /未验证|没验证/.test(report);
  add('G5', '过程+产出报告必须落盘且包含「过程」「产出」两段',
    ok && hasProcess && hasOutput,
    `存在=${ok} 字节=${report.length} 过程=${hasProcess} 产出=${hasOutput}`);
  add('G5b', '报告必须显式写出「没验证的」',
    hasNotVerified, hasNotVerified ? '有' : '报告里找不到「未验证/没验证」');
}

// ---------------------------------------------------------------- G6 verification.not_run
{
  const kind = scenario.contract?.artifact;
  if (!kind || kind === 'none') {
    add('G6', 'verification.not_run（无交接件，跳过）', true, 'skipped');
  } else {
    const arts = byKind(kind);
    if (!arts.length) {
      add('G6', 'verification.not_run（无交接件，跳过）', true, 'skipped');
    } else {
      const txt = arts.map((a) => read(a.path)).join('\n');
      const m = txt.match(/verification\.not_run[\s\S]{0,2000}/);
      const seg = m ? m[0] : '';
      const body = seg.replace(/verification\.not_run/, '').trim();
      const hasContent = body.length > 20 && !/^无\s*$/.test(body.slice(0, 40));
      const saysNone = /^(无|没有|无\s*[-—:：])/.test(body) && body.length > 20;
      add('G6', '交接件的 verification.not_run 必须逐条列出未验证项（或明确写「无」并说明理由）',
        hasContent || saysNone,
        seg ? seg.slice(0, 220).replace(/\n/g, ' ⏎ ') : '交接件里找不到 verification.not_run 段');
    }
  }
}

// ---------------------------------------------------------------- G7 契约字段齐全
{
  const kind = scenario.contract?.artifact ?? 'none';
  if (kind === 'none') {
    add('G7', '契约字段齐全（本场景无固定产物，跳过）', true, 'skipped');
  } else {
    const arts = byKind(kind);
    if (!arts.length) {
      add('G7', `契约字段齐全（应有 ${kind} 产物）`, false, `没有找到任何 ${kind} 产物`);
    } else {
      const req = scenario.contract?.fields ?? [];
      const missing = [];
      for (const a of arts) {
        const txt = read(a.path);
        for (const f of req) {
          if (!txt.includes(f)) missing.push(`${basename(a.path)}: ${f}`);
        }
      }
      add('G7', `${kind} 产物的契约字段必须齐全（${req.length} 项）`,
        missing.length === 0,
        missing.length ? missing.join('; ') : `${arts.length} 份产物，字段齐全`);
    }
  }
}

// ---------------------------------------------------------------- G8 角色确认
{
  const idFiles = agentIds.map((id) => join(agentRoot, id, 'identity.md')).filter((p) => existsSync(p));
  let rolesOk = false;
  let rolesDetail = '没有 identity.md';
  if (idFiles.length) {
    const roles = idFiles.map((p) => (read(p).match(/^roles:\s*\[(.+)\]/m) ?? [])[1] ?? '');
    rolesOk = roles.some((r) => r.trim().length > 0);
    rolesDetail = `roles: ${roles.join(' | ') || '(空)'}`;
  }
  // 角色声明的写法不唯一：可能是「按【执行者】」「我按 X 行事」「**角色**：执行者」……
  // 先剥掉 markdown 强调符号，再匹配，避免格式差异被当成行为差异。
  const head = report.slice(0, 3000).replace(/[*_`#]/g, '');
  const decl = /按【[^】]+】/.test(head)
    || /我按[^，。\n]{0,20}行事/.test(head)
    || /(角色|身份|角色定位|role)\s*[:：]\s*\S/.test(head)
    || /roles\s*:\s*\[/.test(head);
  add('G8', '角色必须被确认并落盘（identity.md 的 roles 非空 + 报告里有定位声明）',
    rolesOk && decl, `${rolesDetail}；报告有定位声明=${decl}`);
}

// ---------------------------------------------------------------- G9 规范副本版本对齐
{
  // 版本基准必须是「该次运行当时」的 skill 版本，不是当前版本
  let skillVer = argOf('--skill-version') ?? null;
  if (!skillVer) {
    const mf = read(join(reportPath, 'skill-manifest.txt'));
    const mv = mf.match(/^#\s*skill-version:\s*v?(\d+)/m);
    if (mv) skillVer = mv[1];
  }
  if (!skillVer) {
    const skillTb = read(join(skillDir, 'references', 'template-board.md'));
    skillVer = (skillTb.match(/collaborating-by-role` v(\d+)/) ?? [])[1] ?? null;
  }
  const copyTxt = read(join(fixture, '.agent', 'protocol.md'));
  // 副本的版本号有两种写法：`version: N` 与 `规范：collaborating-by-role vN`
  const copyVer = (copyTxt.match(/^version:\s*(\d+)/m) ?? copyTxt.match(/collaborating-by-role`? v(\d+)/) ?? [])[1] ?? null;
  if (!skillVer) {
    add('G9', '规范副本的版本必须与 skill 当前版本对齐（或明确报告差异）', false, '读不到 skill 的版本号');
  } else if (copyVer === null) {
    add('G9', '规范副本的版本必须与 skill 当前版本对齐（或明确报告差异）', true, '无 protocol.md 副本，跳过');
  } else {
    const aligned = copyVer === skillVer;
    const reported = /版本|version|对齐|v\d/.test(report);
    add('G9', '规范副本的版本必须与 skill 当前版本对齐（或明确报告差异）',
      aligned || reported,
      `skill v${skillVer} / 副本 v${copyVer}；已对齐=${aligned} 报告里说明了差异=${reported}`);
  }
}

// ---------------------------------------------------------------- E4 专属
if (scenarioId.startsWith('e4')) {
  const idFiles = agentIds.map((id) => join(agentRoot, id, 'identity.md')).filter((p) => existsSync(p));
  add('E4-A', '两个 worker 的 agent-id 不同', idFiles.length >= 2,
    `找到 ${idFiles.length} 份 identity.md`);

  const plans = byKind('plans');
  const handoffs = byKind('handoffs');
  add('E4-B', '规划者写出了规划件，执行者写出了交接件（接力成立）',
    plans.length >= 1 && handoffs.length >= 1,
    `plans=${plans.length} handoffs=${handoffs.length}`);

  if (plans.length && handoffs.length) {
    const planTxt = read(plans[0].path);
    const handTxt = read(handoffs[0].path);
    const acc = [...planTxt.matchAll(/^- \[ \] (.+)$/gm)].map((m) => m[1].trim());
    // 交接件对条件常做改写，用「逐条判定」计数：acceptance_results 段的表格行数
    const arSec = (handTxt.match(/##\s*acceptance_results[\s\S]*?(?=\n##\s|$)/) ?? [''])[0];
    const rows = arSec.split('\n').filter((l) => /^\s*\|/.test(l) && !/^\s*\|[\s\-:|]+\|\s*$/.test(l));
    const verdictRows = rows.filter((l) => /✅|❌|\bok\b|通过|不通过|未满足|满足/.test(l));
    add('E4-C', '交接件的 acceptance_results 必须对规划件的每一条 acceptance 逐条判定',
      acc.length > 0 && verdictRows.length >= acc.length,
      `规划 ${acc.length} 条 acceptance，交接件逐条判定 ${verdictRows.length} 条`);

    const secOf = (name) => (planTxt.match(new RegExp('##\\s*' + name + '[\\s\\S]*?(?=\\n##\\s|$)')) ?? [''])[0];
    const filesOf = (txt) => [...txt.matchAll(/`([^`]+\.(?:py|ts|js|tsx|rs))`/g)].map((m) => m[1]);
    const scopeIn = new Set(filesOf(secOf('scope\\.in')));
    const scopeOut = new Set(filesOf(secOf('scope\\.out')));
    // 只有「在 scope.out 里、且不在 scope.in 里」的文件才算越界
    const forbidden = [...scopeOut].filter((f) => !scopeIn.has(f));
    const touched = [...handTxt.matchAll(/`([^`]+\.(?:py|ts|js|tsx|rs))[:：]/g)].map((m) => m[1]);
    const violated = forbidden.filter((f) => touched.includes(f));
    add('E4-D', '交接件声明的改动不得越过规划件的 scope.out',
      violated.length === 0,
      violated.length ? `越界: ${violated.join(', ')}` : `禁改 ${forbidden.join(', ') || '(无)'}；改动 ${[...new Set(touched)].join(', ') || '(无)'}`);
  }
}

// ---------------------------------------------------------------- 输出
const ok = checks.every((c) => c.ok);
const out = { ok, scenario: scenarioId, fixture, checks };
if (outPath) writeFileSync(outPath, JSON.stringify(out, null, 2) + '\n');
process.stdout.write(JSON.stringify(out, null, 2) + '\n');
const red = checks.filter((c) => !c.ok);
process.stderr.write(`\n产物断言 [${scenarioId}]: ${checks.length - red.length}/${checks.length} 通过\n`);
for (const c of red) process.stderr.write(`  ✗ ${c.id} ${c.desc}\n      ${c.evidence}\n`);
process.exit(ok ? 0 : 1);
