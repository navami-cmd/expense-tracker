import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../auth.service';
import { Category, Transaction, TransactionService } from '../transaction.service';

function today() {
  const d = new Date();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${month}-${day}`;
}

@Component({
  selector: 'app-dashboard',
  imports: [FormsModule],
  templateUrl: './dashboard.html',
})
export class Dashboard {
  private auth = inject(AuthService);
  private txService = inject(TransactionService);
  private router = inject(Router);

  name = this.auth.getName();

  type = signal('expense');
  categoryId = signal<number | null>(null);
  amount = signal('');
  date = signal(today());
  remarks = signal('');

  categories = signal<Category[]>([]);
  transactions = signal<Transaction[]>([]);
  error = signal('');
  success = signal('');
  loading = signal(false);

  constructor() {
    this.loadCategories();
    this.loadTransactions();
  }

  loadCategories() {
    this.txService.getCategories(this.type()).subscribe({
      next: (list) => {
        this.categories.set(list);
        this.categoryId.set(null);
      },
      error: (err) => this.handleError(err),
    });
  }

  loadTransactions() {
    this.txService.getTransactions().subscribe({
      next: (list) => this.transactions.set(list),
      error: (err) => this.handleError(err),
    });
  }

  onTypeChange(newType: string) {
    this.type.set(newType);
    this.loadCategories();
  }

  add() {
    this.error.set('');
    this.success.set('');

    if (!this.categoryId() || !this.amount() || !this.date()) {
      this.error.set('Please select a category and enter the amount and date');
      return;
    }
    if (Number(this.amount()) <= 0) {
      this.error.set('Amount must be greater than 0');
      return;
    }

    this.loading.set(true);
    this.txService
      .addTransaction({
        amount: Number(this.amount()),
        category_id: this.categoryId()!,
        type: this.type(),
        date: this.date(),
        remarks: this.remarks(),
      })
      .subscribe({
        next: () => {
          this.success.set('Transaction added');
          this.amount.set('');
          this.remarks.set('');
          this.categoryId.set(null);
          this.loading.set(false);
          this.loadTransactions();
        },
        error: (err) => {
          this.loading.set(false);
          this.handleError(err);
        },
      });
  }

  handleError(err: any) {
    if (err.status === 401) {
      this.logout();
      return;
    }
    this.error.set(err.error?.error || 'Error ' + err.status + ': ' + err.message);
  }

  logout() {
    this.auth.logout();
    this.router.navigate(['/login']);
  }
}