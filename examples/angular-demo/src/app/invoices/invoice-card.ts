import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, input, output } from '@angular/core';
import { Invoice } from './invoice';

const STATUS_LABEL = { open: 'Em aberto', paid: 'Paga', overdue: 'Vencida' } as const;

@Component({
  selector: 'app-invoice-card',
  imports: [CurrencyPipe, DatePipe],
  templateUrl: './invoice-card.html',
  styleUrl: './invoice-card.scss',
})
export class InvoiceCard {
  readonly invoice = input.required<Invoice>();
  readonly markAsPaid = output<string>();

  protected readonly statusLabel = computed(() => STATUS_LABEL[this.invoice().status]);
  protected readonly canPay = computed(() => this.invoice().status !== 'paid');
}
