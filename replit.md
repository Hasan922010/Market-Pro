# MarketPro POS

## Overview

Full-featured Point of Sale + Warehouse + CRM system for food stores. Built in Uzbek language with role-based access control.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **Frontend**: React + Vite + Tailwind CSS + shadcn/ui (at `/`)
- **API framework**: Express 5 (at `/api`)
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)
- **Session**: express-session (cookie-based)

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)

## Demo Credentials

| Username | Password | Role |
|----------|----------|------|
| admin | admin123 | Admin (full access) |
| direktor | director123 | Director (reporting & oversight) |
| sotuvchi | seller123 | Seller (POS only) |
| skladchi | warehouse123 | Warehouse keeper |

## Application Modules

1. **Login** (`/login`) — Username/password auth with role-based access
2. **Dashboard** (`/dashboard`) — Sales stats, charts, low stock alerts
3. **POS / Savdo** (`/savdo`) — Barcode scanning, cart, checkout with multiple payment types
4. **Products / Tovarlar** (`/tovarlar`) — Product catalog with CRUD
5. **Categories / Kategoriyalar** (`/kategoriyalar`) — Category management
6. **Warehouse / Ombor** (`/ombor`) — Inventory, stock movements, expiry tracking
7. **Customers / Mijozlar** (`/mijozlar`) — Customer management + purchase history
8. **Suppliers / Yetkazuvchilar** (`/yetkazuvchilar`) — Supplier management
9. **Debts / Qarzlar** (`/qarzlar`) — Debt tracking and payment
10. **Expenses / Xarajatlar** (`/xarajatlar`) — Expense tracking
11. **Reports / Hisobotlar** (`/hisobotlar`) — Sales charts, profit/loss, top products
12. **Receipts / Cheklar** (`/cheklar`) — Receipt list + print-ready detail view
13. **Returns / Qaytarishlar** (`/qaytarishlar`) — Product returns
14. **Users / Foydalanuvchilar** (`/foydalanuvchilar`) — User management (admin only)
15. **Settings / Sozlamalar** (`/sozlamalar`) — Store settings

## Database Schema

Tables: users, categories, suppliers, customers, products, sales, sale_items, debts, debt_payments, expenses, stock_movements, receipts, product_returns, settings

## Payment Types

- **Naqd** — Cash
- **Karta** — Card
- **Click** — Mobile payment
- **Qarz** — Debt/credit
- **Aralash** — Mixed payment

## Role Permissions

- **Admin**: Full access to all modules
- **Director**: Dashboard, reports, sales view, debts, receipts, customers, suppliers, expenses, warehouse view
- **Seller**: POS only, own receipts
- **Warehouse**: Products, categories, warehouse, suppliers
