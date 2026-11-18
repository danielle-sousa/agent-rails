---
name: a11y-review
description: Review Angular templates and styles for WCAG 2.2 AA problems that lint rules cannot catch (focus order, announcements, contrast intent, motion). Use before opening a PR that changes UI, or when asked to check accessibility.
---

# Accessibility review

ESLint's template accessibility rules already run after every edit. This skill covers what static rules miss.

## Checklist

Go through the changed templates and report findings as `file:line — problem — suggested fix`.

1. **Keyboard path.** Can every action be reached with Tab and triggered with Enter/Space? Is the order logical? Does any custom widget trap focus?
2. **Focus management.** After opening a dialog, focus moves into it; after closing, it returns to the trigger. After route changes, focus lands somewhere meaningful.
3. **Announcements.** Async results (search results, form errors, toasts) are announced: `aria-live="polite"` region or the CDK `LiveAnnouncer`.
4. **Forms.** Every control has a visible label; errors are linked with `aria-describedby`; required fields are marked in text, not only with color.
5. **Names.** Buttons and links make sense out of context ("Delete invoice 42", not "Click here").
6. **Color and contrast.** Tokens used for text over surfaces should meet 4.5:1 (3:1 for large text and UI parts). Flag any pairing you cannot confirm.
7. **Motion.** Animations respect `@media (prefers-reduced-motion: reduce)`.

## Output

A short list grouped by severity (blocks users / degrades experience / polish). Do not edit files during the review; propose fixes and let the human decide.
