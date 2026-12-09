import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';

export interface Category {
  id: number;
  name: string;
  type: string;
}

export interface Transaction {
  id: number;
  amount: string;
  type: string;
  date: string;
  remarks: string | null;
  category: string;
  category_id: number;
}

export interface NewTransaction {
  amount: number;
  category_id: number;
  type: string;
  date: string;
  remarks: string;
}

@Injectable({ providedIn: 'root' })
export class TransactionService {
  private http = inject(HttpClient);
  private api = 'http://localhost:5000/api';

  getCategories(type: string) {
    return this.http.get<Category[]>(`${this.api}/categories`, { params: { type } });
  }

  getTransactions() {
    return this.http.get<Transaction[]>(`${this.api}/transactions`);
  }

  addTransaction(data: NewTransaction) {
    return this.http.post<{ message: string }>(`${this.api}/transactions`, data);
  }

  updateTransaction(id: number, data: NewTransaction) {
    return this.http.put<{ message: string }>(`${this.api}/transactions/${id}`, data);
  }

  deleteTransaction(id: number) {
    return this.http.delete<{ message: string }>(`${this.api}/transactions/${id}`);
  }
}