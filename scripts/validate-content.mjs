import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const langs = [
  { name: 'EN', dir: 'src/data/en' },
  { name: 'PT-BR', dir: 'src/data/ptBR' },
  { name: 'ARZ', dir: 'src/data/arz' },
];

let errors = 0;

for (const lang of langs) {
  const fullDir = resolve(process.cwd(), lang.dir);
  const unitFiles = readdirSync(fullDir)
    .filter((f) => /^u\d+\.ts$/.test(f))
    .sort();

  const ruleIds = [];
  const exRuleRefs = [];
  let diagCount = 0;
  let clozeCount = 0;
  let dialogueCount = 0;
  let formulaCount = 0;

  for (const uf of unitFiles) {
    const txt = readFileSync(join(fullDir, uf), 'utf8');
    const [rulesPart, exPart = ''] = txt.split(/export const [A-Z_0-9]+_EXERCISES/);
    ruleIds.push(
      ...[...rulesPart.matchAll(/^\s+id:\s*'((?:en|pt|arz)-[a-z0-9-]+)'/gm)].map((m) => m[1])
    );
    exRuleRefs.push(...[...exPart.matchAll(/^\s+ruleId:\s*'([^']+)'/gm)].map((m) => m[1]));
    diagCount += (exPart.match(/isDiagnostic:\s*true/g) || []).length;
    clozeCount += (exPart.match(/mode:\s*'cloze_dialogue'/g) || []).length;
    dialogueCount += (rulesPart.match(/dialogue:\s*\[/g) || []).length;
    formulaCount += (rulesPart.match(/formulaParts:\s*\[/g) || []).length;

    if (lang.name === 'PT-BR' && /estou a estudar/i.test(txt)) {
      const bad = txt
        .split('\n')
        .filter((l) => /estou a estudar/i.test(l) && !/wrongOptions|Portugal|nunca|evita/i.test(l));
      if (bad.length) {
        console.error(`[PT-BR/${uf}] Possible European Portuguese leakage: ${bad.join(' | ')}`);
        errors++;
      }
    }
  }

  const uniqueRules = [...new Set(ruleIds)];
  if (uniqueRules.length === 0 || exRuleRefs.length === 0) {
    console.error(`[${lang.name}] Parsed 0 rules or 0 exercises!`);
    errors++;
  }
  const counts = Object.fromEntries(uniqueRules.map((id) => [id, 0]));
  for (const ref of exRuleRefs) {
    if (!(ref in counts)) {
      console.error(`[${lang.name}] Exercise references unknown ruleId: ${ref}`);
      errors++;
    } else {
      counts[ref]++;
    }
  }
  for (const [id, c] of Object.entries(counts)) {
    if (c < 4) {
      console.error(`[${lang.name}] Rule "${id}" has only ${c} exercises (expected >= 4)`);
      errors++;
    }
  }
  if (dialogueCount < uniqueRules.length) {
    console.error(`[${lang.name}] Dialogues (${dialogueCount}) < rules (${uniqueRules.length})`);
    errors++;
  }
  if (formulaCount < uniqueRules.length) {
    console.error(`[${lang.name}] formulaParts (${formulaCount}) < rules (${uniqueRules.length})`);
    errors++;
  }

  console.log(
    `[${lang.name}] units=${unitFiles.length} rules=${uniqueRules.length} exercises=${exRuleRefs.length} diag=${diagCount} cloze=${clozeCount} dialogues=${dialogueCount} formulas=${formulaCount}`
  );
}

if (errors > 0) {
  console.error(`\nContent validation FAILED with ${errors} error(s).`);
  process.exit(1);
}
console.log('\nContent validation PASSED.');
