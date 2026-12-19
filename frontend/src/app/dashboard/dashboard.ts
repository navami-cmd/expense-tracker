import { Component, computed, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../auth.service';
import { BillItem, BillResult, Category, Transaction, TransactionService } from '../transaction.service';

function today() {
  const d = new Date();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${month}-${day}`;
}

// "2026-12" becomes "December 2026"
function monthLabel(ym: string) {
  const [y, m] = ym.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleString('en-US', { month: 'long', year: 'numeric' });
}

@Component({
  selector: 'app-dashboard',
  imports: [FormsModule, DecimalPipe, DatePipe],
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

  analyzing = signal(false);
  billNote = signal('');
  billWarning = signal(false);
  billItems = signal<BillItem[]>([]);

  openId = signal<number | null>(null);
  openItems = signal<BillItem[]>([]);

  // which tab is open on the right: the list or the category breakdown
  view = signal<'list' | 'chart'>('list');

  // filters for the list
  search = signal('');
  filterType = signal('all');
  filterMonth = signal('all');

  months = computed(() => {
    const unique = new Set(this.transactions().map((t) => t.date.slice(0, 7)));
    return Array.from(unique)
      .sort()
      .reverse()
      .map((m) => ({ value: m, label: monthLabel(m) }));
  });

  filtered = computed(() => {
    const q = this.search().trim().toLowerCase();
    return this.transactions().filter(
      (t) =>
        (this.filterType() === 'all' || t.type === this.filterType()) &&
        (this.filterMonth() === 'all' || t.date.startsWith(this.filterMonth())) &&
        (!q || t.category.toLowerCase().includes(q) || (t.remarks || '').toLowerCase().includes(q)),
    );
  });

  filtersOn = computed(
    () => this.search().trim() !== '' || this.filterType() !== 'all' || this.filterMonth() !== 'all',
  );

  // the summary boxes follow the filters
  totalIncome = computed(() =>
    this.filtered()
      .filter((t) => t.type === 'income')
      .reduce((sum, t) => sum + Number(t.amount), 0),
  );
  totalExpense = computed(() =>
    this.filtered()
      .filter((t) => t.type === 'expense')
      .reduce((sum, t) => sum + Number(t.amount), 0),
  );
  balance = computed(() => this.totalIncome() - this.totalExpense());

  // spending by category, biggest first (follows the filters too)
  breakdown = computed(() => {
    const totals = new Map<string, number>();
    for (const t of this.filtered()) {
      if (t.type !== 'expense') continue;
      totals.set(t.category, (totals.get(t.category) || 0) + Number(t.amount));
    }
    const sum = Array.from(totals.values()).reduce((a, b) => a + b, 0);
    return Array.from(totals.entries())
      .map(([name, total]) => {
        const pct = sum > 0 ? (total / sum) * 100 : 0;
        return { name, total, percent: Math.round(pct), bar: Math.max(2, pct) };
      })
      .sort((a, b) => b.total - a.total);
  });

  itemsTotal = computed(() => this.billItems().reduce((sum, it) => sum + (it.price ?? 0), 0));
  itemsDiffer = computed(() => {
    const items = this.itemsTotal();
    const amount = Number(this.amount());
    return items > 0 && amount > 0 && Math.abs(items - amount) > 0.01;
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

  clearFilters() {
    this.search.set('');
    this.filterType.set('all');
    this.filterMonth.set('all');
  }

  onTypeChange(newType: string) {
    if (newType === this.type()) return;
    this.type.set(newType);
    this.billItems.set([]);
    this.loadCategories();
  }

  onBillSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    this.error.set('');
    this.success.set('');
    this.billNote.set('');

    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'application/pdf'];
    if (!allowed.includes(file.type)) {
      this.error.set('Please upload a JPG, PNG, WEBP or PDF file');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      this.error.set('File is too large (max 8 MB)');
      return;
    }

    this.analyzing.set(true);
    this.txService.analyzeBill(file).subscribe({
      next: (res) => {
        this.analyzing.set(false);
        this.fillFromBill(res);
      },
      error: (err) => {
        this.analyzing.set(false);
        this.handleError(err);
      },
    });
  }

  private fillFromBill(res: BillResult) {
    this.editingId.set(null);
    this.type.set('expense');
    this.amount.set(res.amount !== null ? String(res.amount) : '');
    this.date.set(res.date || today());
    this.remarks.set(res.merchant || '');
    this.billItems.set(res.items || []);

    this.txService.getCategories('expense').subscribe({
      next: (list) => {
        this.categories.set(list);
        this.categoryId.set(res.category_id);
      },
      error: (err) => this.handleError(err),
    });

    const missing: string[] = [];
    if (res.amount === null) missing.push('amount');
    if (!res.date) missing.push('date');
    if (res.category_id === null) missing.push('category');

    if (missing.length > 0) {
      this.billWarning.set(true);
      this.billNote.set('Could not read the ' + missing.join(', ') + ' from this bill. Please fill it in yourself.');
    } else if (res.confidence !== null && res.confidence < 0.7) {
      this.billWarning.set(true);
      this.billNote.set('I am not very sure about this bill. Please check the details and items carefully before adding.');
    } else {
      this.billWarning.set(false);
      this.billNote.set('Filled from your bill. Please check the details and items, then click Add Transaction.');
    }
  }

  removeItem(index: number) {
    this.billItems.update((list) => list.filter((_, i) => i !== index));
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

    const id = this.editingId();
    const data = {
      amount: Number(this.amount()),
      category_id: this.categoryId()!,
      type: this.type(),
      date: this.date(),
      remarks: this.remarks(),
      // items are only sent when a new transaction comes from a bill
      items: id ? undefined : this.billItems(),
    };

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
    this.billNote.set('');
    this.billItems.set([]);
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

    // on a narrow screen the form is above the list, so scroll up to it
    if (window.innerWidth <= 960) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  cancelEdit() {
    this.resetForm();
    this.error.set('');
    this.success.set('');
  }

  toggleItems(t: Transaction) {
    if (this.openId() === t.id) {
      this.openId.set(null);
      return;
    }
    this.txService.getItems(t.id).subscribe({
      next: (rows) => {
        this.openItems.set(rows);
        this.openId.set(t.id);
      },
      error: (err) => this.handleError(err),
    });
  }

  remove(t: Transaction) {
    if (!window.confirm('Delete this transaction?')) return;

    this.txService.deleteTransaction(t.id).subscribe({
      next: () => {
        this.success.set('Transaction deleted');
        if (this.editingId() === t.id) this.resetForm();
        if (this.openId() === t.id) this.openId.set(null);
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
    this.billNote.set('');
    this.billItems.set([]);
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