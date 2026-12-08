const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const test = require('node:test');
const { parseSprint, renderBrief } = require('../sprint.cjs');

test('reads the bundled YAML example without counting epics or retrospectives as stories', () => {
	const fixture = join(__dirname, '../../../example-data/_bmad-output/implementation-artifacts/sprint-status.yaml');
	const sprint = parseSprint(readFileSync(fixture, 'utf8'), 'sprint-status.yaml');

	assert.equal(sprint.project, 'example-project');
	assert.equal(sprint.stories.length, 5);
	assert.equal(sprint.done, 2);
	assert.deepEqual(sprint.groups.map((group) => group.id), ['backlog', 'done']);
	assert.equal(sprint.stories[0].title, 'Project setup');
});

test('uses readiness, blockers and review as distinct groups in Markdown tables', () => {
	const text = [
		'## Epic 1: Foundation',
		'| Story | Description | Status |',
		'| --- | --- | --- |',
		'| 1.1 | Release \\| packaging | Bloqueado |',
		'| 1.2 | Dashboard | En revisión |',
		'| 1.3 | Help | Ready for dev |',
		'| 1.4 | Docs | ✅ |',
		'| 1.5 | Follow up | awaiting stakeholder |',
		'~~~markdown',
		'| 1.6 | This is an example | Done |',
		'~~~',
	].join('\r\n');
	const sprint = parseSprint(text, 'sprint-status.md');

	assert.deepEqual(sprint.groups.map((group) => group.id), ['blocked', 'review', 'ready-for-dev', 'done', 'other']);
	assert.equal(sprint.groups[0].stories[0].title, 'Release | packaging');
	assert.equal(sprint.done, 1);
	assert.match(renderBrief(sprint, 'demo/sprint-status.md'), /1-5 — Follow up \(awaiting stakeholder\)/);
});

test('generates a usable brief for an empty sprint and reports an invalid YAML shape', () => {
	assert.match(renderBrief(parseSprint('development_status: {}', 'sprint-status.yml'), 'sprint-status.yml'), /No stories found/);
	assert.throws(() => parseSprint('development_status: [done]', 'sprint-status.yaml'), /mapping/);
});

test('keeps workspace Markdown and HTML literal in the generated brief', () => {
	const sprint = parseSprint('| 1.1 | ![icon](https://example.com/image.png) <tag> | review |', 'sprint-status.md');
	const brief = renderBrief(sprint, 'repo/[sprint].md');

	assert.match(brief, /Source: repo\/\\\[sprint\\\]\.md/);
	assert.ok(brief.includes(String.raw`\!\[icon\]\(https://example.com/image.png\) \<tag\>`));
});
