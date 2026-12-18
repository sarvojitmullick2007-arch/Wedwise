# WedWise AWS Migration Plan

## Overview

This document outlines the strategy for migrating WedWise from a local development environment to a production-ready AWS architecture. The migration is designed to be incremental, allowing each component to be moved independently while maintaining system functionality.

## Target AWS Architecture

```
┌─────────────────────────────────────────────────────────────────┐
                        AWS Cloud
├─────────────────────────────────────────────────────────────────┤
│  ┌──────────────┐    ┌──────────────┐    ┌──────────────────┐  │
│  │   Amplify    │    │  API Gateway │    │   CloudFront     │  │
│  │  (Frontend)  │◄───│  (REST API)  │◄───│   (CDN/Cache)    │  │
│  └──────────────┘    └──────┬───────┘    └──────────────────┘  │
│                             │                                    │
│                    ┌────────▼────────┐                           │
│                    │   Lambda        │                           │
│                    │  (Backend API)  │                           │
│                    └────────┬────────┘                           │
│                             │                                    │
│              ┌──────────────┼──────────────┐                     │
│              ▼              ▼              ▼                     │
│       ┌────────────┐ ┌────────────┐ ┌────────────┐              │
│       │ DynamoDB   │ │    S3      │ │  Step      │              │
│       │ (Primary)  │ │ (Storage)  │ │ Functions  │              │
│       └────────────┘ └────────────┘ └─────┬──────┘              │
│                                            │                     │
│                                    ┌───────▼───────┐             │
│                                    │  Lambda       │             │
│                                    │ (Optimization │             │
│                                    │  Python/OR-   │             │
│                                    │  Tools)       │             │
│                                    └───────────────┘             │
│                                                                 │
│  ┌──────────────┐    ┌──────────────┐    ┌──────────────────┐  │
│  │   Cognito    │    │ CloudWatch   │    │   CloudWatch     │  │
│  │   (Auth)     │    │   (Logs)     │    │   (Metrics)      │  │
│  └──────────────┘    └──────────────┘    └──────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
```

## Migration Phases

### Phase 1: Foundation (Current - Local Only)
- ✅ Local SQLite with Prisma
- ✅ Express.js backend on Node.js
- ✅ React frontend with Vite
- ✅ Basic API structure
- ✅ Health checks and monitoring endpoints

### Phase 2: Frontend to Amplify
**Timeline:** Week 1-2
**Effort:** Low

#### Steps:
1. Create Amplify app connected to repository
2. Configure build settings:
   ```yaml
   version: 1
   frontend:
     phases:
       preBuild:
         commands:
           - npm ci
       build:
         commands:
           - npm run build
     artifacts:
       baseDirectory: frontend/dist
       files:
         - '**/*'
     cache:
       paths:
         - node_modules/**/*
   ```
3. Configure environment variables in Amplify console
4. Set up custom domain with Route 53
5. Enable branch auto-deployment

#### Considerations:
- Vite build output to `frontend/dist`
- SPA routing requires redirect rules
- Environment variables for API endpoint

### Phase 3: Backend to Lambda + API Gateway
**Timeline:** Week 2-3
**Effort:** Medium

#### Architecture Options:

**Option A: Single Lambda (Mono-Lambda)**
- Entire Express app in one Lambda
- Use `serverless-http` adapter
- Simpler deployment, cold start concerns

**Option B: Function-per-Route (Recommended)**
- Each route group as separate Lambda
- Better cold start performance
- Independent scaling
- More complex deployment

#### Implementation (Option B):
1. Restructure backend for Lambda:
   ```
   backend/
   ├── src/
   │   ├── handlers/          # Lambda handlers
   │   │   ├── health.js
   │   │   ├── weddings.js
   │   │   ├── guests.js
   │   │   ├── tables.js
   │   │   └── seating.js
   │   ├── services/          # Shared business logic
   │   ├── repositories/      # Data access (DynamoDB)
   │   └── utils/
   ```

2. Create Lambda handlers:
   ```javascript
   // src/handlers/health.js
   import { healthCheck } from '../controllers/healthController.js';
   
   export const handler = async (event) => {
     const response = await healthCheck(event);
     return {
       statusCode: response.statusCode,
       headers: { 'Content-Type': 'application/json' },
       body: JSON.stringify(response.body)
     };
   };
   ```

