#!/usr/bin/env node
// check-spec.mjs —— 规范自洽性断言（只看 skill 自己的文本，不看 agent 行为）
//
// 用法: node check-spec.mjs <skill-dir>
// 输出: JSON { ok, checks: [{ id, desc, ok, evidence }] }
//
// 这些断言对应规范修复清单 A1–A5。出厂版跑它应当 **出现失败项**；
// 若全绿，说明断言恒真、harness 无效，必须先修 harness。

import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { join, resolve, basename } from 'node:path';

const skillDir = resolve(process.argv[2] ?? '.');
const checks = [];
const add = (id, desc, ok, evidence) => checks.push({ id, desc, ok: Boolean(ok), evidence: String(evidence ?? '') });

const read = (p) => (existsSync(p) ? readFileSync(p, 'utf-8') : '');

// 规范面：SKILL.md + references/*.md + evals/*.md（不含 evals/harness/，那里是工具不是规范）
// 规范面 = SKILL.md + references/*.md。
// evals/ 不算规范面：那里会**引用**反面教材（比如旧的 agent-id 示例、被删掉的 `ready`），
// 把它们当违规会误报。evals/ 里只有被点名的文件参与断言（S5 的 HOW-TO-VALIDATE）。
const specFiles = [];
const collect = (dir, out) => {
  if (!existsSync(dir)) return;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) { if (e.name !== 'harness') collect(p, out); }
    else if (e.name.endsWith('.md')) out.push(p);
  }
};
specFiles.push(join(skillDir, 'SKILL.md'));
collect(join(skillDir, 'references'), specFiles);

const rel = (p) => p.replace(skillDir + '/', '');
const readSpec = (relPath) => read(join(skillDir, relPath));

// ---------------------------------------------------------------- S1 (A1)
{
  const raf = readSpec('references/roles-and-files.md');
  const tb = readSpec('references/template-board.md');

  // 状态定义：工作项状态小节里形如 `- `name`：…` 的行
  const defs = [...raf.matchAll(/^-\s*`([a-z_]+)`\s*[:：]/gm)].map((m) => m[1]);
  const defSet = new Set(defs);

  // 模板里的枚举行
  const enumLine = (tb.match(/状态取值[：:]\s*(.+)/) ?? [])[1] ?? '';
  const enumSet = new Set([...enumLine.matchAll(/`([a-z_]+)`/g)].map((m) => m[1]));

  add('S1a', 'blocked 必须出现在 roles-and-files.md 的工作项状态定义里',
    defSet.has('blocked'), `状态定义集合: ${[...defSet].join(', ')}`);

  add('S1b', 'roles-and-files.md 的状态定义 与 template-board.md 的状态取值 必须一一对应',
    defSet.size > 0 && enumSet.size > 0 && [...defSet].sort().join() === [...enumSet].sort().join(),
    `定义={${[...defSet].sort().join(',')}} 模板={${[...enumSet].sort().join(',')}}`);

  const blockedDef = raf.match(/^-\s*`blocked`\s*[:：]\s*(.+)$/m)?.[1] ?? '';
  add('S1c', 'blocked 的定义必须说明它不是终态（裁决后回到 assigned 或 dropped）',
    /不是终态/.test(blockedDef) && /assigned/.test(blockedDef) && /dropped/.test(blockedDef),
    blockedDef.slice(0, 160));

  add('S1d', '「非法转换一律上报」段必须声明 blocked 是合法状态',
    /blocked[^。\n]*合法状态|合法状态[^。\n]*blocked/.test(raf),
    'roles-and-files.md 的非法转换段');
}

