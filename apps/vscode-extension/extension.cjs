const vscode = require('vscode');
const { parseSprint, renderBrief } = require('./sprint.cjs');

const viewId = 'bmadSprintBrief.sprints';
const sprintPattern = '**/sprint-status.{yaml,yml,md}';
const excludePattern = '**/{.git,node_modules,vendor}/**';
const decoder = new TextDecoder();

async function findSprints() {
	const files = await vscode.workspace.findFiles(sprintPattern, excludePattern);
	return files.sort((a, b) => sourceLabel(a).localeCompare(sourceLabel(b)));
}

function sourceLabel(uri) {
	return vscode.workspace.asRelativePath(uri, true);
}

async function readSprint(uri) {
	const bytes = await vscode.workspace.fs.readFile(uri);
	return parseSprint(decoder.decode(bytes), uri.path);
}

function errorMessage(error) {
	return error instanceof Error ? error.reason || error.message.split(/\r?\n/, 1)[0] : String(error);
}

class SprintTree {
	constructor() {
		this.changes = new vscode.EventEmitter();
		this.onDidChangeTreeData = this.changes.event;
	}

	refresh() {
		this.changes.fire();
	}

	dispose() {
		this.changes.dispose();
	}

	async getChildren(node) {
		switch (node?.kind) {
			case 'sprint':
				return node.sprint.groups.map((group) => ({ kind: 'group', uri: node.uri, group }));
			case 'group':
				return node.group.stories.map((entry, index) => ({
					kind: 'story',
					id: `${node.uri.toString()}/${node.group.id}/${entry.id}/${index}`,
					entry,
				}));
			case undefined: {
				const files = await findSprints();
				return Promise.all(files.map(async (uri) => {
					try {
						return { kind: 'sprint', uri, sprint: await readSprint(uri) };
					} catch (error) {
						return { kind: 'unreadable', uri, error: errorMessage(error) };
					}
				}));
			}
			default:
				return [];
		}
	}

	getTreeItem(node) {
		const { Collapsed, Expanded, None } = vscode.TreeItemCollapsibleState;
		if (node.kind === 'story') {
			const item = new vscode.TreeItem(node.entry.title, None);
			item.id = node.id;
			item.description = node.entry.status === 'other' && node.entry.originalStatus
				? `${node.entry.id} · ${node.entry.originalStatus}`
				: node.entry.id;
			return item;
		}

		if (node.kind === 'group') {
			const { group, uri } = node;
			const initialState = ['blocked', 'review'].includes(group.id) ? Expanded : Collapsed;
			const item = new vscode.TreeItem(group.title, initialState);
			item.id = `${uri.toString()}/${group.id}`;
			item.description = String(group.stories.length);
			item.iconPath = new vscode.ThemeIcon(group.icon);
			return item;
		}

		const source = sourceLabel(node.uri);
		const sprint = node.sprint;
		const state = sprint?.groups.length ? Collapsed : None;
		const item = new vscode.TreeItem(sprint?.project || source, state);
		item.id = node.uri.toString();
		item.contextValue = node.kind;
		item.iconPath = new vscode.ThemeIcon(sprint ? 'notebook' : 'error');
		item.tooltip = sprint ? source : `${source}\n${node.error}`;
		item.description = sprint ? `${sprint.done}/${sprint.stories.length} done` : 'Cannot read sprint';
		item.command = { command: 'vscode.open', title: 'Open Sprint File', arguments: [node.uri] };
		return item;
	}
}

async function chooseSprint() {
	const files = await findSprints();
	if (files.length === 1) return files[0];
	if (files.length === 0) {
		void vscode.window.showInformationMessage('No sprint-status.yaml, sprint-status.yml or sprint-status.md files found.');
		return undefined;
	}
	const selection = await vscode.window.showQuickPick(
		files.map((uri) => ({ label: sourceLabel(uri), uri })),
		{ placeHolder: 'Choose a sprint file' },
	);
	return selection?.uri;
}

async function generateBrief(node) {
	try {
		const uri = node?.uri ?? await chooseSprint();
		if (!uri) return;
		const sprint = await readSprint(uri);
		const document = await vscode.workspace.openTextDocument({
			language: 'markdown',
			content: renderBrief(sprint, sourceLabel(uri)),
		});
		await vscode.window.showTextDocument(document);
	} catch (error) {
		void vscode.window.showErrorMessage(`Could not create a sprint brief. ${errorMessage(error)}`);
	}
}

function activate(context) {
	const tree = new SprintTree();
	const watcher = vscode.workspace.createFileSystemWatcher(sprintPattern);
	context.subscriptions.push(
		tree,
		vscode.window.registerTreeDataProvider(viewId, tree),
		vscode.commands.registerCommand('bmadSprintBrief.refresh', () => tree.refresh()),
		vscode.commands.registerCommand('bmadSprintBrief.generate', generateBrief),
		watcher,
		watcher.onDidCreate(() => tree.refresh()),
		watcher.onDidChange(() => tree.refresh()),
		watcher.onDidDelete(() => tree.refresh()),
		vscode.workspace.onDidChangeWorkspaceFolders(() => tree.refresh()),
	);
}

module.exports = { activate };
