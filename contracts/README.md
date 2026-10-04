# CalmStacks Contract System

The contract system provides the single source of truth for all inter-agent communication and parallel development.

## Core Principles
1. **Contract-First Development**: No frontend or backend implementation begins until the relevant contracts are approved and merged into `contracts/`.
2. **Immutability during Sprints**: Once a feature sprint starts, contracts in `contracts/` are frozen. Any change requires Lead Architect re-negotiation.
3. **Machine-Readable**: Contracts must be parseable by code generators, linters, and mock servers.

## Contract Types
- `api.yaml`: OpenAPI 3.1 specification for all HTTP/REST endpoints.
- `schema.sql`: SQL DDL defining entities, tables, relationships, and constraints.
- `types.ts`: Universal TypeScript / JSON Schema interfaces for cross-agent data sharing.

## Active LegalConnect Contracts (Phase 0 Baseline)
- `contracts/schema.sql`: PostgreSQL 16 DDL for users, advocates, matters, CaseGraph nodes/edges, BSA 2023 Section 63 evidence vault, citations, court hearings, and audit ledger.
- `contracts/api.yaml`: OpenAPI 3.1 specification for Multilingual Intake, Verified Advocate Directory, Matter Workspace, CaseGraph, Case Solver, Evidence Vault, and UPI Tech Fee Billing.
- `contracts/types.ts`: Universal TypeScript definitions matching database schema and OpenAPI specifications.

