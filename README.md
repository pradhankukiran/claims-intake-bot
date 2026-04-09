# Claims Intake Bot

A production-quality FNOL (First Notice of Loss) insurance claims intake platform built with a microservices architecture.

## Architecture

```
React SPA (:3000) → nginx → API Gateway (:5000)
                                ├── JWT auth + login
                                ├── YARP proxy → Claims Service (:8080)
                                │                   ├── PostgreSQL (:5432)
                                │                   └── RabbitMQ publish
                                └── /api/chat → Rasa (:5005)
                                                  └── Rasa Actions (:5055)
                                                        └── Claims Service API

Notification Service ← RabbitMQ consume ← claim.created events
```

**8 containers**: PostgreSQL, RabbitMQ, Claims Service, Notification Service, API Gateway, Rasa, Rasa Actions, React Frontend

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 19, TypeScript, Tailwind CSS v4, Vite |
| API Gateway | .NET 10, JWT Bearer, YARP Reverse Proxy |
| Claims Service | .NET 10 Minimal APIs, EF Core, PostgreSQL |
| Notification | .NET 10 Worker Service, RabbitMQ Consumer |
| Chatbot | Rasa 3.6.x, Python, Custom Actions |
| Database | PostgreSQL 16 |
| Messaging | RabbitMQ 3.13 |
| Infrastructure | Docker, Docker Compose |

## Quick Start

```bash
# Clone and start all services
cp .env.example .env
docker compose up --build
```

Once all containers are healthy, open **http://localhost:3000**.

### Demo Credentials

| Username | Password | Role |
|----------|----------|------|
| adjuster | demo123 | Claims Adjuster |
| admin | demo123 | Admin |

## Services

| Service | Port | Description |
|---------|------|-------------|
| Frontend | 3000 | React SPA |
| API Gateway | 5000 | Auth, routing, Rasa proxy |
| Claims Service | 8081 | Claims CRUD, policy lookup |
| Rasa | 5005 | Chatbot NLU + dialogue |
| Rasa Actions | 5055 | Custom action server |
| PostgreSQL | 5432 | Database |
| RabbitMQ | 5672 | Message broker |
| RabbitMQ UI | 15672 | Management console |

## Features

### Claims Management
- Create, view, and update insurance claims
- Status workflow: Submitted → Under Review → Approved/Denied → Closed
- Event timeline tracking all status changes
- Policy validation on claim submission

### FNOL Chatbot
- Conversational claim intake via Rasa
- Form-based data collection (policy, type, date, description)
- Real-time policy validation against Claims Service
- Claim type aliases for natural language input

### Dashboard
- Summary cards with claim statistics
- Recent claims overview
- Sortable and filterable claims table

## API Endpoints

### Auth
- `POST /api/auth/login` — Get JWT token

### Claims
- `POST /api/claims` — Create claim
- `GET /api/claims` — List claims (optional `?status=` filter)
- `GET /api/claims/{id}` — Get claim detail with events
- `PATCH /api/claims/{id}/status` — Update claim status

### Policies
- `GET /api/policies` — List all policies
- `GET /api/policies/{policyNumber}` — Lookup policy

### Chat
- `POST /api/chat` — Send message to Rasa (requires auth)

## Project Structure

```
claims-intake-bot/
├── docker-compose.yml
├── infra/postgres/init.sql
├── src/
│   ├── Shared/ClaimsIntake.Contracts/     # DTOs and events
│   ├── Services/
│   │   ├── ClaimsIntake.ClaimsService/    # Claims REST API
│   │   └── ClaimsIntake.NotificationService/  # RabbitMQ consumer
│   ├── Gateway/ClaimsIntake.ApiGateway/   # JWT + YARP proxy
│   ├── rasa/                           # Chatbot
│   │   ├── data/                       # NLU, stories, rules
│   │   └── actions/                    # Custom Python actions
│   └── frontend/                       # React SPA
│       └── src/
│           ├── components/             # UI components
│           ├── hooks/                  # Custom React hooks
│           ├── services/               # API clients
│           └── types/                  # TypeScript interfaces
```

## Development

### Local .NET Development
```bash
# Run Claims Service locally (requires PostgreSQL + RabbitMQ)
cd src/Services/ClaimsIntake.ClaimsService
dotnet run

# Run API Gateway
cd src/Gateway/ClaimsIntake.ApiGateway
dotnet run
```

### Local Frontend Development
```bash
cd src/frontend
npm install
npm run dev   # Starts on :5173, proxies /api to :5000
```

### Rasa Development
```bash
cd src/rasa
rasa train
rasa shell    # Interactive testing
```
