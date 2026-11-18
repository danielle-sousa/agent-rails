---
name: angular-component
description: Create or refactor an Angular 22 component following this workspace's conventions (standalone, signal inputs, native control flow, accessible markup, design tokens, spec file). Use when the task is to add a new component, split a large one, or modernize an existing one.
---

# Angular component

## Steps

1. **Check for an existing component first.** Search `src/app` for something similar before creating a new one. Reuse beats duplication.
2. **Generate with the CLI** so file names and selectors follow the workspace schematics:
   `npx ng generate component <feature>/<name>` (or the `angular-cli` MCP tool, when available).
3. **Shape the class:**
   - Leave `changeDetection` unset: OnPush is the default in Angular 22. If a binding does not update, the state is not a signal yet; never fall back to `ChangeDetectionStrategy.Eager`.
   - Inputs with `input()` / `input.required()`, outputs with `output()`, two-way binding with `model()`.
   - Dependencies with `inject()`.
   - Derived state with `computed()`. No manual subscriptions in components; use `toSignal()` at the boundary.
4. **Write the template:**
   - Native control flow: `@if`, `@for (item of items(); track item.id)`, `@switch`.
   - Semantic elements (`button`, `a`, `nav`, `ul`, `label`) before ARIA. Add ARIA only when no native element fits.
   - Interactive elements must work with the keyboard. Never put `(click)` on a `div` or `span`.
   - Images need `alt` (empty `alt=""` when decorative). Icons-only buttons need `aria-label`.
5. **Style with tokens:** use `var(--color-…)`, `var(--space-…)`, `var(--radius-…)` from `src/styles/_tokens.scss`. If a token is missing, say so to the human instead of hardcoding a value.
6. **Test it:** `<name>.spec.ts` covering rendering of required inputs, each output, and one keyboard interaction when the component is interactive.

## Done when

- `npx eslint <files>` passes (this includes template accessibility rules).
- `npx ng test --watch=false` passes.
- No raw colors in the component stylesheet.
