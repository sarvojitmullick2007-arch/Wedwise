# WedWise Development Guide

## Prerequisites

- **Node.js** 24.0.0 or higher (LTS)
- **npm** 10.0.0 or higher
- **Git** for version control

## Getting Started

### 1. Clone and Install

```bash
git clone <repository-url>
cd WedWise

# Install all dependencies (root, frontend, backend)
npm install
```

This uses npm workspaces to install dependencies for both frontend and backend.

### 2. Environment Configuration

#### Backend
```bash
cd backend
cp .env.example .env
```

Edit `.env` with your configuration:
```env
DATABASE_URL="file:./dev.db"
PORT=8000
NODE_ENV=development
CORS_ORIGIN=http://localhost:5173
```

#### Frontend
The frontend uses Vite's proxy for API calls, so no separate `.env` is needed for local development.

### 3. Database Setup

```bash
# Generate Prisma client
npm run db:generate

# Run migrations
npm run db:migrate

# (Optional) Open Prisma Studio to view data
npm run db:studio
```

### 4. Start Development Servers

```bash
# From root directory - starts both frontend and backend
npm run dev
```

**Expected URLs:**
- Frontend: http://localhost:5173
- Backend API: http://localhost:8000
- Health Check: http://localhost:8000/api/health
- Prisma Studio: http://localhost:5555 (when running `db:studio`)

### 5. Run Tests

```bash
# Run all tests
npm run test

# Run backend tests only
cd backend && npm test

# Run frontend tests only
cd frontend && npm test

# Watch mode
npm run test:watch
```

### 6. Linting

```bash
# Lint all packages
npm run lint

# Lint backend only
cd backend && npm run lint

# Lint frontend only
cd frontend && npm run lint
```

### 7. Build for Production

```bash
# Build frontend
npm run build

# Output will be in frontend/dist/
```

## Project Commands Reference

### Root Commands
| Command | Description |
|---------|-------------|
| `npm run dev` | Start both frontend and backend in development mode |
| `npm run build` | Build frontend for production |
| `npm run test` | Run all tests |
| `npm run lint` | Lint all packages |
| `npm run db:generate` | Generate Prisma client |
| `npm run db:migrate` | Run database migrations |
| `npm run db:push` | Push schema changes without migration |
| `npm run db:studio` | Open Prisma Studio |

### Backend Commands
| Command | Description |
|---------|-------------|
| `npm run dev` | Start backend with file watching |
| `npm run start` | Start backend in production mode |
| `npm run test` | Run backend tests |
| `npm run test:watch` | Run backend tests in watch mode |
| `npm run lint` | Lint backend code |
| `npm run db:generate` | Generate Prisma client |
| `npm run db:migrate` | Run migrations |
| `npm run db:push` | Push schema changes |
| `npm run db:studio` | Open Prisma Studio |
| `npm run db:seed` | Seed database (when implemented) |

### Frontend Commands
| Command | Description |
|---------|-------------|
| `npm run dev` | Start Vite dev server |
| `npm run build` | Build for production |
| `npm run preview` | Preview production build |
| `npm run test` | Run frontend tests |
| `npm run test:watch` | Run tests in watch mode |
| `npm run lint` | Lint frontend code |

## Development Workflow

### Adding a New Feature

1. **Create a branch**
   ```bash
   git checkout -b feature/your-feature-name
   ```

2. **Backend changes** (if needed)
   - Add Prisma schema changes in `backend/prisma/schema.prisma`
   - Run `npm run db:migrate` to create migration
   - Implement repository/service/controller/route layers
   - Add tests in `backend/tests/`

3. **Frontend changes**
   - Create components in `frontend/src/components/`
   - Create pages in `frontend/src/pages/`
   - Add API service calls in `frontend/src/services/api.js`
   - Add tests in `frontend/src/**/*.test.jsx`

4. **Test locally**
   ```bash
   npm run test
   npm run lint
   ```

5. **Commit and push**
   ```bash
   git add .
   git commit -m "feat: your feature description"
   git push origin feature/your-feature-name
   ```