3. Deploy with AWS SAM or Serverless Framework:
   ```yaml
   # template.yaml
   Resources:
     HealthFunction:
       Type: AWS::Serverless::Function
       Properties:
         Handler: src/handlers/health.handler
         Runtime: nodejs20.x
         Events:
           HealthApi:
             Type: Api
             Properties:
               Path: /health
               Method: get
   ```

#### Database Migration: SQLite → DynamoDB

**Data Model Translation:**

| SQLite (Relational) | DynamoDB (NoSQL) |
|---------------------|------------------|
| Wedding table | Partition Key: `WEDDING#<id>` |
| Guest table | Partition Key: `WEDDING#<id>`, Sort Key: `GUEST#<id>` |
| Table table | Partition Key: `WEDDING#<id>`, Sort Key: `TABLE#<id>` |
| SeatingAssignment | Partition Key: `WEDDING#<id>`, Sort Key: `ASSIGNMENT#<guestId>` |

**Access Patterns:**
1. Get wedding by ID → `PK = WEDDING#<id>`
2. Get all guests for wedding → `PK = WEDDING#<id> AND SK begins_with GUEST#`
3. Get guest by ID → `PK = WEDDING#<id> AND SK = GUEST#<id>`
4. Get all tables for wedding → `PK = WEDDING#<id> AND SK begins_with TABLE#`
5. Get seating assignments → `PK = WEDDING#<id> AND SK begins_with ASSIGNMENT#`

**Repository Implementation:**
```javascript
// src/repositories/dynamoDBRepository.js
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, GetCommand, QueryCommand, PutCommand, UpdateCommand, DeleteCommand } from '@aws-sdk/lib-dynamodb';

export class DynamoDBRepository {
  constructor() {
    this.client = DynamoDBDocumentClient.from(new DynamoDBClient({}));
    this.tableName = process.env.DYNAMODB_TABLE;
  }

  async findWeddingById(id) {
    const result = await this.client.send(new GetCommand({
      TableName: this.tableName,
      Key: { PK: `WEDDING#${id}`, SK: 'METADATA' }
    }));
    return result.Item;
  }

  async findGuestsByWedding(weddingId) {
    const result = await this.client.send(new QueryCommand({
      TableName: this.tableName,
      KeyConditionExpression: 'PK = :pk AND begins_with(SK, :sk)',
      ExpressionAttributeValues: {
        ':pk': `WEDDING#${weddingId}`,
        ':sk': 'GUEST#'
      }
    }));
    return result.Items;
  }
  // ... more methods
}
```

### Phase 4: Authentication with Cognito
**Timeline:** Week 3-4
**Effort:** Medium

#### Implementation:
1. Create Cognito User Pool with:
   - Email/password authentication
   - MFA support
   - Custom attributes for wedding access
2. Configure Amplify Auth category
3. Add protected routes in frontend
4. Implement JWT validation in Lambda authorizers
5. Add user management UI

### Phase 5: File Storage with S3
**Timeline:** Week 4
**Effort:** Low

#### Use Cases:
- Venue background images
- Exported PDF reports
- Guest list imports (CSV/Excel)
- Place card generations

#### Implementation:
1. Create S3 bucket with:
   - Versioning enabled
   - Server-side encryption
   - CORS configuration
2. Use presigned URLs for uploads
3. CloudFront for CDN delivery
4. Lambda triggers for post-processing

### Phase 6: Optimization Engine with Step Functions + Lambda
**Timeline:** Week 5-6
**Effort:** High

#### Architecture:
```
Step Functions State Machine
├── ValidateInput (Lambda)
├── PrepareData (Lambda)
├── RunOptimization (Lambda - Python/OR-Tools)
├── ValidateOutput (Lambda)
├── StoreResults (Lambda)
└── NotifyComplete (Lambda)
```

#### Python Optimization Lambda:
1. Create container image with OR-Tools
2. Deploy as Lambda container image
3. Invoke from Step Functions
4. Handle long-running computations (up to 15 min)

#### Container Image:
```dockerfile
FROM public.ecr.aws/lambda/python:3.11

