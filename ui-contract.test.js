import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('./app.js', import.meta.url), 'utf8');

test('every statically rendered action has a delegated action handler', () => {
  const renderedActions = new Set([...source.matchAll(/data-action="([a-z0-9-]+)"/g)].map(match => match[1]));
  const handledActions = new Set([...source.matchAll(/case '([a-z0-9-]+)'/g)].map(match => match[1]));
  const missing = [...renderedActions].filter(action => !handledActions.has(action));
  assert.deepEqual(missing, []);
});

test('all six primary sections have a page renderer', () => {
  for (const [tab, renderer] of [
    ['growth', 'renderGrowth'], ['focus', 'renderFocus'], ['goals', 'renderGoals'],
    ['journal', 'renderJournal'], ['insights', 'renderInsights']
  ]) {
    assert.match(source, new RegExp(`case '${tab}': return ${renderer}\\(\\);`));
    assert.match(source, new RegExp(`function ${renderer}\\(`));
  }
  assert.match(source, /default: return renderHome\(\);/);
});

test('task management is reachable from the Goals workspace', () => {
  assert.match(source, /\['tasks', 'Tasks'\]/);
  assert.match(source, /case 'task-filter'/);
  assert.match(source, /case 'task-delete'/);
  assert.match(source, /case 'task-edit'/);
  assert.match(source, /case 'task-toggle'/);
});
