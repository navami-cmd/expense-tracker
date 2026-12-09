import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../auth.service';

@Component({
  selector: 'app-register',
  imports: [FormsModule, RouterLink],
  templateUrl: './register.html',
})
export class Register {
  private auth = inject(AuthService);
  private router = inject(Router);

  name = signal('');
  email = signal('');
  password = signal('');
  error = signal('');
  success = signal('');
  loading = signal(false);

  onSubmit() {
    if (!this.name() || !this.email() || !this.password()) {
      this.error.set('Please fill in all the fields');
      return;
    }
    if (this.password().length < 6) {
      this.error.set('Password must be at least 6 characters');
      return;
    }
    this.loading.set(true);
    this.error.set('');

    this.auth
      .register({ name: this.name(), email: this.email(), password: this.password() })
      .subscribe({
        next: () => {
          this.success.set('Registered successfully! Redirecting to sign in...');
          setTimeout(() => this.router.navigate(['/login']), 1200);
        },
        error: (err) => {
          this.error.set(err.error?.error || 'Error ' + err.status + ': ' + err.message);
          this.loading.set(false);
        },
      });
  }
}