COPY requirements.txt .
RUN pip install -r requirements.txt

COPY optimization_engine.py .
CMD ["optimization_engine.handler"]
```

### Phase 7: Monitoring & Operations
**Timeline:** Ongoing
**Effort:** Medium

#### CloudWatch Setup:
- **Logs**: Centralized Lambda logging
- **Metrics**: Custom metrics for business KPIs
- **Alarms**: Error rates, latency, throttle
- **Dashboards**: Operational visibility

#### X-Ray Tracing:
- Enable for Lambda functions
- Trace API Gateway requests
- Identify performance bottlenecks

## Data Migration Strategy

### Approach: Dual-Write with Cutover
1. **Phase 1**: Write to both SQLite and DynamoDB
2. **Phase 2**: Verify data consistency
3. **Phase 3**: Switch reads to DynamoDB
4. **Phase 4**: Decommission SQLite

### Migration Script:
```javascript
// scripts/migrate-to-dynamodb.js
import { PrismaClient } from '@prisma/client';
import { DynamoDBRepository } from '../src/repositories/dynamoDBRepository.js';

const prisma = new PrismaClient();
const dynamo = new DynamoDBRepository();

async function migrate() {
  const weddings = await prisma.wedding.findMany({
    include: { guests: true, tables: true, assignments: true }
  });

  for (const wedding of weddings) {
    // Write wedding
    await dynamo.createWedding(wedding);
    
    // Write guests
    for (const guest of wedding.guests) {
      await dynamo.createGuest(wedding.id, guest);
    }
    
    // Write tables
    for (const table of wedding.tables) {
      await dynamo.createTable(wedding.id, table);
    }
    
    // Write assignments
    for (const assignment of wedding.assignments) {
      await dynamo.createAssignment(wedding.id, assignment);
    }
  }
}
```

## Cost Estimation (Monthly, US-East-1)

| Service | Estimated Cost | Notes |
|---------|---------------|-------|
| Amplify Hosting | $0.15/GB | Frontend hosting |
| CloudFront | $0.085/GB | CDN |
| API Gateway | $3.50/M requests | REST API |
| Lambda | $0.20/M requests | Compute |
| DynamoDB | $1.25/GB | On-demand |
| S3 | $0.023/GB | Storage |
| Step Functions | $0.025/1K transitions | Workflow |
| Cognito | Free tier | 50K MAU |
| CloudWatch | $0.50/GB | Logs |
| **Total (Small)** | **~$15-30/mo** | Low traffic |
| **Total (Medium)** | **~$100-200/mo** | 10K users |

## Security Checklist

- [ ] Enable WAF on API Gateway
- [ ] Configure CORS properly
- [ ] Use IAM roles with least privilege
- [ ] Enable encryption at rest (DynamoDB, S3)
- [ ] Enable encryption in transit (TLS 1.2+)
- [ ] Implement rate limiting
- [ ] Add request validation
- [ ] Regular security scanning
- [ ] Secrets in AWS Secrets Manager

## Rollback Plan

Each phase should be independently reversible:
1. **Frontend**: DNS switch back to local
2. **Backend**: API Gateway custom domain swap
3. **Database**: Dual-write allows immediate rollback
4. **Auth**: Cognito can be disabled, fallback to mock

## Timeline Summary

| Phase | Duration | Dependencies |
|-------|----------|--------------|
| 2. Frontend → Amplify | 1-2 weeks | None |
| 3. Backend → Lambda | 2-3 weeks | Phase 2 |
| 4. Auth → Cognito | 1-2 weeks | Phase 3 |
| 5. Storage → S3 | 1 week | Phase 3 |
| 6. Optimization → Step Functions | 2-3 weeks | Phase 3, 4 |
| 7. Monitoring | Ongoing | All phases |

**Total Estimated:** 8-12 weeks for full migration

## Next Steps

1. Set up AWS account and organizational structure
2. Create CI/CD pipeline (GitHub Actions → AWS)
3. Implement infrastructure as code (CDK/Terraform)
4. Begin Phase 2 implementation
5. Establish staging environment