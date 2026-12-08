import { TestBed } from '@angular/core/testing';
import { InvoiceCard } from './invoice-card';
import { Invoice } from './invoice';

const open: Invoice = { id: 'INV-1', customer: 'Atlas', amount: 1250, dueDate: '2026-12-05', status: 'open' };

async function render(invoice: Invoice) {
  const fixture = TestBed.createComponent(InvoiceCard);
  fixture.componentRef.setInput('invoice', invoice);
  await fixture.whenStable();
  return fixture;
}

describe('InvoiceCard', () => {
  it('shows the customer as the card heading', async () => {
    const fixture = await render(open);
    const heading = fixture.nativeElement.querySelector('h3');

    expect(heading.textContent).toContain('Atlas');
  });

  it('emits the invoice id when the user marks it as paid', async () => {
    const fixture = await render(open);
    const emitted: string[] = [];
    fixture.componentInstance.markAsPaid.subscribe((id) => emitted.push(id));

    fixture.nativeElement.querySelector('button').click();

    expect(emitted).toEqual(['INV-1']);
  });

  it('hides the action for paid invoices', async () => {
    const fixture = await render({ ...open, status: 'paid' });

    expect(fixture.nativeElement.querySelector('button')).toBeNull();
  });
});
