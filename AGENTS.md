# CareSync — AGENTS.md

## PROJECT
CareSync, a telehealth booking platform. Full spec: docs/SPEC.md.
Roles: patient, operator (doctor or clinic), admin.

## STACK
server/: Node.js, Express, Mongoose, TypeScript, jose, zod
client/: Next.js App Router, TypeScript, Tailwind, shadcn/ui, Better Auth
Database: MongoDB Atlas, shared by both apps

## ARCHITECTURE
- Better Auth runs inside the Next.js app and issues JWTs.
- Express holds all business logic and verifies those JWTs with the JWKS.
- Server code is split into modules/<name>/: route, controller, service,
  model, validation.

## RULES
- TypeScript strict mode. No "any" without a stated reason.
- Validate every body, query and route param with zod.
- Never take userId, doctorId, role or price from the client. Read identity
  from the token and prices from the database.
- Every private query must check ownership, not only the role.
- One response shape: { success, data, message } or { success, message, errors }.
- Secrets only in env files. Keep .env.example current. Never commit secrets.
- No alert(), confirm() or prompt(). Use Sonner and shadcn dialogs.
- No lorem ipsum. Use realistic medical sample data.
- Every data screen needs loading, empty and error states.
- Check the installed package versions and their current docs before coding.

## WORKING METHOD
- Show a short plan and wait for my approval before editing.
- Work only on the task asked.
- After editing, run type check, lint and build, and fix errors.
- Make small, meaningful commits. Never make empty or fake commits.
- Finish by listing what changed, how to test it and what is still missing.