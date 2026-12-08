# BMAD Sprint Brief

Review a BMAD sprint in the VS Code Explorer. Open **BMAD Sprint Brief** to see what's blocked, needs review, or is done. Use **Generate Markdown Brief** to turn that snapshot into a handoff you can edit and share.

## Review a sprint

1. Open a folder containing one or more `sprint-status.yaml`, `sprint-status.yml`, or `sprint-status.md` files.
2. Expand **BMAD Sprint Brief** in the Explorer. Each sprint shows its completed story count. Expand a sprint to browse the stories by status.
3. Select **Generate Markdown Brief** in the view toolbar or right-click a sprint to generate its brief. The result opens as an unsaved Markdown document. You decide where to save it.

YAML files use BMAD's `development_status` mapping. Markdown files use three-column story tables with IDs such as `1.2`. The view can show several sprints across a multi-root workspace and refreshes when a sprint file is saved.

## Workspace data

The extension reads sprint status files and uses them to build the view and brief. It makes no network requests, collects no telemetry, and does not modify sprint files. Review a brief before sharing it because it contains story titles and statuses from your workspace.

## Build locally

```sh
cd apps/vscode-extension
npm ci
npm run check
npm run package:vsix
```

Install the resulting `bmad-sprint-brief-*.vsix` through **Extensions: Install from VSIX**.

BMAD Sprint Brief is part of the [BMAD Viewer repository](https://github.com/CamiloValderramaGonzalez/bmad-viewer). Roberth Dudiver authored the [original BMAD Viewer editor integration](https://github.com/CamiloValderramaGonzalez/bmad-viewer/pull/3). Report issues in the [project issue tracker](https://github.com/CamiloValderramaGonzalez/bmad-viewer/issues).
