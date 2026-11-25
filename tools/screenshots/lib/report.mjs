// JSON + Markdown report. A capture is only "captured" when its files exist and nothing went wrong.
export function summarise(results) {
  const count = (s) => results.filter((r) => r.status === s).length;
  return { requested: results.length, captured: count('captured'), failed: count('failed'), redirected: count('redirected'), skipped: count('skipped') };
}

export function buildReport({ runId, baseURL, sel, selected, matrix, results, unresolvedDynamic }) {
  return {
    runId, generatedAt: new Date().toISOString(), baseURL,
    selection: { pages: selected.map((p) => p.id), routes: selected.map((p) => p.route), themes: sel.themesRaw, viewports: sel.viewportsRaw, auth: sel.authRaw },
    expectedCaptures: matrix.length, summary: summarise(results), unresolvedDynamicRoutes: unresolvedDynamic, results,
  };
}

export function renderMarkdown(report) {
  const s = report.summary;
  const bad = report.results.filter((r) => r.status === 'failed' || r.status === 'redirected' || r.note);
  return [
    '# Vytanexa screenshot run', '',
    `- Run: ${report.runId}`, `- Base URL: ${report.baseURL}`, `- Generated: ${report.generatedAt}`,
    `- Selection: themes=${report.selection.themes}, viewports=${report.selection.viewports}, auth=${report.selection.auth}`,
    `- Pages selected: ${report.selection.pages.length}`, '',
    '## Totals', `- Requested captures: ${s.requested}`, `- Successful: ${s.captured}`, `- Failed: ${s.failed}`,
    `- Redirected (captured the redirect target): ${s.redirected}`, `- Skipped: ${s.skipped}`, '',
    '## Unresolved dynamic routes (need a real URL in routes.json)',
    ...(report.unresolvedDynamicRoutes.length ? report.unresolvedDynamicRoutes.map((r) => `- ${r}`) : ['- None']), '',
    '## Failures, redirects and notes',
    ...(bad.length ? bad.map((r) => `- [${r.status}] ${r.auth}/${r.viewport}/${r.theme} ${r.route}${r.httpStatus ? ` (HTTP ${r.httpStatus})` : ''}${r.finalPath && r.finalPath !== r.route ? ` → ${r.finalPath}` : ''}: ${[...(r.errors ?? []), r.note].filter(Boolean).join('; ')}`) : ['- None']), '',
    'Files are under `{auth/}{viewport}/{theme}/`; see report.json for every combination.',
  ].join('\n');
}