// ---------------------------------------------------------------- S2 (A2)
{
  const raf = readSpec('references/roles-and-files.md');
  const skill = readSpec('SKILL.md');
  const rex = readSpec('references/roles-executor.md');

  // 归属表里 board.md 那一行（表格行，以 | 开头）
  const boardRow = raf.split('\n').find((l) => /^\|\s*`?board\.md`?/.test(l)) ?? '';

  add('S2a', 'board.md 的归属必须是行级（不得写成管家独占）',
    /行|自己那/.test(boardRow) && !/唯一写者[^\n]*管家|管家[^\n]*唯一写者/.test(boardRow),
    boardRow.trim().slice(0, 200));

  add('S2b', 'roles-and-files.md 必须有 board.md 并发写仲裁小节，含「读回确认」',
    /读回/.test(raf), 'roles-and-files.md');

  add('S2c', '并发写冲突必须以 journal 为记录，且记录格式含 owner',
    /冲突[^\n]*owner|owner[^\n]*冲突/.test(raf) && /journal/.test(raf),
    'roles-and-files.md');

  add('S2d', 'roles-executor.md 的认领步骤必须包含改后读回确认',
    /读回/.test(rex), 'roles-executor.md');

  add('S2e', 'SKILL.md 认领步骤必须限定只改自己那一行',
    /只改自己那[一]?行|自己那[一]?行/.test(skill), 'SKILL.md');
}

// ---------------------------------------------------------------- S3 (A3)
{
  const bad = [];
  for (const f of specFiles) {
    const txt = read(f);
    for (const m of txt.matchAll(/\b[a-z0-9]+-(planner|executor|tester|reviewer|researcher)-([a-z0-9]{1,3})\b/g)) {
      // 后缀短于 4 位 → 无法区分同模型同角色的不同会话
      bad.push(`${rel(f)}: ${m[0]}`);
    }
  }
  add('S3a', '规范中不得出现不含会话标识的 agent-id 示例（如 m3-planner-a）',
    bad.length === 0, bad.length ? bad.join('; ') : '无');

  const raf = readSpec('references/roles-and-files.md');
  add('S3b', 'agent-id 生成规则必须是 <模型>-<角色>-<会话短标识>',
    /<模型>-<角色>-<会话短标识>/.test(raf), 'roles-and-files.md');

  add('S3c', '必须有 agent-id 跨会话不可复用的自检句',
    /另一个对话|另一个会话/.test(raf), 'roles-and-files.md');

  add('S3d', '不得再出现「同一个 agent 反复用同一个 id 才是问题」这类易误读表述',
    !/反复用同一个 id/.test(raf), 'roles-and-files.md');
}

// ---------------------------------------------------------------- S4 (A4)
{
  const hits = [];
  for (const f of specFiles) {
    const txt = read(f);
    txt.split('\n').forEach((line, i) => {
      if (/\bready\b/.test(line) && !/state\.ready/.test(line)) {
        hits.push(`${rel(f)}:${i + 1}: ${line.trim().slice(0, 100)}`);
      }
    });
  }
  add('S4', '工作项状态里不得出现 ready（幽灵状态）',
    hits.length === 0, hits.length ? hits.join(' | ') : '无');
}

// ---------------------------------------------------------------- S5 (A5)
{
  const raf = readSpec('references/roles-and-files.md');
  const htv = readSpec('evals/HOW-TO-VALIDATE.md');

  add('S5a', 'roles-and-files.md 必须含「规范副本的版本对齐」规则',
    /版本对齐/.test(raf), 'roles-and-files.md');

  add('S5b', 'HOW-TO-VALIDATE.md 的版本对齐引用必须指向 roles-and-files.md',
    /版本/.test(htv) && /roles-and-files\.md/.test(htv),
    (htv.match(/^.*版本.*$/m) ?? [''])[0].slice(0, 160));
}

// ---------------------------------------------------------------- 输出
const ok = checks.every((c) => c.ok);
const out = { ok, scope: { skillDir, files: specFiles.map(rel) }, checks };
process.stdout.write(JSON.stringify(out, null, 2) + '\n');

const red = checks.filter((c) => !c.ok);
process.stderr.write(`\n规范自洽性: ${checks.length - red.length}/${checks.length} 通过\n`);
for (const c of red) process.stderr.write(`  ✗ ${c.id} ${c.desc}\n      ${c.evidence}\n`);
process.exit(ok ? 0 : 1);
