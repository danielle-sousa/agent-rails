---
name: component-tests
description: Write or fix unit tests for Angular 22 components and services with Vitest and TestBed, testing behavior through the DOM instead of implementation details. Use when adding tests, raising coverage, or when the stop gate reports failing tests.
---

# Component tests

## Principles

- Test what the user sees and does: rendered text, roles, emitted outputs, keyboard interaction.
- Query by role or label (`getByRole`-style queries, or `querySelector('button[aria-label=…]')`), not by CSS classes.
- Set signal inputs with `fixture.componentRef.setInput('name', value)`, then `await fixture.whenStable()`.
- One behavior per test. Name tests as sentences: `it('disables submit while the form is invalid')`.

## Skeleton

```ts
import { TestBed } from '@angular/core/testing';
import { InvoiceCard } from './invoice-card';

describe('InvoiceCard', () => {
  it('shows the amount it receives', async () => {
    const fixture = TestBed.createComponent(InvoiceCard);
    fixture.componentRef.setInput('amount', 1250);
    await fixture.whenStable();

    expect(fixture.nativeElement.textContent).toContain('1,250');
  });
});
```

## When the stop gate reports failing tests

1. Read the failure output the gate sent back; do not rerun everything blindly.
2. Decide whether the test or the code is wrong. If the test encodes the intended behavior, fix the code.
3. Never delete, skip (`it.skip`, `xit`) or weaken an assertion to make the gate pass. If a test is genuinely obsolete, say so to the human and leave it in place.
