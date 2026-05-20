# Dynamic Segmentation Engine

## 📖 Task Description

This is rule-based segmentation engine capable of evaluating user behavior (like transactions) in real-time. The core objective is to assign users to specific business segments (e.g., _VIP_, _Active_, _Risk Group_) based on complex, configurable criteria.

Crucially, the system supports **cascading dependencies**—meaning if a user loses their qualification for the "Active" segment, they must automatically also be evaluated for and consequently removed from the "VIP" segment if "VIP" depends on "Active". The app is engineered to be highly performant, handling thousands of transactions per second, utilizing asynchronous background processing, and reliably syncing state without blocking the user's API requests.

---

## 🎮 Using the Application

### 🚀 Quickest Start with Docker

The fastest way to get the system running is using Docker Compose:

```bash
docker compose up
```

This will start all services (Core, Engine, Gateway) and the React application.

- **Frontend:** http://localhost:5173
- **Core API:** http://localhost:3000
- **Gateway (WS):** http://localhost:3002

### 🏗 Initializing Data

1. **Seed Clients:** Navigate to the **Clients Page** and click the button to seed the initial 50k users. This populates the database for testing.
2. **Seed Segments:** Go to the **Segments Page**. Initially, there are 3 predefined segments. If they are missing, use the seed button to initialize them.
   - **Active Segment:** The base segment for user participation.
   - **VIP Segment:** Has a **dependency** on the **Active segment**. A user cannot be VIP without first being Active.
   - **Risk Segment:** An independent segment for monitoring potential churn.

### ⚙️ Managing Segments & Rules

- On the **Segments Page**, you can create new segments or edit existing ones.
- **Rule Management:** To move users into the **Risk segment**, try editing its rule (e.g., changing the "last transaction date" criteria). The system will automatically re-evaluate users and update memberships.
- **Creating Dependencies:** To make Segment B a dependency for Segment A, add a rule to Segment A with the field `SEGMENT TYPE`, the operator `IN_SEGMENT`, and set the `TARGET VALUE` to the name of the dependency segment (e.g., "ACTIVE"), as shown in the UI.

### 📈 Monitoring & Stress Testing

- Navigate to the **Stress Console**.
- **Live Updates:** Press the **"Connect Stream"** button to establish a WebSocket connection. You will see real-time segment membership changes as transactions occur.
- **Stress Test:** To see the engine in action with live data updates, activate the stream and then trigger **20k+ transactions** using the stress test button. You'll observe the UI updating instantly as the background engine processes the load.

---

## 🏗 Architectural Decisions

### 1. The Microservices & Outbox Pattern

**Decision:** Divide the application into bounded contexts (`Core-Service` and `Engine-Service`) and use the **Transactional Outbox Pattern** to communicate between them.
**Trade-offs & Alternatives:**

- _Alternative 1: Direct API Calls._ The Core service could directly call the Engine service. **Trade-off:** High coupling, and if the Engine service goes down, the transaction fails or the evaluation is lost forever.
- _Alternative 2: Two-Phase Commit (2PC) with Kafka/RabbitMQ._ Directly writing to an event bus. **Trade-off:** Requires complex 2PC to ensure the database transaction and the message queue write both succeed or fail together.
- _Chosen Approach (Outbox + BullMQ):_ We wrap the user's transaction and an `Outbox` event in a single Prisma PostgreSQL transaction. A highly optimized Poller (fetching 1000 items/sec) picks up these pending events and pushes them to Redis/BullMQ. **Why?** It guarantees 100% atomicity—an evaluation is never lost, and the HTTP response resolves instantly in < 5ms.

```mermaid
sequenceDiagram
    participant C as Client App
    participant Core as Core Service
    participant DB as PostgreSQL
    participant Poller as Outbox Poller
    participant Redis as Redis (BullMQ / PubSub)
    participant Engine as Engine Service
    participant WS as Gateway Service

    C->>Core: POST /transactions
    activate Core
    Core->>DB: TX { Insert Transaction, Upsert ClientStats, Insert Outbox }
    DB-->>Core: Success
    Core-->>C: 201 Created (Instant Response)
    deactivate Core

    loop Background Polling
        Poller->>DB: Fetch PENDING Outbox logs
        Poller->>Redis: Bulk add jobs to evaluation-queue
        Poller->>DB: Mark Outbox logs as SENT
    end

    Redis->>Engine: Process evaluation job
    activate Engine
    Engine->>DB: Load Client & Segment Rules
    Engine->>Engine: Evaluate rules (e.g., TotalSpent > 10k)
    alt Membership changed
        Engine->>DB: TX { Upsert Membership, Insert History, Insert Outbox }
        Engine->>Redis: Emit 'segment_updated' event (Redis-Emitter)
        Redis->>WS: PubSub Broadcast
        WS-->>C: WebSocket Event (Live Console Update)
        Engine->>Redis: Add job to evaluation-queue (Cascade Dependents)
    end
    deactivate Engine
```

### 2. Evaluator & Cascade Logic

