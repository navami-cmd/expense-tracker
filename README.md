# Expense Tracker

A web application where users can register, sign in and keep track of their income and expenses. Each user sees only their own transactions. Bills can be uploaded, and the app reads them and categorizes the expense automatically.

## Features
- Register and sign in (JWT authentication)
- Add, edit and delete transactions, as income or expense with a category
- Upload a bill (photo or PDF): the AI reads the merchant, date, total and items and suggests a category. The user checks the details before saving
- Itemwise breakdown of each bill, search and filters, totals, and spending by category

## Tech Stack
Angular (frontend), Node.js with Express (backend), MySQL (database), Google Gemini API (bill reading)

## Requirements
Node.js, Angular CLI (`npm install -g @angular/cli`), MySQL with MySQL Workbench, and a free Gemini API key from https://aistudio.google.com/app/apikey

## How to Run

1. **Database:** run `database/schema.sql` in MySQL Workbench.
2. **Backend:** copy `backend/.env.example` to `backend/.env` (on Windows, run `copy .env.example .env` inside `backend`). In `.env`, set `DB_PASSWORD` to your MySQL password and `GEMINI_API_KEY` to your Gemini key. Then:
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