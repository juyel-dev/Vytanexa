// CI "validate" step: no dependencies, no browser. Fails fast on a bad selection and prints the capture matrix.
import { makePlan } from './lib/plan.mjs';

const plan = await makePlan();
if (plan.disabled) {
  console.log('Screenshot generation is OFF (set "enable" to run). Nothing to do.');
  process.exit(0);
}
console.log(`Discovered ${plan.catalog.templates.length} page templates, ${plan.catalog.pages.length} capturable pages.`);
if (plan.catalog.unresolvedDynamic.length) console.log(`Unresolved dynamic templates (need a real URL): ${plan.catalog.unresolvedDynamic.join(', ')}`);
if (plan.errors.length) {
  console.error('\nInvalid selection:\n' + plan.errors.map((e) => `  - ${e}`).join('\n'));
  console.error('\nKnown page ids:\n  ' + plan.catalog.pages.map((p) => p.id).join(', '));
  process.exit(2);
}
console.log(`\nSelected pages (${plan.selected.length}): ${plan.selected.map((p) => p.id).join(', ')}`);
console.log(`Themes=${plan.sel.themesRaw} viewports=${plan.sel.viewportsRaw} auth=${plan.sel.authRaw}`);
console.log(`Expected captures: ${plan.matrix.length}`);
