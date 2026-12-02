# AI Study Planner

A full-stack web app where learners create personalized study plans: subjects, learning outcomes, tasks, resources, deadlines and available study time. An AI model proposes schedules and practice questions, always as **suggestions** the learner can review, edit, rate or correct.

**Live demo:** https://study-planner-ruby-kappa.vercel.app/

## Tech stack

- Next.js (App Router) + TypeScript: frontend pages and backend API routes
- PostgreSQL (Neon) + Prisma: persistent storage
- NextAuth (credentials): email and password login
- Anthropic Claude API: AI suggestions
- Tailwind CSS: responsive styling
- Deployed on Vercel

## Getting started

### Prerequisites

- Node.js 20 or newer
- A PostgreSQL database (Neon free tier works)
- An Anthropic API key (optional: without it the app falls back to rule-based scheduling and template questions)

### Setup

1. Clone the repo and install dependencies:
   ```
   git clone https://github.com/yjwangit/study-planner.git
   cd study-planner
   npm install
   ```
2. Create a `.env` file in the project root:
   ```
   DATABASE_URL="postgresql://USER:PASSWORD@HOST/DBNAME?sslmode=require"
   NEXTAUTH_SECRET="a long random string (openssl rand -base64 32)"
   NEXTAUTH_URL="http://localhost:3000"
   ANTHROPIC_API_KEY="your key"
   ```
3. Create the database tables:
   ```
   npx prisma migrate deploy
   ```
4. Start the dev server:
   ```
   npm run dev
   ```
   Open http://localhost:3000

## Dependencies

| Package                | Purpose                              |
| ---------------------- | ------------------------------------ |
| next, react, react-dom | Framework, UI, API routes            |
| typescript             | Static typing                        |
| tailwindcss            | Responsive styling                   |
| prisma, @prisma/client | Database schema, migrations, queries |
| next-auth              | Login and sessions                   |
| bcryptjs               | Password hashing                     |
| zod                    | Server-side input validation         |
| @anthropic-ai/sdk      | Calling the Claude API               |

## Database setup

- Schema: `prisma/schema.prisma`
- Migrations (recreate the database from scratch): `prisma/migrations/`
- SQL dump of the schema: `prisma/sql/schema.sql`

To recreate the database: create an empty PostgreSQL database, set `DATABASE_URL`, then run `npx prisma migrate deploy`. Alternatively, run `prisma/sql/schema.sql` directly against an empty database.

## Architecture (OOP)

Each Prisma model represents a domain class, and relations express composition:

`User` → `StudyPlan` → `Subject` → `Outcome`; `Subject` → `Task`, `Resource`; `StudyPlan` → `ScheduleBlock`, `AISuggestion`; `Outcome` → `PracticeQuestion`.

Behaviour is organized in classes:

- `AvailabilityAnalyzer` (`src/lib/availability.ts`): checks workload against available time and deadlines
- `Scheduler` (abstract), `RuleBasedScheduler`, `AiScheduler`, `PlanGenerator` (`src/lib/planGenerator.ts`): polymorphic schedulers, with `PlanGenerator` choosing AI and falling back to rules
- `QuestionSource` (abstract), `AiQuestionSource`, `TemplateQuestionSource`, `QuestionGenerator` (`src/lib/questionGenerator.ts`): same pattern for practice questions
- `TipSource` (abstract), `RuleTipSource`, `AiTipSource`, `TipGenerator` (`src/lib/tipGenerator.ts`): time-management tips with the same AI-then-rules pattern

Request flow: page or component → `fetch` → API route (`src/app/api/...`) → auth check (`requireUserId`) → zod validation → Prisma → database.

**Data isolation:** every query includes the owner, for example `where: { id, userId }` or `where: { id, plan: { userId } }`, so users cannot read or modify each other's data. Pages also check the session on the server.

## AI suggestions: generated, reviewed, updated

1. **Generate:** `POST /api/plans/[id]/suggestions` collects the plan's unfinished tasks, outcomes, resources, study days and hours per day, then `PlanGenerator` asks Claude for a JSON schedule plus a list of assumptions.
2. **Validate:** the response is parsed with zod and checked against the learner's constraints (allowed dates, daily hour limit, real task ids, per-task hours). If it fails, or no API key is set, a deterministic rule-based scheduler is used and the assumptions say so.
3. **Store as a suggestion:** the result is saved as an `AISuggestion` with status `PENDING`. Nothing changes in the real schedule yet.
4. **Review:** the learner reads the assumptions, unticks sessions, then accepts or dismisses. Accepting creates `ScheduleBlock` rows and replaces only untouched, not-started blocks, so learner edits and progress are preserved.
5. **Feedback:** each suggestion can be rated 1 to 5 and given a written correction, stored on the suggestion.

