import { Component, computed, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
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
  imports: [FormsModule, DecimalPipe],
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
  editingId = signal<number | null>(null);

  categories = signal<Category[]>([]);
  transactions = signal<Transaction[]>([]);
  error = signal('');
  success = signal('');
  loading = signal(false);

  totalIncome = computed(() =>
    this.transactions()
      .filter((t) => t.type === 'income')
      .reduce((sum, t) => sum + Number(t.amount), 0),
  );
  totalExpense = computed(() =>
    this.transactions()
      .filter((t) => t.type === 'expense')
      .reduce((sum, t) => sum + Number(t.amount), 0),
  );
  balance = computed(() => this.totalIncome() - this.totalExpense());
    spentPercent = computed(() => {
    const income = this.totalIncome();
    const expense = this.totalExpense();
    if (expense === 0) return 0;
    if (income === 0) return 100;
    return Math.min(100, Math.round((expense / income) * 100));
  });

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
    if (newType === this.type()) return;
    this.type.set(newType);
    this.loadCategories();
  }


  save() {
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

    const data = {
      amount: Number(this.amount()),
      category_id: this.categoryId()!,
      type: this.type(),
      date: this.date(),
      remarks: this.remarks(),
    };

    const id = this.editingId();
    const request = id ? this.txService.updateTransaction(id, data) : this.txService.addTransaction(data);

    this.loading.set(true);
    request.subscribe({
      next: () => {
        this.success.set(id ? 'Transaction updated' : 'Transaction added');
        this.resetForm();
        this.loading.set(false);
        this.loadTransactions();
      },
      error: (err) => {
        this.loading.set(false);
        this.handleError(err);
      },
    });
  }

  edit(t: Transaction) {
    this.error.set('');
    this.success.set('');
    this.editingId.set(t.id);
    this.type.set(t.type);
    this.amount.set(String(Number(t.amount)));
    this.date.set(t.date);
    this.remarks.set(t.remarks || '');

    this.txService.getCategories(t.type).subscribe({
      next: (list) => {
        this.categories.set(list);
        this.categoryId.set(t.category_id);
      },
      error: (err) => this.handleError(err),
    });

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  cancelEdit() {
    this.resetForm();
    this.error.set('');
    this.success.set('');
  }

  remove(t: Transaction) {
    if (!window.confirm('Delete this transaction?')) return;

    this.txService.deleteTransaction(t.id).subscribe({
      next: () => {
        this.success.set('Transaction deleted');
        if (this.editingId() === t.id) this.resetForm();
        this.loadTransactions();
      },
      error: (err) => this.handleError(err),
    });
  }

  resetForm() {
    this.editingId.set(null);
    this.amount.set('');
    this.remarks.set('');
    this.categoryId.set(null);
    this.date.set(today());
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