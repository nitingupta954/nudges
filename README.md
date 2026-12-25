<img src="public/logo.svg" alt="Nudges logo" width="96" />

# Nudges: AI-Powered Referral Platform

![Status](https://img.shields.io/badge/status-active-success.svg)
![License](https://img.shields.io/badge/license-MIT-blue.svg)
![Next.js](https://img.shields.io/badge/Next.js-16-black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-blue)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-15+-blue)

**Nudges** is an enterprise-grade referral platform that leverages AI and professional networks to revolutionize talent acquisition. The platform intelligently matches job openings with employees' networks, generating personalized "nudges" to encourage high-quality referrals.

## 🎯 Overview

Nudges transforms employee referral programs by:
- Analyzing job descriptions using AI to extract skills, seniority, and requirements
- Matching jobs with employees based on their professional networks and expertise
- Generating personalized nudge messages to encourage relevant referrals
- Tracking the complete referral lifecycle from submission to hire
- Providing analytics and insights for recruiters and hiring managers

## 🚀 Key Features

### For Recruiters & Admins
- **Job Management**: Create and manage job postings with AI-powered parsing
- **Candidate Pipeline**: Track referrals through the entire hiring funnel
- **Analytics Dashboard**: View referral metrics, conversion rates, and engagement stats
- **Resume Parsing**: Automatic extraction of candidate information from resumes
- **Contact Insights**: AI-generated suggestions for who to contact about job openings

### For Employees (Members)
- **Smart Nudges**: Personalized job recommendations based on network and expertise
- **Match Scoring**: See how well jobs match your network (0-100 score with tier classification)
- **Easy Referral**: Streamlined referral submission with relationship context
- **Message Generation**: AI-powered referral messages for WhatsApp, LinkedIn, and email
- **Referral Tracking**: Monitor the status of submitted referrals

### AI-Powered Capabilities
- **Job Description Parsing**: Extracts skills, domains, seniority, tech stack, and requirements
- **Contact Insights**: Identifies relevant roles and departments to target
- **Message Generation**: Creates personalized outreach messages
- **Resume Analysis**: Parses resumes and calculates fit scores
- **Budget Management**: Tracks and limits AI API usage

## 🛠 Tech Stack

| Category | Technology |
|----------|-----------|
| **Framework** | Next.js 16 (App Router) |
| **Language** | TypeScript 5 |
| **Frontend** | React 19, Tailwind CSS 4, shadcn/ui |
| **Database** | PostgreSQL 15+ with Prisma ORM |
| **AI/ML** | OpenAI API (GPT-4) |
| **State Management** | TanStack Query (React Query), Context API |
| **Authentication** | Custom JWT-based auth with PBKDF2 password hashing |
| **Email** | Nodemailer with SMTP |
| **Testing** | Vitest |
| **Deployment** | Vercel-ready with serverless architecture |

## 📁 Project Architecture

```
nudges/
├── src/
│   ├── app/                 # Routes only: thin pages and API handlers
│   │   ├── (marketing)/     # Landing page
│   │   ├── (auth)/          # Sign in, signup
│   │   ├── (app)/           # Signed-in pages: member, recruiter, admin, notifications, settings
│   │   └── api/             # REST API (67 endpoints, listed at /api/docs)
│   ├── features/            # Frontend code by feature: components and data hooks
│   ├── components/
│   │   ├── ui/              # Shared UI components (shadcn/ui based)
│   │   └── layout/          # Navigation, footer, page frame
│   ├── hooks/  lib/  types/ # Shared browser code
│   ├── server/              # Never imported by browser code (enforced by ESLint)
│   │   ├── auth/  db/  http/  cron/
│   │   └── modules/         # Business logic: jobs, referrals, matching, nudges, ai, email…
│   └── proxy.ts             # Sends people to the pages their role may open
├── prisma/                  # Schema, migrations, demo data
├── tests/                   # Unit and integration tests
├── public/images/           # Photos (credits in docs/image-credits.md)
├── Dockerfile
└── docker-compose.yml       # App and PostgreSQL
```

## 🗄️ Database Schema

The application uses a comprehensive PostgreSQL schema with 20+ models:

### Core Models
- **Company**, **CompanyDomain**: Employers, their work email domains and their referral bonus
- **User**: Authentication and user identity (ADMIN, RECRUITER, MEMBER roles)
- **MemberProfile**: Professional information, skills, experience, preferences
- **Job**: Job postings with metadata and tracking
- **JobTag**: AI-parsed job attributes (skills, domains, tech stack)
- **Referral**: Referral submissions with relationship context and status tracking

### Matching & Scoring
- **MatchScore**: Pre-computed match scores between members and jobs
- **MemberEmbedding**: Vector embeddings for similarity matching
- **JobEmbedding**: Vector embeddings for job similarity

### Nudge System
- **NudgeLog**: Track nudges shown to members
- **NudgeInteraction**: Granular interaction tracking (viewed, clicked, dismissed)
- **NudgeTemplate**: Configurable nudge message templates

### Analytics & Tracking
- **Event**: Comprehensive event tracking (views, clicks, submissions)
- **ReferralActivity**: Audit log for referral status changes
- **CronJobLog**: Automated task execution tracking

### Templates & Communication
- **MessageTemplate**: Reusable message templates with A/B testing support
- **EmailTemplate**: Email templates for various scenarios

## 🔌 API Endpoints

The platform provides 35+ RESTful API endpoints organized by domain:

### Authentication
- `POST /api/auth/login` - User login
- `POST /api/auth/signup` - User registration
- `POST /api/auth/logout` - User logout
- `GET /api/auth/verify-email` - Confirm a work email from the emailed link

### Administration
- `GET /api/admin/companies`, `POST /api/admin/companies`, `PATCH /api/admin/companies/[id]` - Manage companies
- `GET /api/admin/users`, `PATCH /api/admin/users` - Approve people, assign their company, change roles

### Jobs
- `GET /api/jobs` - List jobs with filters
- `GET /api/jobs/[jobId]` - Get job details
- `POST /api/jobs` - Create new job (Recruiter/Admin)
- `PUT /api/jobs/[jobId]` - Update job
- `GET /api/jobs/[jobId]/summary` - AI-generated job summary
- `GET /api/jobs/[jobId]/candidates` - List candidates for job
- `GET /api/jobs/stats` - Job statistics

### Referrals
- `GET /api/referrals` - List user's referrals
- `POST /api/referrals` - Submit new referral
- `GET /api/referrals/[id]` - Get referral details
- `PUT /api/referrals/[id]/status` - Update referral status
- `POST /api/referrals/[id]/resume` - Upload candidate resume

### AI Services
- `POST /api/ai/parse-job` - Parse job description
- `POST /api/ai/contact-insights` - Generate contact insights
- `POST /api/ai/generate-message` - Generate referral message
- `POST /api/ai/summarize` - Summarize job description
- `GET /api/ai/budget` - Check AI usage budget

### Matching & Nudges
- `GET /api/matching/score` - Calculate match score
- `POST /api/matching/batch-score` - Batch score multiple members
- `GET /api/matching/top-members/[jobId]` - Get top matches for job
- `GET /api/nudges/personalized` - Get personalized nudge
- `POST /api/nudges/interactions` - Track nudge interaction
- `GET /api/nudges/stats` - Nudge statistics

### User Management
- `GET /api/users/me` - Get current user
- `GET /api/users/me/profile` - Get user profile
- `PUT /api/users/me/profile` - Update user profile
- `PUT /api/users/password` - Change password
- `GET /api/users/preferences` - Get user preferences
- `PUT /api/users/preferences` - Update preferences

### Analytics
- `POST /api/events` - Track event
- `GET /api/analytics/funnel` - Get conversion funnel data

### Email
- `POST /api/email/send` - Send email
- `GET /api/email/template` - Get email template

## 🎨 UI Components

Built with shadcn/ui, Tailwind CSS and Phosphor icons. `/design-preview` shows the shared components.

- **Layout** (`src/components/layout`): `SiteHeader`, `MobileTabBar`, `SiteFooter`, `PageHeader`
- **Jobs**: `JobBrowser` (search, filters, sorting), `JobCard`, `JobFormDialog`
- **Referrals**: `ReferralWizard` (four steps, drafts, resume), `ReferralTimeline`, `ReferralSheet` (review panel), recruiter board
- **Nudges and messages**: `NudgeBanner`, `MessageComposer`
- **Resumes**: `CandidateRanking`
- **Email**: `EmailComposerDialog`
- **Reports**: `FunnelReport`

## 📊 Key Features Deep Dive

### Who Can Refer Where
People refer to **the company they work for**, and the candidates come from anywhere else.

- **Joining**: the work email domain decides the company. Employees get in by confirming that address, or when an administrator approves them. Recruiters always need an administrator, because they see candidates' details. Personal addresses such as Gmail are assigned by an administrator.
- **Separation**: employees see only their own company's jobs. Recruiters post for, and see candidates of, their own company only. Administrators run the whole site and see every company.
- **Not eligible**: referring yourself, someone who already works there, or anyone at all as a recruiter or administrator.
- **Duplicates**: the first submitted referral for a job and candidate counts. Drafts don't hold a place.
- **Bonus**: optional, per company. It is fixed at the hire and due after a waiting period (90 days by default), if the referrer still works there. Recruiters record it as paid, or cancel it if the hire left. Nudges doesn't send money.

These rules are enforced by the API (`src/server/auth/company-scope.ts`, `referrals.service.ts`), not just hidden in the interface.

### Smart Matching Algorithm
The platform uses a multi-factor scoring system:
- **Skill Overlap** (40%): Matches required skills with member expertise
- **Company Overlap** (20%): Worked at a company the recruiter likes to hire from. If none are named, the other factors share this weight
- **Industry Overlap** (15%): Domain and industry alignment
- **Seniority Match** (15%): Experience level compatibility
- **Location Proximity** (10%): Geographic considerations

Match scores are classified into tiers:
- **HIGH**: 70-100 (Strong match)
- **MEDIUM**: 40-69 (Moderate match)
- **LOW**: 0-39 (Weak match)

### Nudge Generation System
Nudges are personalized messages that encourage referrals:

1. **Matching**: System identifies high-scoring job-member pairs
2. **Template Selection**: Chooses appropriate nudge template based on match type
3. **Personalization**: Fills template with specific match reasons
4. **Delivery**: Shows nudge in member dashboard
5. **Tracking**: Monitors views, clicks, and conversions

Nudge types:
- `PERSONALIZED`: Based on specific skills/experience
- `COMPANY_BASED`: Former colleagues from a company the team hires from
- `SKILL_BASED`: Technical skill alignment
- `INDUSTRY_BASED`: Industry experience match
- `GENERIC`: General referral opportunity

### Referral Lifecycle
Referrals progress through defined statuses:
1. `DRAFT` - Started but not submitted
2. `PENDING` - Awaiting initial review
3. `SUBMITTED` - Formally submitted to recruiter
4. `VIEWED` - Recruiter has viewed
5. `UNDER_REVIEW` - Being evaluated
6. `SHORTLISTED` - Selected for interview
7. `INTERVIEWING` - In interview process
8. `OFFERED` - Job offer extended
9. `HIRED` - Successfully hired
10. `REJECTED` - Not selected
11. `WITHDRAWN` - Referrer withdrew

### AI Integration
The platform uses OpenAI's GPT-4 for:

**Job Parsing**:
- Extracts skills (required vs. preferred)
- Identifies domains and industries
- Determines seniority level
- Parses tech stack and tools
- Extracts benefits and requirements

**Contact Insights**:
- Suggests relevant roles to contact
- Identifies key departments
- Generates outreach strategy

**Message Generation**:
- Creates personalized referral messages
- Adapts tone (professional, casual, enthusiastic)
- Generates platform-specific formats (WhatsApp, LinkedIn, Email)

**Resume Parsing**:
- Extracts candidate information
- Calculates job fit score
- Identifies key qualifications

**Budget Management**:
- Tracks API usage per user/day
- Enforces spending limits
- Provides usage analytics

## 🚦 Getting Started

### With Docker (recommended)

Needs only Docker. It starts PostgreSQL, applies the migrations and runs the app.

```bash
cp .env.example .env                                  # then set AUTH_SECRET
docker compose up -d --build                          # http://localhost:3000
docker compose run --rm migrate npm run db:seed       # optional demo data
```

Use another port with `APP_PORT=3001 docker compose up -d`.

### Without Docker

Needs Node.js 20 or later and PostgreSQL 15 or later.

```bash
npm install
cp .env.example .env          # set DATABASE_URL and AUTH_SECRET
npx prisma migrate deploy
npx prisma generate
npm run db:seed               # optional demo data
npm run dev                   # http://localhost:3000
```

If your database was created earlier with `prisma db push`, mark the first migration as applied before deploying:
`npx prisma migrate resolve --applied 20260101000000_init`.

### Upgrading an existing database

The `20260103000000_companies` migration makes one company per name used on a job and suggests a company for each existing person. Nobody is let in on that guess: sign in as an administrator, open **Users**, filter by **Waiting for approval**, check the companies and approve. Then add each company's email domains under **Companies**. For the demo data, run `npm run db:seed` again instead.

### Settings

`.env.example` describes every variable. Only `DATABASE_URL` and `AUTH_SECRET` are required.

- AI runs on OpenAI (`OPENAI_API_KEY`) or NVIDIA (`NVIDIA_API_KEY`, used when both are set); `AI_MODEL` changes the model. NVIDIA's free keys are for evaluation only and may not be used with personal data, so resumes and messages stay on the built-in rules unless `NVIDIA_PERSONAL_DATA="true"`.
- Without a key, parsing, summaries and messages use the built-in rules.
- Email goes through Brevo (`BREVO_API_KEY`, `MAIL_FROM`) or, without a Brevo key, an SMTP server (`SMTP_*`). The admin overview says when it isn't working and why.
- Without either, recruiters can copy a message or open it in their mail app, but not send it from Nudges, and an administrator approves every new person because no confirmation email can be sent.
- `DEMO_LOGIN="true"` shows demo sign-in buttons. Keep it off on a public site.

### Demo accounts

Created by `npm run db:seed`. The password for all three is `Password123!`.

| Role | Email | Can |
|---|---|---|
| Member | member@nudges.dev | Browse jobs, refer people, follow referrals |
| Recruiter | recruiter@nudges.dev | Post jobs, review referrals, email candidates |
| Admin | admin@nudges.dev | Everything, plus approve people and manage companies |

All three belong to the demo company Acme (the admin sees every company). A second company, Globex, has its own recruiter, `recruiter@globex.example`, with the same password.

## 🚢 Deployment

### Vercel Deployment (Recommended)

This project is optimized for [Vercel](https://vercel.com):

1. **Database Setup**
   - Use a cloud PostgreSQL provider:
     - [Vercel Postgres](https://vercel.com/docs/storage/vercel-postgres)
     - [Neon](https://neon.tech/)
     - [Supabase](https://supabase.com/)
   - Get your connection string (use pooling URL for serverless)

2. **Push to GitHub**
   ```bash
   git add .
   git commit -m "Initial commit"
   git push origin main
   ```

3. **Import to Vercel**
   - Go to [Vercel Dashboard](https://vercel.com/dashboard)
   - Click "Add New..." → "Project"
   - Import your GitHub repository
   - Configure environment variables:
     - `DATABASE_URL`
     - `OPENAI_API_KEY`
     - `AUTH_SECRET`
     - `BREVO_API_KEY`, `MAIL_FROM`
     - `NEXT_PUBLIC_APP_URL`

4. **Deploy**
   - Click "Deploy"
   - Wait for build to complete

5. **Run Database Migrations**
   ```bash
   # Using Vercel CLI
   vercel env pull .env.production
   DATABASE_URL="your-prod-url" npx prisma migrate deploy
   ```

### Docker Deployment

```bash
docker compose up -d --build
```

For a database hosted elsewhere, run only the app image: `docker build -t nudges . && docker run -p 3000:3000 --env-file .env nudges`.

## 🧪 Testing

The integration tests need PostgreSQL. They create and wipe their own `nudges_test` database.

```bash
docker compose up -d db
npm test                  # all tests
npm run test:watch
npm run test:coverage
npm run typecheck
npm run lint
```

## 📈 Performance Optimizations

- **Database Indexing**: Strategic indexes on frequently queried fields
- **Connection Pooling**: Prisma with pg adapter for efficient connections
- **Caching**: AI response caching to reduce API costs
- **Lazy Loading**: Components and routes loaded on demand
- **Image Optimization**: Next.js automatic image optimization
- **API Route Optimization**: Efficient queries with Prisma select/include

## 🔒 Security Features

- **Password Hashing**: PBKDF2-SHA512 with salt (210,000 iterations); older hashes are upgraded at the next sign-in
- **JWT Authentication**: Secure token-based auth with expiration
- **Role-Based Access Control**: Granular permissions per endpoint
- **Company Separation**: Jobs, referrals, candidates and analytics are limited to the viewer's company
- **Input Validation**: Zod schemas for request validation
- **SQL Injection Prevention**: Prisma ORM parameterized queries
- **XSS Protection**: React's built-in escaping
- **CSRF Protection**: SameSite cookies
- **Rate Limiting**: API budget management for AI calls

## 🤝 Contributing

We welcome contributions! Please follow these steps:

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

### Development Guidelines

- Follow TypeScript best practices
- Write tests for new features
- Update documentation as needed
- Follow the existing code style
- Ensure all tests pass before submitting PR

## 📝 License

Distributed under the MIT License. See `LICENSE` for more information.

## 👥 Authors

- **Nitin Gupta** - Initial work - [nitingupta95](https://github.com/nitingupta95)

## 🙏 Acknowledgments

- [Next.js](https://nextjs.org/) - React framework
- [Prisma](https://www.prisma.io/) - Database ORM
- [OpenAI](https://openai.com/) - AI capabilities
- [shadcn/ui](https://ui.shadcn.com/) - UI components
- [Vercel](https://vercel.com/) - Hosting platform

## 📞 Support

For support, email ng61315@gmail.com or open an issue in the repository.

---

Built with ❤️ using Next.js, TypeScript, and AI
