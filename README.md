# Faith Fountain Foundation Website

A complete, production-quality website built for **Faith Fountain Foundation**, a Christian nonprofit foundation established in 2022, with head office in Canada and branches in Ghana.

> **Motto:** *"Faith in action. Hope for every life."*

---

## 1. Technology Stack

- **Framework:** Next.js 14 (App Router)
- **Language:** TypeScript
- **Styling:** Tailwind CSS with custom brand design tokens
- **Typography:** Lora (Editorial Serif Headings) & Lato (Clean Sans-Serif Body)
- **Icons:** Lucide React
- **Validation & Forms:** Zod, React Hook Form, `@hookform/resolvers`
- **Database:** Neon Postgres (serverless HTTP driver, `@neondatabase/serverless`)
- **Authentication:** Neon Auth (Managed Better Auth) with an email allowlist
- **File Storage:** Neon Object Storage (S3-compatible, accessed with the AWS SDK)
- **Server-Side Operations:** Next.js Route Handlers (admin API under `/api/admin/*`)
- **Donation Processing:** PayPal Checkout (Server-side Orders & Capture verification)

---

## 2. Brand Identity & Color System

| Token | Hex Value | Application |
|---|---|---|
| **Growth Green** | `#078A12` | Primary buttons, active navigation, links, and highlights |
| **Forest Green** | `#073B17` | Major headings, top utility bar, dark footer, primary branding |
| **Warm Ivory** | `#F5F2E9` | Soft background sections, cards, and subtle contrast |
| **White** | `#FFFFFF` | Main page background, card surfaces, clean contrast |
| **Charcoal** | `#333B35` | High-readability body copy (WCAG AA compliant) |

---

## 3. Website Structure & Routes

### Public Pages
1. **Home:** `/` - Editorial hero, introduction, 5 programs, documented impact, future goals, get-involved, latest stories, call to action.
2. **About Us:** `/about` - Foundation story, mission, vision, and core values.
3. **Our Programs:** `/programs` - Overview of all 5 charitable programs.
   - **Education Support:** `/programs/education-support`
   - **Community Support:** `/programs/community-support`
   - **Support for Children in Care:** `/programs/children-in-care` (with child protection privacy safeguards)
   - **Hospital Bill Assistance:** `/programs/hospital-assistance` (with healthcare aid notice)
   - **Gospel and Outreach:** `/programs/gospel-outreach`
4. **Our Impact:** `/impact` - Documented activities since 2022, field photo gallery, and clearly separated future building goals.
5. **News & Stories:** `/news` - Published field stories and reports.
   - **Story Detail:** `/news/[slug]` - Dynamic article narrative.
6. **Get Involved:** `/get-involved` - 4 participation pathways (Donate Money, Donate Items, Volunteer, Partner), requested school supplies checklist, and inquiry form.
7. **Donate Online:** `/donate` - Multi-currency (CAD default, USD, EUR, GBP), suggested amounts, custom amount, server-verified PayPal checkout, and receipt state.
8. **Contact Us:** `/contact` - Official email, Ghana telephone lines, WhatsApp link, Canada & Ghana locations, Facebook link, and validated contact form.
9. **Privacy Policy:** `/privacy` - Child protection standards, minimal data collection, donor protection.
10. **Custom 404:** `/not-found` - Branded page not found with navigation shortcuts.

### Administrator Dashboard (`/admin`)
- **Login:** `/admin/login` - Neon Auth sign in, account creation, and email OTP verification.
- **Overview:** `/admin` - Real-time statistics, integration status, quick actions.
- **News & Stories:** `/admin/stories` - View, publish, unpublish, and draft stories.
- **Write New Story:** `/admin/stories/new` - Rich story composer with automated slug generation.
- **Programs:** `/admin/programs` - Toggle program status and preview public pages.
- **Inquiries Inbox:** `/admin/inquiries` - View and manage contact and get-involved submissions.
- **Donation Records:** `/admin/donations` - Server-verified PayPal capture records.
- **Site Settings:** `/admin/settings` - Toggle PayPal sandbox/live mode, configure currencies.

### Secure Route Handlers
- `POST /api/paypal/create-order` - Validates amount and currency, invokes PayPal v2 Orders API.
- `POST /api/paypal/capture-order` - Captures payment on server, verifies status, prevents duplicates, saves a minimal donation record to Neon Postgres.
- `POST /api/contact` - Validates contact form with Zod, saves to the Neon `inquiries` table.
- `POST /api/get-involved` - Validates participation form, saves to the Neon `inquiries` table.
- `/api/auth/*` - Same-origin proxy for Neon Auth (Managed Better Auth).
- `/api/admin/*` - Authenticated administrator API. Every handler verifies the Neon Auth session and the administrator email allowlist before reading or writing data.

---

## 4. Setup & Running Locally

### Prerequisites
- Node.js `v18.18+` or `v20+` (tested on Node v24)
- npm `v9+` or `v10+`

### Installation
Clone or navigate to the workspace directory:
```bash
cd faith-fountain-web
npm install
```

### Environment Configuration
Copy `.env.example` to `.env.local`:
```bash
cp .env.example .env.local
```
Fill in your credentials as described in the sections below.

### Running the Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

### Type Checking & Building for Production
```bash
# Run TypeScript type check
npm run typecheck

# Build optimized production bundle
npm run build

# Start production server
npm start
```

---

## 5. Neon Configuration Guide