**Practice questions:** `QuestionGenerator` asks Claude for questions and model answers for one learning outcome, validates the JSON with zod, and falls back to template questions if there is no key or the response is unusable. The UI says which source was used. Learners can edit, rate, correct or delete every question.

## Feature requirements and where they are implemented

| Requirement                                                                                                     | Where in the code                                                                                                                                                                                             |
| --------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- |
| CRUD operations                                                                                                 | All routes under `src/app/api/`                                                                                                                                                                               |
| Registration and login                                                                                          | `src/lib/auth.ts`, `src/app/api/register/route.ts`, `src/app/login/page.tsx`, `src/app/register/page.tsx`                                                                                                     |
| Per-user data isolation                                                                                         | `src/lib/session.ts` and the `userId` conditions in every API route                                                                                                                                           |
| Learner and plan management                                                                                     | `src/app/api/plans/route.ts`, `src/app/api/plans/[id]/route.ts`, `src/components/PlansClient.tsx`                                                                                                             |
| Input validation                                                                                                | `src/lib/validators.ts` (zod schemas) and form checks in the components                                                                                                                                       |
| Subjects and outcomes                                                                                           | `src/app/api/plans/[id]/subjects/route.ts`, `src/app/api/subjects/[id]/route.ts`, `src/app/api/subjects/[id]/outcomes/route.ts`, `src/app/api/outcomes/[id]/route.ts`                                         |
| Tasks and resources (linked to subjects and outcomes)                                                           | `src/app/api/subjects/[id]/tasks/route.ts`, `src/app/api/tasks/[id]/route.ts`, `src/app/api/subjects/[id]/resources/route.ts`, `src/app/api/resources/[id]/route.ts`                                          |
| Plan detail UI                                                                                                  | `src/components/PlanDetailClient.tsx`, `src/app/plans/[id]/page.tsx`                                                                                                                                          |
| Availability, deadlines, conflict warnings                                                                      | `src/lib/availability.ts` (class `AvailabilityAnalyzer`), Time check panel in `src/components/PlanDetailClient.tsx`                                                                                           |
| AI-generated study plan with assumptions                                                                        | `src/lib/planGenerator.ts`, `src/app/api/plans/[id]/suggestions/route.ts`, `src/components/SuggestionsPanel.tsx`                                                                                              |
| Time-management suggestions (prioritize, break down, focus intervals, review time; accept, dismiss, edit, rate) | `src/lib/tipGenerator.ts` (classes `TipSource`, `RuleTipSource`, `AiTipSource`, `TipGenerator`), `src/app/api/plans/[id]/tips/route.ts`, `src/app/api/tips/[id]/route.ts`, `src/components/TimeTipsPanel.tsx` |     |
| Practice questions                                                                                              | `src/lib/questionGenerator.ts`, `src/app/api/outcomes/[id]/questions/route.ts`, `src/components/PracticeQuestions.tsx`                                                                                        |
| Editable schedule (preserves learner edits)                                                                     | `src/app/api/plans/[id]/blocks/route.ts`, `src/app/api/blocks/[id]/route.ts`, `src/components/SchedulePanel.tsx`; `isEditedByUser` flag; accept logic in `src/app/api/suggestions/[id]/route.ts`              |
| Progress tracking, overdue and upcoming work                                                                    | `src/components/ProgressPanel.tsx`, status fields in `src/app/api/tasks/[id]/route.ts` and `src/app/api/blocks/[id]/route.ts`                                                                                 |
| Ratings and corrections                                                                                         | `src/app/api/suggestions/[id]/route.ts`, `src/components/SuggestionsPanel.tsx` (plans); `src/app/api/questions/[id]/route.ts`, `src/components/PracticeQuestions.tsx` (questions)                             |
| Loading, error and empty states                                                                                 | Every client component under `src/components/`                                                                                                                                                                |
| Responsive design                                                                                               | Tailwind responsive classes (`sm:` breakpoints) across `src/components/`                                                                                                                                      |

| Usability and reliability | Loading, error and empty states in every panel; global `src/app/error.tsx`, `src/app/not-found.tsx`, `src/app/plans/loading.tsx`; zod validation in `src/lib/validators.ts`; per-user isolation via `requireUserId` (`src/lib/session.ts`) plus owner conditions in every query; server-side session check in `src/app/plans/page.tsx` and `src/app/plans/[id]/page.tsx` |

## Scripts

- `npm run dev`: start the dev server
- `npm run build`: production build
- `npm start`: run the production build
