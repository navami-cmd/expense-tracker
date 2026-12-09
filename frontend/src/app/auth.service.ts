import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { tap } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);
  private api = 'http://localhost:5000/api';

  register(data: { name: string; email: string; password: string }) {
    return this.http.post<{ message: string }>(`${this.api}/auth/register`, data);
  }

  login(data: { email: string; password: string }) {
    return this.http.post<{ token: string; name: string }>(`${this.api}/auth/login`, data).pipe(
      tap((res) => {
        localStorage.setItem('token', res.token);
        localStorage.setItem('name', res.name);
      }),
    );
  }

  logout() {
    localStorage.removeItem('token');
    localStorage.removeItem('name');
  }

  getName() {
    return localStorage.getItem('name') || '';
  }

  isLoggedIn() {
    return !!localStorage.getItem('token');
  }
}