The site runs on a dedicated Neon project. Everything lives in one Neon branch:
Postgres for content, Neon Auth (Managed Better Auth) for administrator login,
and Neon Object Storage for story images.

### 1. Link and Provision
Install the [Neon CLI](https://neon.com/docs/reference/cli-install), then:
```bash
neon login
neon link          # link this repo to your Neon project
neon deploy        # provision Auth and the object-storage bucket
neon env pull      # write DATABASE_URL, NEON_AUTH_* and AWS_* into .env.local
```

`neon.ts` in the repository root declares the resources that `neon deploy`
creates: `auth: true` and the `faith-fountain-media` bucket (`public_read`).

### 2. Add Application Secrets
`neon env pull` does not generate every value. Add these to `.env.local`:
```env
# Signs the cached Neon Auth session cookie (32+ characters)
NEON_AUTH_COOKIE_SECRET="run: openssl rand -base64 32"

# Comma-separated allowlist of administrator emails
ADMIN_EMAILS=
INITIAL_ADMIN_EMAIL

# Object storage bucket name
NEON_STORAGE_BUCKET=
```

### 3. Create the Schema and Seed Content
```bash
npm run db:setup
```
The script is idempotent. It creates the `admin_users`, `stories`, `programs`,
`inquiries`, `donations`, and `site_settings` tables, then seeds the starter
stories, programs, settings, and administrator allowlist entry.

### 4. Create the First Administrator
1. Confirm the foundation email is listed in `ADMIN_EMAILS`.
2. Open `/admin/login` and choose **Create Account**.
3. Enter the 6-digit code emailed to that address to verify the account.
4. Sign in. Only allowlisted emails can open the dashboard.

> **Local vs. deployed access:** the allowlist is read from the environment at
> runtime, so `.env.local` must list every administrator you expect to sign in
> locally. If an account works on the deployed site but gets
> "Administrator Access Required" on `localhost`, compare the local
> `ADMIN_EMAILS` / `SUPER_ADMIN_EMAIL` values with the hosting environment and
> restart `npm run dev` after changing them.

### 5. Object Storage
Story images are uploaded from the admin story editor through
`POST /api/admin/upload`, which writes to the Neon bucket with the AWS SDK and
returns a public URL. `next.config.mjs` allows images from
`**.storage.<region>.aws.neon.tech`.

---

## 6. PayPal Sandbox & Live Integration Guide

### 1. Obtain PayPal Credentials
1. Log into the [PayPal Developer Portal](https://developer.paypal.com/).
2. Navigate to **Apps & Credentials** &rarr; **Sandbox**.
3. Create a **REST API app** named `Faith Fountain Donations`.
4. Copy your **Client ID** and **Secret**:
   ```env
   NEXT_PUBLIC_PAYPAL_CLIENT_ID=
   PAYPAL_CLIENT_SECRET=
   PAYPAL_MODE="sandbox"
   ```

### 2. Testing Sandbox Checkout
- Default test amounts are CAD $10, $25, $50, $100, $250 or custom.
- In sandbox mode, use PayPal sandbox personal buyer accounts generated in your PayPal Developer dashboard to complete test payments.
- When PayPal keys are not yet present in `.env.local`, an interactive **Sandbox Test Mode** button is provided on `/donate` to verify the order creation, capture, Postgres write, and receipt display workflow.

### 3. Moving to Production
1. Confirm supported currencies in your Canadian PayPal Business account.
2. In the PayPal Developer portal, create a **Live** REST API app.
3. Update `PAYPAL_MODE="live"`, `NEXT_PUBLIC_PAYPAL_CLIENT_ID`, and `PAYPAL_CLIENT_SECRET` in your secure production hosting environment variables.

---

## 7. Logo & Photograph Customization

All image asset paths are mapped in:
```
src/config/site-images.ts
```

### Static Asset Mapping
- **Foundation Logo:** `public/images/logo.svg`
- **Dark Background Logo:** `public/images/logo-white.svg`
- **Homepage Hero:** `public/images/hero-community.svg`
- **About Story:** `public/images/about-story.svg`
- **Education Support:** `public/images/program-education.svg`
- **Community Support:** `public/images/program-community.svg`
- **Children in Care:** `public/images/program-children.svg`
- **Hospital Assistance:** `public/images/program-hospital.svg`
- **Gospel Outreach:** `public/images/program-gospel.svg`
- **School Construction Goal:** `public/images/goal-school-construction.svg`
- **Small-Business Goal:** `public/images/goal-small-business.svg`
- **News Default:** `public/images/news-default.svg`

To replace any asset with real photography:
1. Place your PNG/JPG file into `public/images/` (e.g. `public/images/hero-community.jpg`).
2. Update the `src` attribute in `src/config/site-images.ts`.

---

## 8. Deployment Checklist

Before going live:
- [ ] Set `NEXT_PUBLIC_SITE_URL` to your production domain (e.g. `https://faithfountain.org`).
- [ ] Run `neon link`, `neon deploy`, and `neon env pull` against the production branch.
- [ ] Add `NEON_AUTH_COOKIE_SECRET`, `ADMIN_EMAILS`, and `NEON_STORAGE_BUCKET` to the production environment.
- [ ] Run `npm run db:setup` against the production database.
- [ ] Create and verify the authorized administrator account at `/admin/login`.
- [ ] Verify PayPal sandbox checkout end-to-end.
- [ ] Switch `PAYPAL_MODE="live"` and add live PayPal credentials.
- [ ] Replace SVG placeholder graphics with high-resolution foundation photographs.
