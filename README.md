# Las Salsas Dona Mary

Next.js 16 App Router storefront and order flow for Las Salsas Dona Mary.

## Stack

- Next.js 16
- React 19
- TypeScript
- Tailwind CSS 4
- MUI 7
- Drizzle ORM
- Vitest

## Quick Start

1. Install dependencies

```bash
bun install
```

2. Run the dev server

```bash
bun run dev
```

3. Open

http://localhost:3000

## Common Commands

```bash
# Development
bun run dev
bun run dev:turbo

# Quality checks
bun run lint
bun run typecheck
bun run check

# Tests
bun run test
bun run test:run
bun run test:ui

# Production build
bun run build
bun run start

# Database (Drizzle)
bun run db:generate
bun run db:migrate
bun run db:push
bun run db:studio
```

## Pre-Commit Validation

Run this sequence before committing:

```bash
bun run check
bun run test:run
bun run build
```

## Main App Areas

- Public routes: home, menu, cart, checkout, orders
- Admin routes: order operations
- API routes: auth, orders, payments, webhooks

## Notes

- Locale and UI text are managed in components/shared/I18nProvider.tsx.
- Cart and order history persist in browser storage for local flow continuity.
