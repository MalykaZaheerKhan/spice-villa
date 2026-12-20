# Spice Villa — Frontend Client

Customer-facing website and staff operations portal for **Spice Villa**, built with React and Vite.

## Features

- **Public Website:** Home, interactive Menu with category filtering and cart drawer, Online Checkout (pickup/delivery), and Table Reservations with QR booking slips.
- **Staff Portal (`/login`):** Role-protected views for Receptionists and Administrators covering Dashboard KPIs, Orders Queue (with cancellation reasons), Reception & Walk-in Check-in, Floor Tables, Billing (automatic Rs. 1,000 deposit deduction), and Profile.
- **Admin Only:** Full Menu & Prices management (add, edit, price updates, availability toggling, and delete).

## Tech Stack

- React 19 + React Router 7
- Vite 8
- Bootstrap 5
- Axios
- ESLint

## Installation

```bash
cd client
npm install
```

## Environment Variables

Copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

| Variable | Description | Example |
| --- | --- | --- |
| `VITE_API_URL` | Base URL for the Spice Villa backend API | `http://localhost:5000/api` |

## Commands

```bash
npm run dev      # Start Vite development server (http://localhost:5173)
npm run build    # Create production build in dist/
npm run preview  # Preview the production build locally
npm run lint     # Run ESLint across the client source
```

## Folder Structure

```text
client/src/
├── api/          # Axios instance and endpoint helpers (auth, menu, orders, reservations, tables, billings)
├── assets/       # Logo and static media assets
├── components/   # Reusable UI (common, layout, menu, reservation, staff)
├── context/      # AuthContext and CartContext providers
├── hooks/        # useAuth, useCart, usePolling
├── pages/
│   ├── public/   # Home, Menu, Reserve, Checkout, Login
│   └── staff/    # Dashboard, Order, Reservations, Tables, MenuManagement, Billing, Profile
├── routes/       # AppRoutes and ProtectedRoute (role guards)
├── styles/       # Theme styling
└── utils/        # Date and price formatters
```
