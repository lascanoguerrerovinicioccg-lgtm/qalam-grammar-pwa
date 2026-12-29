import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const files = [
  { name: 'EN', path: 'src/data/seedsEn.ts' },
  { name: 'PT-BR', path: 'src/data/seedsPtBR.ts' },
  { name: 'ARZ', path: 'src/data/seedsArz.ts' },
];

let errors = 0;

for (const file of files) {
  const txt = readFileSync(resolve(process.cwd(), file.path), 'utf8');
  const [rulesPart, exPart = ''] = txt.split(/export const [A-Z_]+_EXERCISES/);
  const ruleIds = [...rulesPart.matchAll(/^\s{4}id:\s*'((?:en|pt|arz)-[a-z0-9-]+)'/gm)].map((m) => m[1]);
  const exRuleRefs = [...exPart.matchAll(/^\s{4}ruleId:\s*'([^']+)'/gm)].map((m) => m[1]);
  const diagCount = (exPart.match(/isDiagnostic:\s*true/g) || []).length;
  const clozeCount = (exPart.match(/mode:\s*'cloze_dialogue'/g) || []).length;
  const dialogueCount = (rulesPart.match(/dialogue:\s*\[/g) || []).length;
  const formulaCount = (rulesPart.match(/formulaParts:\s*\[/g) || []).length;

  const uniqueRules = [...new Set(ruleIds)];
  const counts = Object.fromEntries(uniqueRules.map((id) => [id, 0]));
  for (const ref of exRuleRefs) {
    if (!(ref in counts)) {
      console.error(`[${file.name}] Exercise references unknown ruleId: ${ref}`);
      errors++;
    } else {
      counts[ref]++;
    }
  }

  for (const [id, c] of Object.entries(counts)) {
    if (c < 4) {
      console.error(`[${file.name}] Rule "${id}" has only ${c} exercises (expected >= 4)`);
      errors++;
    }
  }
  if (dialogueCount < uniqueRules.length) {
    console.error(`[${file.name}] Dialogues (${dialogueCount}) < rules (${uniqueRules.length})`);
    errors++;
  }
  if (formulaCount < uniqueRules.length) {
    console.error(`[${file.name}] formulaParts (${formulaCount}) < rules (${uniqueRules.length})`);
    errors++;
  }
  if (file.name === 'PT-BR' && /estou a estudar/i.test(txt)) {
    // Allow strictly inside wrongOptions/contrast explanation check
    const lines = txt.split('\n').filter((l) => /estou a estudar/i.test(l) && !/wrongOptions|Portugal|nunca|evita/i.test(l));
    if (lines.length) {
      console.error(`[PT-BR] Possible European Portuguese leakage: ${lines.join(' | ')}`);
      errors++;
    }
  }

  console.log(
    `[${file.name}] rules=${uniqueRules.length} exercises=${exRuleRefs.length} diag=${diagCount} cloze=${clozeCount} dialogues=${dialogueCount} formulas=${formulaCount}`
  );
}

if (errors > 0) {
  console.error(`\nContent validation FAILED with ${errors} error(s).`);
  process.exit(1);
}
console.log('\nContent validation PASSED.');
