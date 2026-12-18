# WedWise

Smart Wedding Seating. Happy Celebrations.

## Overview

WedWise is an intelligent wedding seating management platform designed to simplify the process of assigning guests to tables while considering seating preferences, family relationships, accessibility requirements, table capacities, and last-minute RSVP changes.

## Tech Stack

- **Frontend**: React 18, Vite 5, Tailwind CSS 3, Lucide React, React Router 6
- **Backend**: Node.js 24 LTS, Express.js, Prisma ORM, SQLite
- **Testing**: Vitest, Supertest, React Testing Library
- **Development**: npm workspaces, concurrently, ESLint

## Requirements

- **Node.js**: >= 24.0.0 (LTS)
- **npm**: >= 10.0.0

## Quick Start

```bash
# Install dependencies
npm install

# Generate Prisma client and run migrations
npm run db:generate
npm run db:migrate

# Start development servers (frontend + backend)
npm run dev
```

**Local URLs:**
- Frontend: http://localhost:5173
- Backend API: http://localhost:8000
- Health Check: http://localhost:8000/api/health

## Available Commands

| Command | Description |
|---------|-------------|
| `npm run dev` | Start both frontend and backend in development mode |
| `npm run build` | Build frontend for production |
| `npm run test` | Run all tests |
| `npm run lint` | Lint all packages |
| `npm run db:generate` | Generate Prisma client |
| `npm run db:migrate` | Run database migrations |
| `npm run db:studio` | Open Prisma Studio |

## Project Structure

```
WedWise/
├── frontend/          # React + Vite application
├── backend/           # Express.js API with Prisma
├── docs/              # Architecture & migration docs
└── package.json       # Root workspace config
```

## Documentation

- [Architecture](docs/architecture.md)
- [AWS Migration Plan](docs/aws-migration-plan.md)
- [Development Guide](docs/development-guide.md)