# RELIC – Engineering Incident Replay System

> *"Reconstruct. Replay. Resolve."*

RELIC is a production-grade incident command, observability, and log replay platform. Modeled as a futuristic **NASA / SpaceX Mission Control dashboard**, RELIC empowers Site Reliability Engineers (SREs) to inspect system bottlenecks, trace microservices cascades, step through past logs like a flight recorder, and generate AI-powered incident postmortems using Gemini API.

---

## 🛰️ System Architecture

```mermaid
graph TD
    %% Telemetry Sources
    Sim[Sample Generator / Client Simulator] -->|REST HTTP POST| Ingest[Go Log Ingest API]
    Sim -->|OTel Tracing| Ingest
    
    %% Backend Services
    subgraph Go Backend Server [Clean Architecture]
        Ingest --> Repo[Repository Layer]
        Ingest --> UC[Usecases / Timeline Builder]
        UC -->|Publish| Hub[WebSocket Hub Broadcaster]
    end

    %% Storage & Message Bus
    Repo -->|Pgx SQL Pool| DB[(PostgreSQL Store)]
    
    %% Real-time Telemetry Push
    Hub -->|Real-time WS Stream| Dash[Next.js Mission Control UI]

    %% Third-party integrations
    UC -->|X-Gemini-Key / Envoy| Gemini[Gemini API Developer Models]
    
    classDef default fill:#0d1430,stroke:#00BFFF,stroke-width:1px,color:#f3f4f6;
    classDef store fill:#050816,stroke:#39FF14,stroke-width:1px,color:#39FF14;
    classDef ext fill:#0c0f1d,stroke:#FF8C00,stroke-width:1px,color:#FF8C00;
    class DB,NATS store;
    class Gemini ext;
```

---

## 🛠️ Tech Stack

### Backend (Go / Microservice Layer)
*   **Golang 1.21** structured using **Clean Architecture** (Domain, Repository, Usecase, Delivery interfaces).
*   **PostgreSQL** for persistent structured log and distributed trace indexing.
*   **NATS Messaging** / WebSockets for real-time asynchronous stream delivery.
*   **Gemini API** integration for automated incident postmortem summaries.

### Frontend (Next.js Observatory Deck)
*   **Next.js 16 (App Router)** & **TypeScript**.
*   **Tailwind CSS v4** & **Framer Motion** for glassmorphism styling and telemetry grid overlays.
*   **React Flow** for dynamic service dependency communication topologies.
*   **Recharts** for SRE metric analysis (MTTR trends, incident frequency profiles).
*   **Dual Ingest Mode**: Connects live to Go APIs, or toggles into **Simulation Mode** to run client-side SRE logs cascades directly.

---

## 🗄️ Database ER Diagram

```mermaid
erDiagram
    SERVICES ||--o{ LOGS : "emits"
    SERVICES ||--o{ TRACES : "hosts"
    INCIDENTS ||--o{ INCIDENT_EVENTS : "records"
    INCIDENTS ||--|| POSTMORTEMS : "compiles"
    INCIDENTS ||--o{ ALERTS : "fires"
    
    INCIDENTS {
        uuid id PK
        string title
        string description
        string severity
        string status
        uuid root_cause_id
        timestamp start_time
        timestamp end_time
    }
    LOGS {
        uuid id PK
        timestamp timestamp
        string service_name FK
        string severity
        string trace_id
        string message
        jsonb metadata
    }
    TRACES {
        string trace_id PK
        string span_id PK
        string parent_span_id
        string service_name FK
        string operation_name
        timestamp start_time
        float duration_ms
        string status_code
        string status_message
        jsonb attributes
    }
    POSTMORTEMS {
        uuid id PK
        uuid incident_id FK
        text summary
        text root_cause
        text impact
        text fixes
        text prevention
    }
```

---

## 🚀 Getting Started

### Prerequisites
*   [Node.js v20+](https://nodejs.org)
*   [Docker & Docker Compose](https://www.docker.com/) (Optional - to boot database and Go microservice)

### Run Standalone Dashboard (Simulation Mode)
The Next.js frontend has a built-in telemetry simulation engine. You can inspect the visual dashboard without installing Go or Docker:

1.  Navigate to the frontend folder:
    ```bash
    cd frontend
    ```
2.  Install dependencies:
    ```bash
    npm install --legacy-peer-deps
    ```
3.  Boot the Next.js dev server:
    ```bash
    npm run dev
    ```
4.  Open [http://localhost:3000](http://localhost:3000) in your browser.
5.  Click the **SIMULATION** badge in the navbar to interact with the flight logs, step through timelines, view service propagation cascades, and compile reports.

---

### Run Full Infrastructure Stack (Go + PostgreSQL + NATS + WebSockets)
To run the complete production telemetry pipeline:

1.  Clone the repository and boot the Docker Compose services:
    ```bash
    docker-compose up --build
    ```
2.  To stream simulated microservices cascades into the Go ingestion endpoint, run the seed generator:
    ```bash
    cd scripts
    go run generate_logs.go
    ```
3.  Open the frontend dashboard at `http://localhost:3000` and switch the toggle from **SIMULATION** to **LIVE API**. The system will start streaming actual logs from PostgreSQL via WebSockets.

---

## 📂 Folder Structure

```
RELIC/
├── backend/
│   ├── cmd/server/main.go            # Entry Point
│   ├── internal/
│   │   ├── config/                   # Env Config Parsing
│   │   ├── domain/                   # Entity Models & Repository Interfaces
│   │   ├── repository/               # SQL Database implementations (PostgreSQL)
│   │   ├── usecase/                  # Core Business Logic (Log Ingestion, AI Postmortem)
│   │   └── delivery/
│   │       ├── http/                 # REST Route Handlers
│   │       └── ws/                   # WebSocket Broadcaster
│   ├── Dockerfile
│   └── go.mod
├── frontend/
│   ├── src/app/
│   │   ├── client-layout.tsx         # Global Space Frame Layout & LEDs
│   │   ├── context.tsx               # State Provider & Client Sim Engine
│   │   ├── mockData.ts               # Telemetry and SRE Data Seed
│   │   ├── page.tsx                  # Mission Control Deck
│   │   ├── incidents/page.tsx        # Incident Command Table
│   │   ├── incidents/[id]/page.tsx   # Replay Studio (React Flow)
│   │   └── postmortem/[id]/page.tsx  # AI PDF Report Generator
│   ├── Dockerfile
│   └── package.json
├── docs/
│   └── swagger.json                  # Swagger API Docs
├── scripts/
│   └── generate_logs.go              # Go microservice failure generator
└── docker-compose.yml
```

---

## 📖 API Documentation
Full API specifications are available in the [docs/swagger.json](docs/swagger.json) descriptor.
Key endpoints include:
*   `POST /api/v1/logs` - Ingest microservices logs
*   `POST /api/v1/traces` - Index OTel tracing spans
*   `GET /api/v1/incidents` - List all active/historical incidents
*   `POST /api/v1/incidents/:id/postmortem` - Generate AI postmortem details using Gemini