**Decision:** Segments and their rules are loaded from the database at runtime. Cascade triggers flow strictly "downwards" (**Parent → Child**).
**Why?** Hardcoding logic requires deployments. Storing rules dynamically allows operators to configure complex hierarchies (e.g., *VIP* depends on *Active*) without code changes. To prevent infinite recursion and redundant processing, the system is designed as a Directed Acyclic Graph (DAG) where a change in a Parent segment (the dependency) triggers a re-evaluation of its Children (the dependents), but never vice-versa.

#### ⚙️ How Cascading Works (Step-by-Step)
For example, if **Segment A (VIP)** depends on **Segment B (Active)**:

1.  **State Change Detection**: The Engine processes a transaction and determines a user is no longer eligible for **Segment B**.
2.  **Removal & Trigger**: The user is removed from **Segment B** in the database. Because a membership change occurred, the system immediately calls `triggerCascade(segmentB.id)`.
3.  **Identifying Dependents**: The system queries the `SegmentDependency` table for all segments where B is the parent. It finds **Segment A**.
4.  **Asynchronous Queuing**: A new high-priority job is added to the BullMQ evaluation queue: `{ clientId, targetSegmentId: segmentA }`.
5.  **Re-Evaluation**: When the worker picks up the job for **Segment A**, it performs a fresh lookup of the user's memberships.
6.  **Rule Failure**: Since the user was removed from **Segment B** in Step 2, the `IN_SEGMENT` rule for Segment A now fails.
7.  **Automatic Cleanup**: The user is removed from **Segment A** automatically, maintaining the integrity of the dependency hierarchy.

### 3. Chronological Time-based Rules (O(1) Sweeper)

**Decision:** Handle time-based rules (e.g., "Active if transaction in last 30 days") via a **Relative Time Sweeper**.
**Trade-offs:** We cannot evaluate time passively. We have to actively sweep. If we loop through 50,000 customers every 10 seconds, the app crashes. Instead, the `SweeperService` executes highly indexed targeted SQL queries looking _only_ for clients mathematically crossing the threshold offsets whose membership state hasn't updated yet.

### 4. Event-Driven Segment Rule Updates

**Decision:** Processing rule changes for thousands of existing segment members asynchronously using the Outbox pattern.
**Trade-offs:** Directly looping over `segmentMembership` mapping across massive user bases blocks the HTTP HTTP response handling rule updates, and ties up the database with a heavy synchronous transaction causing potential UI timeouts.
Instead, updating a rule inside the `Core-Service` writes a lightweight `SEGMENT_RULES_UPDATED` event to the Outbox. The background Evaluation Processor (`Engine-Service`) natively adopts this event, executing high-speed cursor-based pagination (batches of 500 rows). It then generates `CLIENT_UPDATED` queue jobs directly inside BullMQ. This process successfully keeps operations completely disconnected from the event loop and user UI, enabling flawless updates to huge user segments!

### Prerequisites

- Node.js (v18+)
- Docker & Docker Compose (for PostgreSQL & Redis)
- `npm` (Preferred package manager)

### Option 1: Quick Start with Docker (Recommended)

The root-level `docker-compose.yml` orchestrates the entire stack—database, all microservices, and the frontend.

#### Step 1: Build and Start Everything

```bash
# From the root directory
docker compose up --build
```

This will:

- ✅ Spin up PostgreSQL & Redis
- ✅ Build and start Core, Engine, and Gateway services
- ✅ Build and start the React frontend
- ✅ Run all on a shared network

#### Step 2: Run Migrations & Seed Data

Open a new terminal and run:

```bash
docker compose exec core-service npx prisma migrate deploy
docker compose exec core-service npx prisma db seed
```

#### Step 3: Access the Application

Once all services are healthy:

- **Frontend**: `http://localhost:5173`
- **Core API**: `http://localhost:3000`
- **Gateway (WebSocket)**: `http://localhost:3001`
- **BullBoard Admin**: `http://localhost:3002/admin/queues`

#### Stopping Everything

```bash
docker compose down
```

---

### Option 2: Local Development (Manual Setup)

If you prefer running services locally for faster development:

#### Prerequisites

- Node.js (v18+)
- Docker (for just PostgreSQL & Redis, or use local Postgres/Redis)
- `npm` (Preferred package manager)

#### Step 1: Start Infrastructure

From the `api/` folder, spin up only the database and cache layers:

```bash
cd api
docker compose up postgres redis
```

_(This starts only PostgreSQL and Redis without the microservices.)_

#### Step 2: Install Dependencies

```bash
cd api
npm install
cd ../react-app
npm install
```

#### Step 3: Setup Database & Seed Initial Segments

Run migrations and seed data:

```bash
cd api
npx prisma migrate dev
npx prisma db seed
```

#### Step 4: Start Backend Services

From the `api/` folder, launch all microservices:

```bash
cd api
npm run start:dev:all
```

This starts:

- Core Service on port 3000
- Engine Service (background)
- Gateway Service on port 3001

#### Step 5: Start Frontend

In another terminal:

```bash
cd react-app
npm run dev
```

Frontend will be available at `http://localhost:5173`

---

## ⚙️ How It Works (Testing the Project)

### Creating a Transaction

You can create a transaction for a client containing an amount. The system will update their state asynchronously.

