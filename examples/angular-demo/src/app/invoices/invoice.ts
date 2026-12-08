export type InvoiceStatus = 'open' | 'paid' | 'overdue';

export interface Invoice {
  readonly id: string;
  readonly customer: string;
  readonly amount: number;
  readonly dueDate: string;
  readonly status: InvoiceStatus;
}
