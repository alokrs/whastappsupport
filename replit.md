# WhatsApp Customer Support Panel

## Overview

A production-ready WhatsApp Customer Support Panel built with a pnpm monorepo. Managers and agents can handle WhatsApp customer conversations through a real-time chat interface.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5 + Socket.io
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)
- **Auth**: JWT (jsonwebtoken + bcryptjs)
- **Real-time**: Socket.io
- **Frontend**: React + Vite + Tailwind CSS

## Structure

```text
artifacts/
  api-server/    - Express 5 backend (auth, agents, customers, conversations, messages, webhook)
  support-panel/ - React + Vite frontend (WhatsApp-style chat UI)
lib/
  api-spec/      - OpenAPI spec + Orval codegen
  api-client-react/ - Generated React Query hooks
  api-zod/       - Generated Zod validation schemas
  db/            - Drizzle schema + DB connection
scripts/
  src/seed.ts    - Seeds initial manager and demo agent accounts
```

## User Roles

- **Manager** (manager@support.com / manager123): Full access — view all chats, create/manage agents, reassign customers, view stats
- **Agent** (agent1@support.com / agent123): See only assigned customers, chat with them

## Features

- WhatsApp Cloud API webhook (`POST /api/webhook/whatsapp`) — receives incoming messages, creates customers, round-robin assigns to agents
- Real-time Socket.io notifications for new messages and conversations
- Role-based access control (manager/agent)
- Mobile-responsive chat UI (WhatsApp Web style)
- Agent online/offline status
- Unread message counts and badges

## Environment Variables Required

- `WHATSAPP_TOKEN` - WhatsApp Cloud API access token
- `WHATSAPP_PHONE_ID` - WhatsApp Phone Number ID
- `VERIFY_TOKEN` - Webhook verification token
- `JWT_SECRET` - JWT signing secret
- `DATABASE_URL` - PostgreSQL connection string (auto-provided by Replit)

## WhatsApp Webhook Setup

Set your webhook URL in Meta Developer Console to:
```
https://<your-replit-domain>/api/webhook/whatsapp
```

## Seeding

```bash
pnpm --filter @workspace/scripts run seed
```

## Development

```bash
pnpm install
pnpm --filter @workspace/db run push  # push schema
pnpm --filter @workspace/api-server run dev  # start backend
pnpm --filter @workspace/support-panel run dev  # start frontend
```