**POST** `http://localhost:3000/clients/{clientId}/transactions`

```json
{
  "amount": 5000,
  "currency": "GEL"
}
```

_Note: Supplying a negative amount will act as a refund and appropriately downgrade segments if the new total falls below required thresholds._

### Dynamic Segment Dependencies

- **Active:** Requires a recent transaction.
- **VIP:** Requires `totalSpent > 10000` **AND** the client must be in the `Active` segment.
- If a user loses their `Active` status, the engine's cascade logic will automatically strip them from the `VIP` segment too.

### Visualizing Queues

Monitor live queue processing via BullBoard:
**URL:** `http://localhost:3002/admin/queues`

---

## ⚡ Load Testing & Stress Testing

### 1. Seed 50,000 Dummy Users

We provide a standalone seed script using `createMany` batching that generates 50,000 distinct clients smoothly without memory-overflows.

```bash
npx ts-node prisma/seeds/stress-50k.ts
```

### 2. Run the k6 Load Test

Make sure your app (`npm run start:dev:all`) is running.

If you have `k6` installed locally:

```bash
npm run test:stress
```

**Run via Docker (No k6 install needed):**

```bash
npm run test:stress:docker
```

_Varies loads across 200 concurrent users dynamically adding and subtracting funds triggering wild cascade evaluations._

---

## 🎨 Frontend - React Application

The `react-app/` folder contains a modern React 18 frontend for managing segments and monitoring real-time updates.

### Technology Stack

- **React 18** - UI framework
- **TypeScript** - Type safety
- **React Router v7** - Client-side routing
- **Tailwind CSS** - Dark-themed styling
- **Framer Motion** - Smooth animations
- **Axios** - HTTP client
- **Socket.io Client** - Real-time communication
- **Lucide React** - SVG icons
- **Vite** - Lightning-fast build tool

### Frontend Features

#### 📊 Segments Management

- **Segments Page**: View all segments with real-time member counts, search & filter
- **Create Segment**: Define segment name, type (VIP, ACTIVE, RISK_GROUP, etc.), behavior (DYNAMIC/STATIC), and custom evaluation rules
- **Edit Segment**: Modify rules with field-based operators (GT, LT, EQ, CONTAINS, IN_SEGMENT)
- **Type Safety**: Prevents duplicate segment types at UI, API, and database levels

#### 👥 Clients Dashboard

- **Paginated Client List**: Browse all users with pagination (20 per page)
- **Client Statistics**: View client ID, name, last transaction date, and total spent
- **Real-time Updates**: Automatic refreshes via Socket.io

#### 💻 Stress Testing Console

- **Manual Transactions**: Send individual transactions for specific clients
- **Bulk Generation**: Create hundreds/thousands of transactions to stress test the system
- **Live Segment Watcher**: Monitor segment membership changes in real-time
- **Transaction Control**: Adjust transaction amounts and client selection on-the-fly

### Frontend Setup

#### Installation

```bash
cd react-app
npm install
# or
yarn install
```

#### Development

```bash
npm run dev
```

The app will start at `http://localhost:5173`

#### Production Build

```bash
npm run build
```

Compiled output goes to `dist/`

#### Preview Production Build

```bash
npm run preview
```

### Frontend Architecture

**Project Structure:**

```
react-app/
├── src/
│   ├── App.tsx              # Main routing & layout
│   ├── pages/
│   │   ├── SegmentsPage.tsx        # Segment list view
│   │   ├── CreateSegmentPage.tsx   # Segment creation
│   │   ├── EditSegmentPage.tsx     # Segment editing
│   │   ├── ClientsPage.tsx         # Clients list with pagination
│   │   └── DashboardPage.tsx       # Stress testing dashboard
│   ├── components/          # Reusable components
│   ├── index.css            # Global styles
│   └── main.tsx             # Entry point
├── package.json
├── tailwind.config.js
├── tsconfig.json
└── vite.config.ts
```

**Key Features:**

- Page-based routing with React Router
- Functional components with React Hooks (useState, useEffect)
- Dark theme with Tailwind CSS (Indigo + dark slate)
- Real-time Socket.io integration for segment updates
- Framer Motion animations for smooth UX
- Form validation with custom field handling
- Date formatting and conditional input types

### API Endpoints Used

**Core Service** (`http://localhost:3000`):

- `GET /segments` - Fetch all segments
- `GET /segments/:id` - Fetch segment details
- `POST /segments` - Create new segment
- `PUT /segments/:id/rules` - Update segment rules
- `GET /clients?page=1&pageSize=20` - Paginated clients list
- `POST /transactions` - Create transactions

**Gateway Service** (`http://localhost:3001`):

- Socket.io connection for real-time updates
- Event: `segment_updated` - Broadcast segment changes

### Running Frontend + Backend Together

After starting the backend (`npm run start:dev:all` from api folder):

```bash
# In another terminal
cd react-app
npm run dev
```

Now you have:

- API running on `http://localhost:3000`
- Gateway (Socket.io) on `http://localhost:3001`
- Frontend on `http://localhost:5173`
- BullBoard admin on `http://localhost:3002/admin/queues`

