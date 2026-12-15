# 🕸️ Ravel - Forensic Audit & Relationship Mapping Platform

[![Live Demo](https://img.shields.io/badge/Live%20Demo-Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)](https://fee-project-ravel.vercel.app/)

> 🚀 **Live Demo:** [https://fee-project-ravel.vercel.app/](https://fee-project-ravel.vercel.app/)

## Project Overview

Ravel is an internal forensic investigation and relationship-mapping platform built for financial intelligence teams and corporate auditors. Modern corporate fraud rarely happens in plain sight. It hides inside fragmented SQL tables, disconnected spreadsheets, and multi-layered approval chains.

Instead of forcing auditors to manually compare thousands of isolated database entries, Ravel unifies flat corporate records into an interactive, color-coded network graph. By combining automated pattern matching with human-in-the-loop link review, Ravel turns complex transactional data into clear visual evidence.

---

## Core Problem & Solution

### The Problem
Traditional auditing workflows rely on static spreadsheets and tabular record views. Fraudulent networks exploit these data silos through:
* **Hidden Affiliations:** Fake vendor accounts created using an approving employee's personal contact details, tax ID, or bank account.
* **Circular Invoicing Loops:** Funds approved and routed in closed loops (Entity A → Entity B → Entity C → Entity A) that look like routine, independent transfers in table format.
* **Duplicate Claims:** Multiple invoices submitted across separate departments referencing identical transactions or tax identifiers.

### The Solution
Ravel bridges relational database management and graph visual analytics without requiring complex graph database infrastructure. A rule engine and an AI layer surface candidate links from shared identifiers (GST, phone, bank account), allowing auditors to visually trace multi-hop connections, confirm high-risk ties, and expose fraud schemes at a glance.

---

## System Architecture

```mermaid
graph LR
    subgraph Client["Frontend (React + Vite)"]
        UI[Pages & Components]
        RX[Redux Store]
        RF[React Flow Canvas]
        UI --- RX
        UI --- RF
    end

    subgraph Server["Backend (Node.js + Express)"]
        API[REST API]
        TX[Transactions & Audit Logging]
        API --- TX
    end

    DB[(MySQL)]
    AI[Google Gemini]

    RX -->|HTTP / JSON| API
    API -->|mysql2| DB
    UI -->|Insights| AI
    AI -.->|Rule-based fallback| UI
```

---

## Database Design

Ravel runs on a normalized MySQL schema with six tables. Every record type on the graph (Employee, Vendor, Invoice, Transaction) lives in one `entity` table, and relationships between them carry a review status.

```mermaid
erDiagram
    entity {
        varchar entity_id PK
        varchar entity_type "EMPLOYEE | VENDOR | INVOICE | TXN"
        varchar name
        int risk_score "0-100"
        varchar gst_number
        varchar phone
        varchar bank_account
        double amount
        varchar approver_id FK
        varchar vendor_id FK
        varchar invoice_date
    }
    relationship {
        varchar link_id PK
        varchar source_id FK
        varchar target_id FK
        varchar label
        varchar status "SUGGESTED | APPROVED | REJECTED"
        double amount
    }
    audit_case {
        varchar case_id PK
        varchar title
        varchar fraud_type
        varchar status "OPEN | UNDER_REVIEW | CLOSED"
        int max_auditors
    }
    case_entity {
        varchar case_id PK, FK
        varchar entity_id PK, FK
    }
    audit_log {
        bigint log_id PK
        varchar action
        varchar target_id
        timestamp created_at
    }
    auditor_account {
        varchar auditor_id PK
        varchar full_name
        varchar email
        varchar password_hash
        varchar role "Auditor | Senior Auditor | Admin"
        varchar organization_name
    }

    entity ||--o{ relationship : "source"
    entity ||--o{ relationship : "target"
    entity ||--o{ case_entity : "belongs to"
    audit_case ||--o{ case_entity : "contains"
    entity |o--o{ entity : "invoice approver / vendor"
```

### Integrity & Security
* **Schema constraints:** CHECK rules on entity type, risk score range, amounts, and link status, with cascading foreign keys.
* **Trigger validation:** `trg_invoice_check` rejects any invoice whose approver is not an employee or whose vendor is not a vendor.
* **Stored procedure:** `sp_vendor_risk_report` classifies vendors into High / Medium / Low risk bands.
* **Atomic link review:** approving a link updates its status, raises the risk score of both entities, and writes the audit entry in one transaction.
* **Case rules:** an entity can belong to only one active case at a time.
* **Audit trail:** every write operation is logged to `audit_log`.
* **Authentication:** passwords are stored as bcrypt hashes.

---

## REST API Overview

| Route Group | Endpoints | Purpose |
|---|---|---|
| `/api/auth` | `POST /signup`, `POST /login`, `PATCH /profile`, `PATCH /password`, `GET /summary` | Auditor accounts and sessions |
| `/api/entities` | `GET /`, `POST /`, `DELETE /:id`, `GET /invoices/traceability` | Entity registry and invoice → approver → vendor tracing |
| `/api/relationships` | `GET /`, `POST /`, `POST /bulk-suggest`, `PATCH /:id/approve`, `PATCH /:id/reject`, `DELETE /:id` | Links and human-in-the-loop review |
| `/api/cases` | `GET /`, `POST /`, `POST /:id/entities`, `PATCH /:id/status` | Investigation case management |
| `/api/analytics` | `GET /shared-identifiers`, `GET /risk-ranking`, `GET /vendor-risk-report` | Shared phone / GST / bank detection, top-risk ranking, vendor risk report |
| `/api/audit-logs` | `GET /` | Audit trail feed |

---

## Webpage Architecture & Detailed Functionality

Ravel is structured across eight specialized pages serving specific phases of the forensic workflow:

```mermaid
graph TD
    A[Landing Page] --> B[Login Page]
    A --> C[Signup Page]
    B --> D[Investigation Canvas]
    C --> D
    D --> E[Entity Registry]
    D --> F[Analytics Dashboard]
    D --> G[Case Management]
    D --> H[Settings]
```

### 1. Landing Page (`src/pages/Landing.jsx`)
* **Overview:** Public platform presentation highlighting Ravel's value proposition and core 4-step forensic pipeline (Ingest → Suggestion → Approval → Analytics).
* **Navigation:** Direct links to `/login` and `/signup`, with in-page anchor scrolling for contact inquiries.

### 2. Login & Signup Pages (`src/pages/LoginPage.jsx`, `src/pages/SignupPage.jsx`)
* **Overview:** Access control for authentication and onboarding.
* **Capabilities:** Login by email or Auditor ID, role assignment (Auditor, Senior Auditor, Admin), and direct entry into the investigation suite after authentication.

### 3. Investigation Canvas (`src/pages/InvestigationCanvas.jsx`)
* **Overview:** The core visual workspace, driven by an interactive node-link graph.
* **Capabilities:**
  * **Interactive Graph Visualization:** Zoom, pan, drag, and expand nodes representing Employees, Vendors, Invoices, and Transactions.
  * **Human-in-the-Loop Edge Review:** Suggested connections render as dashed lines. Approve or reject them in real time to convert them to solid verified links or discard them.
  * **Node Inspector:** Click any entity to inspect its metadata (GST, phone, bank account, amounts, risk score).
  * **Add Entity Modal:** Register new entities and candidate connections directly on the graph.
  * **AI Link Discovery:** Hidden-relationship scan across all entities, with the suggested links saved for review.

### 4. Entity Registry (`src/pages/EntityRegistry.jsx`)
* **Overview:** A master table indexing every entity across Employees, Vendors, Invoices, and Transactions.
* **Capabilities:**
  * Multi-attribute search with entity type and status filters.
  * **Rule-based flagging:** an entity is flagged only when it matches an audit rule: shared bank account, duplicate vendor GSTIN, vendor with an unusually high number of connections, unapproved link, very high risk score, or manual flag. Each flag shows its reason in the review modal and in the Flagged Entities Feed.
  * Quick-action **"View Graph"** buttons that jump to the Canvas with the target node highlighted.
  * Live registry statistics and an activity log driven by the audit trail.

### 5. Analytics Dashboard (`src/pages/Analytics.jsx`)
* **Overview:** Algorithmic detection and intelligence suite for deep network analysis.
* **Capabilities:**
  * **Multi-Hop Path Finder:** Pick any two entities and trace the connection chain using BFS or DFS with an adjustable hop limit.
  * **Circular Reference Detector:** Detects closed approval and payment loops across the graph.
  * **Flagged Anomalies Feed:** Prioritized risk alerts with AI-generated summaries.
  * **Spend Anomaly Chart:** Recharts visualization of expenditure against standard-deviation thresholds, with AI explanation of outliers.

### 6. Case Management Workspace (`src/pages/CaseManagement.jsx`)
* **Overview:** Ticket-style workspace organizing related entities and evidence into named investigation cases.
* **Capabilities:**
  * Case states (`Open`, `Under Review`, `Closed`) with severity indicators (`High`, `Medium`, `Low`).
  * Filtering by type (`Procurement Fraud`, `Conflict of Interest`, `Insider Trading`), risk, and date range.
  * **Case Inspector Drawer:** Slide-out view of linked entities, identifiers, and flagged risk logs.
  * Summary cards for open cases and audit activity.

### 7. Platform Settings (`src/pages/Settings.jsx`)
* **Overview:** Workspace configuration, display customization, and rule sensitivity management.
* **Capabilities:**
  * **Profile & Access Control:** Profile edits and password change with current-password verification.
  * **Display Controls:** Dark/Light mode, font-size slider (14px – 24px), and accent color picker.
  * **Rule Engine Sensitivity:** Threshold sliders for GST Match, Circular Loop Detection, Fuzzy Name Matching, and Timeline Gaps.
  * **Audit Trail:** Paginated view of system logs and recent configuration changes.

---

## Key Features

* **Interactive Relationship Canvas:** Visualizes employees, vendors, invoices, and transactions as interactive nodes connected by relationship lines.
* **Human-in-the-Loop Review:** System-suggested ties render as dashed lines, and auditors approve or reject them in a side panel.
* **Shared-Identifier Detection:** Surfaces entities that share a phone number, GST number, or bank account.
* **Loop & Multi-Hop Analysis:** Uncovers closed approval loops and hidden intermediate connections.
* **Explainable Flagging:** Every flagged entity carries the audit rule that triggered it.
* **Full Audit Trail:** Every change is recorded and viewable in the app.
* **1:1 Strict Color Mapping:** Consistent entity colors across all pages, tables, badges, and graph nodes.

---

## Technical Stack & Libraries Used

### Frontend
* **React 18**, **React Router DOM**, and **Redux Toolkit** for UI, routing, and shared graph state.
* **React Flow (`@xyflow/react`)**: Node-based graph rendering for the Investigation Canvas.
* **Recharts**: Charts and anomaly visualization on the Analytics Dashboard.
* **Lucide React**: Icon suite used across navigation, badges, buttons, and drawers.
* **Tailwind CSS** and **Vite**: Styling and build tooling.

### Backend & Database
* **Node.js** and **Express**: REST API.
* **MySQL** with **mysql2**: Relational store with triggers, stored procedures, and transactions.
* **bcryptjs**, **cors**, **dotenv**: Password hashing, cross-origin access, and environment configuration.

### AI Integration

Ravel's rule engine is augmented by an AI layer (`src/services/aiService.js`), powered by **Google Gemini** (`gemini-2.5-flash` via `@google/genai`), with an automatic rule-based fallback whenever no API key is configured or a call fails. Every feature below works with or without a live model connection:

* **Hidden Link Discovery (Investigation Canvas):** Proposes unlinked relationships (GST matches, transaction-sender/employee correlation, vendor-invoice name matches) beyond simple exact-field checks.
* **Node Risk Analysis (Investigation Canvas):** Classifies an entity's risk tier with a generated auditor summary and policy-violation flags.
* **Multi-Hop Path Explanation (Analytics):** Produces a concise executive summary of why a discovered entity chain represents audit risk.
* **Spend Outlier Explanation (Analytics):** Explains in plain language why a data point breached the standard-deviation threshold.
* **Anomaly Feed Summarization (Analytics):** Converts raw flagged nodes into readable, prioritized alert cards.
* **Loop Narratives (Analytics):** Adds human-readable descriptions to detected approval and payment loops.

### Centralized Design Tokens (`src/theme.js`)

All components import colors from a single theme file to keep every module visually consistent:

* **Employees:** Blue (`#3B82F6`)
* **Vendors:** Green (`#10B981`)
* **Invoices:** Orange (`#F59E0B`)
* **Flagged / Shell Entities:** Red (`#EF4444`)
* **UI Highlights / Active Elements:** Cyan (`#06B6D4`)
* **Background Containers:** Slate Dark (`#1E293B`)

---

## Future Enhancements

* **Token-Based Authentication & Role-Based Access:** JWT sessions with permissions tied to the Auditor, Senior Auditor, and Admin roles.
* **Server-Side Graph Algorithms:** Moving cycle and path detection into recursive SQL queries (CTEs) for large datasets.
* **Automated Document Ingestion:** OCR and LLM pipeline to parse PDF invoices and ingest entities into the registry.
* **Real-time Edge Pulsing Animation:** Visual path highlighting along graph lines when circular cash flows trigger high-risk alerts.
* **OSMR & Geospatial Routing:** Open Source Routing Machine integration to highlight impossible vendor-to-employee supply logistics.
* **Multi-Industry Modular Engines:** Domain-specific modules for healthcare billing rings, supply chain invoice padding, and public grant diversion.
* **Real-Time ERP Streaming Pipeline:** Apache Kafka event streams pushing transaction holds into live ERP systems like SAP.
* **Distributed Graph Engine Scaling:** Migration to graph databases (Neo4j / AWS Neptune) for low-latency recursive path processing at scale.
* **Automated Executive Audit Reporting:** One-click court-ready PDF reports with embedded graph snapshots and verified AI evidence chains.