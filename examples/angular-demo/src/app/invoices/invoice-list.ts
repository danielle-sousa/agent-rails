import { CurrencyPipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { InvoiceStatus } from './invoice';
import { InvoiceCard } from './invoice-card';
import { InvoiceStore } from './invoice-store';

@Component({
  selector: 'app-invoice-list',
  imports: [InvoiceCard, CurrencyPipe],
  templateUrl: './invoice-list.html',
  styleUrl: './invoice-list.scss',
})
export class InvoiceList {
  protected readonly store = inject(InvoiceStore);

  protected readonly filters: { value: InvoiceStatus | 'all'; label: string }[] = [
    { value: 'all', label: 'Todas' },
    { value: 'open', label: 'Em aberto' },
    { value: 'overdue', label: 'Vencidas' },
    { value: 'paid', label: 'Pagas' },
  ];
}
