const { JSON_SCHEMA, load } = require('js-yaml');

const statuses = [
	{ id: 'blocked', title: 'Blocked', icon: 'warning' },
	{ id: 'review', title: 'Needs review', icon: 'comment-discussion' },
	{ id: 'in-progress', title: 'In progress', icon: 'play-circle' },
	{ id: 'ready-for-dev', title: 'Ready for development', icon: 'circle-outline' },
	{ id: 'backlog', title: 'Backlog', icon: 'list-unordered' },
	{ id: 'done', title: 'Done', icon: 'check' },
	{ id: 'other', title: 'Other status', icon: 'question' },
];

const aliases = new Map([
	['blocked', 'blocked'], ['bloqueado', 'blocked'], ['🚧', 'blocked'],
	['review', 'review'], ['in-review', 'review'], ['revision', 'review'], ['en-revision', 'review'],
	['in-progress', 'in-progress'], ['en-progreso', 'in-progress'], ['parcial', 'in-progress'],
	['🔄', 'in-progress'], ['⏳', 'in-progress'],
	['ready-for-dev', 'ready-for-dev'], ['ready-for-development', 'ready-for-dev'],
	['listo-para-desarrollo', 'ready-for-dev'],
	['backlog', 'backlog'], ['pending', 'backlog'], ['pendiente', 'backlog'],
	['done', 'done'], ['completed', 'done'], ['completado', 'done'], ['✅', 'done'],
]);

function story(id, title, status) {
	const originalStatus = String(status ?? '').trim();
	const normalized = originalStatus
		.replace(/\s*\([^)]*\)/g, '')
		.normalize('NFD')
		.replace(/\p{M}/gu, '')
		.trim()
		.toLowerCase()
		.replace(/[_\s]+/g, '-');
	return {
		id,
		title,
		status: aliases.get(normalized) ?? 'other',
		originalStatus,
	};
}

function parseYamlSprint(text) {
	const document = load(text, { schema: JSON_SCHEMA });
	const rows = document?.development_status;
	if (!rows || typeof rows !== 'object' || Array.isArray(rows)) {
		throw new Error('Expected a development_status mapping in the sprint file.');
	}

	const stories = [];
	for (const [key, status] of Object.entries(rows)) {
		const match = /^(\d+-\d+)(?:-(.+))?$/.exec(key);
		if (!match) continue;
		const [, id, slug] = match;
		const title = slug?.replace(/-/g, ' ') ?? `Story ${id}`;
		stories.push(story(id, title.charAt(0).toUpperCase() + title.slice(1), status));
	}
	const project = typeof document.project === 'string' ? document.project.trim() : '';
	return { project, stories };
}

function parseMarkdownSprint(text) {
	const stories = [];
	let fence;
	for (const line of text.split(/\r?\n/)) {
		const marker = /^ {0,3}(\x60{3,}|~{3,})(.*)$/.exec(line);
		if (fence) {
			if (marker?.[1][0] === fence[0] && marker[1].length >= fence.length && !marker[2].trim()) {
				fence = undefined;
			}
			continue;
		}
		if (marker) {
			fence = marker[1];
			continue;
		}

		const row = /^\s*\|(.*)\|\s*$/.exec(line);
		if (!row) continue;
		const cells = row[1].split(/(?<!\\)\|/).map((cell) => cell.trim().replace(/\\\|/g, '|'));
		if (cells.length !== 3) continue;
		const [id, title, status] = cells;
		if (!/^\d+\.\d+$/.test(id) || !title) continue;
		stories.push(story(id.replace('.', '-'), title, status));
	}
	return { project: '', stories };
}

function parseSprint(text, filePath) {
	const sprint = filePath.toLowerCase().endsWith('.md')
		? parseMarkdownSprint(text)
		: parseYamlSprint(text);

	const byStatus = new Map(statuses.map((status) => [status.id, { ...status, stories: [] }]));
	for (const entry of sprint.stories) byStatus.get(entry.status).stories.push(entry);

	return {
		...sprint,
		groups: [...byStatus.values()].filter((group) => group.stories.length > 0),
		done: byStatus.get('done').stories.length,
	};
}

function markdownText(value) {
	return String(value).replace(/\s+/g, ' ').trim().replace(/[\\\x60*_[\]{}()<>#!~|&]/g, '\\$&');
}

function renderBrief(sprint, source) {
	const project = sprint.project ? ` — ${markdownText(sprint.project)}` : '';
	const lines = [
		`# Sprint brief${project}`,
		'',
		`Source: ${markdownText(source)}`,
		'',
		`**${sprint.done} of ${sprint.stories.length} stories done.**`,
	];

	if (sprint.stories.length === 0) lines.push('', 'No stories found.');

	for (const group of sprint.groups) {
		lines.push('', `## ${group.title} (${group.stories.length})`, '');
		for (const entry of group.stories) {
			const original = group.id === 'other' && entry.originalStatus
				? ` (${markdownText(entry.originalStatus)})`
				: '';
			lines.push(`- ${entry.id} — ${markdownText(entry.title)}${original}`);
		}
	}
	return `${lines.join('\n')}\n`;
}

module.exports = { parseSprint, renderBrief };
