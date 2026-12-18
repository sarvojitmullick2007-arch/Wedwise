# WedWise Architecture Documentation

## Overview

WedWise is a smart wedding seating management platform built with a modern, scalable architecture that supports local development and future AWS cloud deployment.

## Technology Stack

### Frontend
- **React 18** - Component-based UI library
- **Vite** - Fast build tool and dev server
- **Tailwind CSS** - Utility-first CSS framework
- **shadcn/ui** - Accessible component library (custom implementation)
- **Lucide React** - Icon library
- **React Router v6** - Client-side routing
- **Vitest + React Testing Library** - Testing framework

### Backend
- **Node.js 18+** - JavaScript runtime
- **Express.js** - Web application framework
- **Prisma ORM** - Database toolkit
- **SQLite** - Local development database
- **Vitest + Supertest** - Testing framework

### Development Tools
- **npm Workspaces** - Monorepo management
- **concurrently** - Parallel process execution
- **ESLint** - Code linting

## Project Structure

```
WedWise/
├── frontend/                 # React frontend application
│   ├── src/
│   │   ├── components/      # Reusable UI components
│   │   │   ├── ui/         # Base UI components (Button, Card, Input, Badge)
│   │   │   └── layout/     # Layout components (Sidebar, TopNav, Layout)
│   │   ├── pages/          # Page components
│   │   ├── services/       # API service layer
│   │   ├── utils/          # Utility functions
│   │   ├── styles/         # Global styles
│   │   ├── App.jsx         # Main app component
│   │   └── main.jsx        # Entry point
│   └── package.json
├── backend/                  # Express.js backend API
│   ├── src/
│   │   ├── config/         # Configuration management
│   │   ├── controllers/    # Request handlers
│   │   ├── routes/         # Route definitions
│   │   ├── middleware/     # Express middleware
│   │   ├── lib/            # Shared libraries (Prisma client)
│   │   ├── app.js          # Express app configuration
│   │   └── server.js       # Server entry point
│   ├── prisma/
│   │   └── schema.prisma   # Database schema
│   └── package.json
├── docs/                     # Documentation
└── package.json              # Root workspace configuration
```

## Architecture Patterns

### Separation of Concerns
- **Frontend/Backend separation** - Independent deployments
- **Repository pattern** - Data access abstraction (planned for backend)
- **Service layer** - Business logic separation
- **Component-based UI** - Reusable, composable frontend components

### API Design
- **RESTful endpoints** under `/api/v1/`
- **Versioned API** for future compatibility
- **Consistent error responses** with error codes
- **Health check endpoint** at `/api/health`

### Database Design
- **Prisma ORM** for type-safe database access
- **SQLite** for local development
- **Relational schema** with proper constraints
- **Migration system** for schema evolution

## Data Models

### Wedding
Represents a wedding event with basic information.

### Guest
Individual guests linked to a wedding with RSVP status and grouping.

### Table
Seating tables with capacity and zone assignments.

### SeatingAssignment
Many-to-one relationship between guests and tables.

## Frontend Architecture

### State Management
- **React hooks** for local component state
- **Custom hooks** for shared logic (planned)
- **Context API** for global state (planned)

### Routing
- **React Router v6** with nested routes
- **Layout component** wraps authenticated routes
- **Protected routes** ready for auth integration

### Styling
- **Tailwind CSS** with custom WedWise color palette
- **CSS variables** for theming
- **Responsive design** mobile-first approach
- **Component variants** using clsx + tailwind-merge

### API Integration
- **Centralized API service** with error handling
- **Vite proxy** for development
- **Typed responses** (planned with Zod validation)

## Backend Architecture

### Request Flow
```
Request → Middleware → Routes → Controllers → Services → Repositories → Database
                ↓
           Error Handler
```

### Middleware Stack
1. **Helmet** - Security headers
2. **CORS** - Cross-origin configuration
3. **Morgan** - Request logging
4. **Body parsers** - JSON/URL-encoded
5. **Error handler** - Centralized error processing

### Error Handling
- **Custom error classes** (AppError, NotFoundError, ValidationError)
- **Async handler wrapper** for promise-based routes
- **Global error middleware** with structured responses
- **Development/Production** error detail levels

## Security Considerations

- **Helmet** for security headers
- **CORS** configured for specific origin
- **Environment variables** for secrets
- **No hardcoded credentials**
- **Input validation** with Zod (planned)
- **Rate limiting** (planned)

## Development Workflow

### Local Development
```bash
npm install          # Install all dependencies
npm run db:generate  # Generate Prisma client
npm run db:migrate   # Run database migrations
npm run dev          # Start both frontend and backend
```

### Testing
```bash
npm run test         # Run all tests
npm run test:watch   # Watch mode
```

### Building
```bash
npm run build        # Build frontend for production
```

## Future Extensibility

### AWS Migration Ready
- Stateless backend for Lambda
- Database abstraction for DynamoDB
- Frontend ready for Amplify
- Configuration via environment variables

### Feature Extensions
- Authentication (Cognito)
- File storage (S3)
- Real-time updates (WebSocket/AppSync)
- Background jobs (Step Functions)
- Python optimization service (Lambda)

## Performance Considerations

- **Vite** for fast HMR
- **Code splitting** via React.lazy (planned)
- **Database indexing** on foreign keys
- **Connection pooling** for production
- **Caching strategy** (planned)

## Monitoring & Observability

- **Structured logging** with Morgan
- **Health check endpoint** for load balancers
- **Error tracking** ready for integration
- **Performance metrics** (planned)