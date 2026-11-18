# AGENTS.md

Instructions for AI coding agents (Claude Code, GitHub Copilot, Cursor) working in this Angular workspace.
Keep this file short: it is loaded on every request. Detailed workflows live in skills (`.claude/skills/`).

## Stack

- Angular 22, standalone APIs only, zoneless change detection
- TypeScript strict mode
- Unit tests: Vitest through `ng test`
- Styles: SCSS with design tokens in `src/styles/_tokens.scss`

## Commands

| Goal | Command |
| --- | --- |
| Type check | `npx tsc --noEmit -p tsconfig.app.json` |
| Lint (TS + template a11y) | `npx eslint src` |
| Unit tests | `npx ng test --watch=false` |
| Generate a component | `npx ng generate component <path/name>` |

Prefer the Angular CLI MCP server (`angular-cli`) for documentation, best practices and code generation when it is available.

## Conventions

- Components: standalone, signal inputs/outputs (`input()`, `output()`, `model()`), `inject()` instead of constructor injection.
- Change detection: OnPush is the default in Angular 22, so do not set `changeDetection`. Never add `ChangeDetectionStrategy.Eager` to make a binding update; fix the state with signals instead.
- State: signals and `computed()`; RxJS only at the edges (HTTP, events) and converted with `toSignal()`.
- Forms: Signal Forms for new forms.
- Templates: native control flow (`@if`, `@for` with `track`, `@switch`). No `*ngIf` / `*ngFor`.
- Accessibility (WCAG 2.2 AA): semantic HTML first, every interactive element reachable by keyboard, visible focus, labels for every form control, no `click` handlers on non-interactive elements.
- Styling: colors, spacing and radii come from tokens (`var(--…)`). Raw hex/rgb values only inside `_tokens.scss`.
- Every new component or service gets a `.spec.ts` next to it.
- No `any`. Use `unknown` and narrow it.

## What the harness enforces

`agent-rails` runs hooks around every agent session. You do not need to run these checks by hand, but you should expect them:

- **Before a tool runs**: edits to protected files (env files, `angular.json`, `package-lock.json`, lint config, the harness itself) are denied; so are `git push`, recursive deletes and installing new packages. If you need one of these, stop and explain why to the human.
- **After you edit a file**: ESLint (including template accessibility rules), a design-token check on styles, and a check that rejects `eslint-disable` / `@ts-ignore`. Fix what it reports before continuing.
- **When you finish**: type check, lint and unit tests run on the project. If they fail, you will be asked to continue until they pass.

Do not try to work around these checks. A blocked action is information, not an obstacle.
