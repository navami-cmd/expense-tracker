# Expense Tracker

A web application where users can register, sign in and keep track of their income and expenses. Each user sees only their own transactions.

## Features
- Register and sign in (JWT authentication)
- Add, edit and delete transactions
- Choose income or expense and pick a category from a list
- Total income, total expense and balance

## Tech Stack
Angular (frontend), Node.js with Express (backend), MySQL (database)

## Requirements
Node.js, Angular CLI (`npm install -g @angular/cli`) and MySQL with MySQL Workbench

## How to Run

1. **Database:** run `database/schema.sql` in MySQL Workbench.
2. **Backend:** copy `backend/.env.example` to `backend/.env` (on Windows, run `copy .env.example .env` inside `backend`) and enter your MySQL password in `DB_PASSWORD`. Then:
   ```
   cd backend
   npm install
   node server.js
   ```
3. **Frontend:** keep the backend running and open a new terminal:
   ```
   cd frontend
   npm install
   ng serve
   ```
4. Open http://localhost:4200