### Database Schema Changes

1. Edit `backend/prisma/schema.prisma`
2. Run `npm run db:migrate` (creates migration file)
3. Review generated migration in `backend/prisma/migrations/`
4. Commit migration files

### Adding Dependencies

```bash
# Backend dependency
cd backend && npm install package-name

# Frontend dependency
cd frontend && npm install package-name

# Dev dependency
cd backend && npm install -D package-name
```

## Code Style Guidelines

### JavaScript/React
- Use ES Modules (`import`/`export`)
- Use `const`/`let`, avoid `var`
- Prefer arrow functions
- Use optional chaining (`?.`) and nullish coalescing (`??`)
- Destructuring for props and imports

### React Components
- Functional components with hooks
- PascalCase for component names
- colocate related components
- Use `forwardRef` for wrapper components
- Extract custom hooks for shared logic

### CSS/Tailwind
- Use Tailwind utility classes
- Custom colors from `wedwise` palette
- Use `cn()` utility for conditional classes
- Mobile-first responsive design

### API Design
- RESTful endpoints under `/api/v1/`
- Consistent error format:
  ```json
  {
    "success": false,
    "error": {
      "code": "ERROR_CODE",
      "message": "Human readable message"
    }
  }
  ```
- Use proper HTTP status codes
- Validate input with Zod

## Testing Guidelines

### Backend Tests
- Test controllers with Supertest
- Mock Prisma client for unit tests
- Test error cases and edge cases
- Use `asyncHandler` wrapper in tests

### Frontend Tests
- Test components with React Testing Library
- Test user interactions, not implementation
- Mock API calls with MSW or vi.mock
- Test accessibility (aria attributes)

## Common Tasks

### Reset Database
```bash
cd backend
rm prisma/dev.db
npm run db:migrate
```

### View Database
```bash
npm run db:studio
# Opens http://localhost:5555
```

### Check Health Endpoint
```bash
curl http://localhost:8000/api/health
```

### Update Prisma Client
```bash
npm run db:generate
```

## Troubleshooting

### Port Already in Use
```bash
# Find process on port 8000
lsof -i :8000
# Kill it
kill -9 <PID>

# Or use different port in backend/.env
PORT=8001
```

### Prisma Client Out of Sync
```bash
cd backend
npm run db:generate
```

### Module Not Found Errors
```bash
# Reinstall all dependencies
rm -rf node_modules backend/node_modules frontend/node_modules
npm install
```

### Frontend Not Proxying to Backend
- Check `frontend/vite.config.js` proxy configuration
- Ensure backend is running on port 8000
- Check browser network tab for proxy errors

### Tailwind Styles Not Applying
- Ensure `frontend/src/styles/globals.css` is imported in `main.jsx`
- Check `tailwind.config.js` content paths
- Restart Vite dev server

## IDE Setup

### VS Code Extensions (Recommended)
- ESLint
- Prettier
- Tailwind CSS IntelliSense
- Prisma
- React Developer Tools

### Settings (`.vscode/settings.json`)
```json
{
  "editor.formatOnSave": true,
  "editor.codeActionsOnSave": {
    "source.fixAll.eslint": "explicit"
  },
  "tailwindCSS.includeLanguages": {
    "javascript": "javascript",
    "javascriptreact": "javascript"
  }
}
```

## Deployment Checklist (Future)

- [ ] All tests pass
- [ ] Linting passes
- [ ] Build succeeds
- [ ] Environment variables configured
- [ ] Database migrations applied
- [ ] Health endpoint returns 200
- [ ] Frontend builds to `dist/`
- [ ] API endpoints tested

## Useful Resources

- [Prisma Documentation](https://www.prisma.io/docs)
- [React Router Documentation](https://reactrouter.com)
- [Tailwind CSS Documentation](https://tailwindcss.com/docs)
- [Vite Documentation](https://vitejs.dev)
- [Express.js Documentation](https://expressjs.com)
- [Vitest Documentation](https://vitest.dev)
- [Testing Library Documentation](https://testing-library.com)