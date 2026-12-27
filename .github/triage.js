// Labels an issue with the mod and loader picked in the form, and asks once for a missing log.
const data = require('./triage.json');

const LOG_PLEASE = 'Thanks for the report. There is no log yet: please upload `logs/latest.log` ' +
  '(or the file from `crash-reports/`) to https://mclo.gs and add the link here. ' +
  'If nothing crashed and the log shows nothing, just say so.';

// A form answer is the text under "### <label>"; empty answers read "_No response_".
function answer(body, label) {
  const part = (body || '').replace(/\r\n/g, '\n').split(/^### /m)
    .find(text => text.split('\n')[0].trim() === label);
  if (part === undefined) return undefined;
  const text = part.split('\n').slice(1).join('\n').trim();
  return text === '_No response_' ? '' : text;
}

function plan({ action, changes, issue }) {
  const have = issue.labels.map(label => label.name);
  const add = [];
  const remove = [];
  for (const [label, map] of [['Mod', data.mods], ['Loader', data.loaders]]) {
    const value = answer(issue.body, label);
    // Only a changed answer moves labels, so a label corrected by hand survives other edits.
    if (action === 'edited' && (!changes.body || answer(changes.body.from, label) === value)) continue;
    if (value === undefined) continue;
    const want = Object.hasOwn(map, value) ? map[value] : undefined;
    if (want && !have.includes(want)) add.push(want);
    remove.push(...Object.values(map).filter(name => name !== want && have.includes(name)));
  }
  const askForLog = action === 'opened' && have.includes('bug') && !have.includes('needs-info') &&
    answer(issue.body, 'Log') === '';
  return { add, remove, askForLog };
}

async function run({ github, context }) {
  const { add, remove, askForLog } = plan(context.payload);
  const where = { ...context.repo, issue_number: context.payload.issue.number };
  for (const name of remove) await github.rest.issues.removeLabel({ ...where, name });
  if (askForLog) add.push('needs-info');
  if (add.length) await github.rest.issues.addLabels({ ...where, labels: add });
  if (askForLog) await github.rest.issues.createComment({ ...where, body: LOG_PLEASE });
}

module.exports = { plan, run };
