import { Component } from '@angular/core';
import { InvoiceList } from './invoices/invoice-list';

@Component({
  selector: 'app-root',
  imports: [InvoiceList],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {}
