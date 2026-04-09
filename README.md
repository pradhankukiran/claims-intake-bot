<div align="center">

# Claims Intake Bot

**AI-powered FNOL (First Notice of Loss) insurance claims intake platform**

A full-stack microservices application featuring a conversational chatbot that guides users through filing insurance claims, with smart claim type detection, real-time policy validation, and event-driven processing.

[![.NET](https://img.shields.io/badge/.NET_10-512BD4?style=flat&logo=dotnet&logoColor=white)](https://dotnet.microsoft.com/)
[![React](https://img.shields.io/badge/React_19-61DAFB?style=flat&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS_v4-06B6D4?style=flat&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL_16-4169E1?style=flat&logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![RabbitMQ](https://img.shields.io/badge/RabbitMQ-FF6600?style=flat&logo=rabbitmq&logoColor=white)](https://www.rabbitmq.com/)
[![Rasa](https://img.shields.io/badge/Rasa_3.6-5A17EE?style=flat&logo=rasa&logoColor=white)](https://rasa.com/)
[![Docker](https://img.shields.io/badge/Docker-2496ED?style=flat&logo=docker&logoColor=white)](https://www.docker.com/)
[![Vite](https://img.shields.io/badge/Vite-646CFF?style=flat&logo=vite&logoColor=white)](https://vite.dev/)
[![License](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

</div>

---

## Overview

Claims Intake Bot is a microservices-based insurance platform centered around a **conversational FNOL chatbot**. Instead of filling out forms, policyholders describe their incident in natural language. The bot validates their policy in real-time, auto-detects the claim type from their description using weighted keyword matching with fuzzy tolerance, confirms all details, and submits the claim through the backend pipeline.

### Key Highlights

- **Smart claim type detection** — Weighted keyword scoring with Levenshtein fuzzy matching auto-detects claim types from free-text descriptions
- **Natural language date parsing** — Duckling entity server understands "last Tuesday", "March 15th", "two days ago"
- **Real-time policy validation** — Bot calls Claims Service API mid-conversation to verify policy exists and is active
- **Confirmation flow** — Shows structured summary card, allows field-by-field corrections before submission
- **Event-driven architecture** — Claim submission publishes events to RabbitMQ, consumed by Notification Service
- **Rich chat responses** — Structured cards for policy info, claim summaries, and submission confirmations

---

## Architecture

```
                              ┌─────────────────────────────────────────────┐
                              │              Docker Compose                 │
                              │                                             │
┌──────────┐    nginx    ┌────┴─────┐    YARP     ┌──────────────┐         │
│  React   │───────────→│   API    │───────────→│   Claims     │         │
│  SPA     │   :3000    │  Gateway │   proxy    │   Service    │         │
│          │            │  :5000   │            │   :8080      │         │
└──────────┘            │          │            │              │         │
                        │  JWT     │            │  EF Core     │         │
                        │  Auth    │            │  PostgreSQL ─┼──→ [PostgreSQL :5432]
                        │          │            │              │         │
                        │          │  /api/chat │  RabbitMQ ───┼──→ [RabbitMQ :5672]
                        │          │───────┐    │  Publisher   │         │
                        └──────────┘       │    └──────────────┘    ┌────┴───────────┐
                                           │                        │  Notification  │
                                           ▼                        │  Service       │
                                    ┌─────────────┐                │  (consumer)    │
                                    │    Rasa     │                └────────────────┘
                                    │    :5005    │
                                    │             │    ┌────────────┐
                                    │  NLU +      │───→│   Rasa     │
                                    │  Dialogue   │    │   Actions  │
                                    │             │    │   :5055    │
                                    └─────────────┘    │            │
                                           │           │  Validates │
                                    ┌──────┴──────┐    │  against   │
                                    │  Duckling   │    │  Claims    │
                                    │  :8000      │    │  Service   │
                                    └─────────────┘    └────────────┘
```

**9 containers** orchestrated with Docker Compose, health checks, and dependency ordering.

---

## Tech Stack

<table>
<tr><td><b>Layer</b></td><td><b>Technology</b></td><td><b>Purpose</b></td></tr>
<tr><td>Frontend</td><td>React 19, TypeScript, Tailwind CSS v4, Vite</td><td>SPA with full-page chat UI, claims dashboard</td></tr>
<tr><td>API Gateway</td><td>.NET 10, JWT Bearer, YARP Reverse Proxy</td><td>Auth, routing, Rasa proxy</td></tr>
<tr><td>Claims Service</td><td>.NET 10 Minimal APIs, EF Core</td><td>Claims CRUD, policy management</td></tr>
<tr><td>Notification</td><td>.NET 10 Worker Service</td><td>RabbitMQ event consumer</td></tr>
<tr><td>Chatbot</td><td>Rasa 3.6, Python, DIET Classifier</td><td>NLU, dialogue management, form filling</td></tr>
<tr><td>Date Parsing</td><td>Duckling</td><td>Natural language date/time extraction</td></tr>
<tr><td>Database</td><td>PostgreSQL 16</td><td>Claims, policies, event store</td></tr>
<tr><td>Messaging</td><td>RabbitMQ 3.13</td><td>Async event-driven processing</td></tr>
<tr><td>Infrastructure</td><td>Docker, Docker Compose</td><td>Container orchestration</td></tr>
</table>

---

## Quick Start

### Prerequisites

- [Docker](https://docs.docker.com/get-docker/) and [Docker Compose](https://docs.docker.com/compose/install/)

### Run

```bash
git clone https://github.com/pradhankukiran/claims-intake-bot.git
cd claims-intake-bot
cp .env.example .env
docker compose up --build
```

Once all containers are healthy (~2-3 minutes for initial build), open **http://localhost:3000**.

### Credentials

| Username | Password | Role |
|----------|----------|------|
| `adjuster` | `demo123` | Claims Adjuster |
| `admin` | `demo123` | Admin |

---

## Features

### Conversational FNOL Chatbot

The centerpiece of the application. A full-page chat experience with an FNOL progress panel.

**Conversation Flow:**
1. User says "I want to file a claim"
2. Bot asks for policy number → **validates against Claims Service API** → shows policy info card
3. Bot asks for incident date → **Duckling parses natural language** ("last Tuesday" → 2025-04-01)
4. Bot asks for description → **auto-detects claim type** using weighted keyword matching
5. Bot shows **structured summary card** with confirmation buttons
6. User can correct individual fields or confirm → claim submitted
7. **Success card** with claim number and link to dashboard

**NLU Capabilities:**
- 50+ training examples per intent with typo tolerance
- Regex patterns for policy numbers (`POL-YYYY-NNN`)
- Entity synonyms mapping natural language to claim types
- Fuzzy matching with Levenshtein distance for keyword detection
- Confidence thresholds to avoid ambiguous auto-detection
- Out-of-scope handling and mid-form recovery

### Claims Dashboard

- Summary cards: Total Claims, Submitted, Under Review, Approved
- Sortable and filterable claims table
- Claim detail view with event timeline
- Status transition controls with audit trail

### Event-Driven Architecture

```
Claim Submitted → ClaimCreatedEvent → RabbitMQ → Notification Service
```

Each claim submission publishes an event to RabbitMQ. The Notification Service consumes events asynchronously for downstream processing.

---

## Services

| Service | Port | Health Check | Description |
|---------|------|-------------|-------------|
| Frontend | `3000` | — | React SPA with nginx reverse proxy |
| API Gateway | `5000` | `/health` | JWT auth, YARP routing, Rasa proxy |
| Claims Service | `8081` | `/health` | Claims REST API, EF Core + PostgreSQL |
| Rasa | `5005` | — | Chatbot NLU + dialogue management |
| Rasa Actions | `5055` | — | Custom Python action server |
| Duckling | `8000` | — | Date/time entity extraction |
| PostgreSQL | `5432` | `pg_isready` | Relational database |
| RabbitMQ | `5672` | `rabbitmq-diagnostics ping` | Message broker |
| RabbitMQ UI | `15672` | — | Management console |

---

## API Reference

### Authentication
```
POST /api/auth/login    → JWT token
```

### Claims
```
POST   /api/claims              → Create claim
GET    /api/claims              → List claims (?status= filter)
GET    /api/claims/{id}         → Claim detail + events
PATCH  /api/claims/{id}/status  → Update status (validated transitions)
```

### Policies
```
GET /api/policies               → List all policies
GET /api/policies/{number}      → Lookup by policy number
```

### Chat
```
POST /api/chat                  → Send message to Rasa (auth required)
```

---

## Project Structure

```
claims-intake-bot/
├── docker-compose.yml                    # 9-container orchestration
├── .env.example                          # Environment template
├── infra/
│   └── postgres/init.sql                 # DB schema + seed data
│
├── src/
│   ├── ClaimsIntake.slnx                 # .NET solution
│   │
│   ├── Shared/
│   │   └── ClaimsIntake.Contracts/       # DTOs, events (shared)
│   │
│   ├── Services/
│   │   ├── ClaimsIntake.ClaimsService/   # Claims REST API
│   │   │   ├── Entities/                 # EF Core entities
│   │   │   ├── Data/                     # DbContext, seed data
│   │   │   └── Services/                 # RabbitMQ publisher
│   │   │
│   │   └── ClaimsIntake.NotificationService/
│   │       └── Workers/                  # RabbitMQ consumer
│   │
│   ├── Gateway/
│   │   └── ClaimsIntake.ApiGateway/      # JWT + YARP + Rasa proxy
│   │
│   ├── rasa/
│   │   ├── config.yml                    # NLU pipeline + policies
│   │   ├── domain.yml                    # Intents, slots, forms
│   │   ├── data/
│   │   │   ├── nlu.yml                   # 900+ training examples
│   │   │   ├── stories.yml               # Conversation flows
│   │   │   └── rules.yml                 # Dialogue rules
│   │   └── actions/
│   │       └── actions.py                # Custom actions + detection
│   │
│   └── frontend/
│       ├── nginx.conf                    # Production proxy config
│       └── src/
│           ├── pages/                    # ChatPage, Dashboard, Claims
│           ├── components/
│           │   ├── chat/                 # Rich messages, progress panel
│           │   ├── claims/               # Table, detail, status badges
│           │   └── layout/               # Sidebar, header
│           ├── hooks/                    # useChat, useAuth, useClaims
│           ├── services/                 # API clients
│           └── types/                    # TypeScript interfaces
```

---

## Development

### Local .NET Development

```bash
# Claims Service (requires PostgreSQL + RabbitMQ running)
cd src/Services/ClaimsIntake.ClaimsService
dotnet run

# API Gateway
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
pip install rasa==3.6.21
rasa train
rasa shell    # Interactive testing
```

### Run Tests

```bash
# .NET
dotnet build src/ClaimsIntake.slnx

# Frontend
cd src/frontend
npx tsc --noEmit
npm run build
```

---

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `POSTGRES_DB` | `claims_db` | PostgreSQL database name |
| `POSTGRES_USER` | `claims` | PostgreSQL username |
| `POSTGRES_PASSWORD` | `claims_dev_password` | PostgreSQL password |
| `RABBITMQ_USER` | `claims` | RabbitMQ username |
| `RABBITMQ_PASSWORD` | `claims_dev_password` | RabbitMQ password |
| `JWT_SECRET` | (see .env.example) | JWT signing key (min 32 chars) |
| `FRONTEND_PORT` | `3000` | Frontend exposed port |

---

## License

This project is licensed under the MIT License.
