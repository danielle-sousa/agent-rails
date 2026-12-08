import { Injectable, computed, signal } from '@angular/core';
import { Invoice, InvoiceStatus } from './invoice';

const SAMPLE: Invoice[] = [
  { id: 'INV-1042', customer: 'Atlas Logística', amount: 12850.4, dueDate: '2026-12-05', status: 'open' },
  { id: 'INV-1038', customer: 'Nébula Studio', amount: 3200, dueDate: '2026-11-10', status: 'overdue' },
  { id: 'INV-1031', customer: 'Orla Café', amount: 980.9, dueDate: '2026-10-28', status: 'paid' },
  { id: 'INV-1027', customer: 'Prisma Saúde', amount: 22400, dueDate: '2026-11-30', status: 'open' },
];

@Injectable({ providedIn: 'root' })
export class InvoiceStore {
  private readonly invoices = signal<Invoice[]>(SAMPLE);
  readonly filter = signal<InvoiceStatus | 'all'>('all');

  readonly visible = computed(() => {
    const filter = this.filter();
    return filter === 'all' ? this.invoices() : this.invoices().filter((i) => i.status === filter);
  });

  readonly totalOpen = computed(() =>
    this.invoices()
      .filter((i) => i.status !== 'paid')
      .reduce((sum, i) => sum + i.amount, 0),
  );

  markAsPaid(id: string): void {
    this.invoices.update((list) => list.map((i) => (i.id === id ? { ...i, status: 'paid' } : i)));
  }
}
