# ScamShield AI — Don't Trust It. Verify It.

Cybersecurity threat verification SaaS built with React, TypeScript, Vite, Tailwind CSS, Supabase (PostgreSQL + Auth + Private Storage + RLS), Tesseract.js OCR, Driver.js, and optional Gemini free-tier enrichment.

---

## Local Development Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Create a free Supabase project at https://supabase.com and run `supabase/migrations/001_initial_schema.sql` in the **SQL Editor**.
3. Copy `.env.example` to `.env` and fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
4. Start the development server:
   ```bash
   npm run dev
   ```
5. Run multi-user RLS isolation tests (requires `.env` configured):
   ```bash
   npm run test:isolation
   ```

---

## Docker Deployment (Production Build + Nginx)

### Prerequisites
- **Docker Desktop** (or Docker Engine with Docker Compose v2+) installed and running.

### 1. Clone the Repository
```bash
git clone <your-repository-url>
cd "scamshield ai"
```

### 2. Configure `.env`
Copy `.env.example` to `.env` and set your public Supabase credentials:
```bash
cp .env.example .env
```
Edit `.env`:
```env
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
```

> **Important Security & Build-Time Note:**
> - Vite embeds `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` into the static frontend bundle at **Docker build time**.
> - Never place Supabase `service_role` keys or Gemini API secrets in `.env` for Docker builds or in browser bundles.
> - `.env` is excluded from Git (`.gitignore`) and from the Docker build context (`.dockerignore`).

### 3. Build and Start
```bash
docker compose up --build -d
```

### 4. Access the Application
Open your browser and navigate to:
- **Application**: http://localhost:8080
- **Health Check**: http://localhost:8080/health

### 5. Stop the Container
```bash
docker compose down
```

### Troubleshooting
- **Changes to `.env` did not take effect**: Because Vite embeds `VITE_*` variables at build time, rebuild the image after updating `.env`:
  ```bash
  docker compose up --build -d
  ```
- **Port 8080 already in use**: Update the host port mapping in `docker-compose.yml` (e.g., `"8081:80"`) and restart.
- **Container health check failing**: Check Nginx logs with:
  ```bash
  docker compose logs -f scamshield-ai
  ```
- **404 on page refresh**: Verify `nginx.conf` is mounted/copied to `/etc/nginx/conf.d/default.conf` with `try_files $uri $uri/ /index.html;`.

---

## Gemini AI Integration (Supabase Edge Function)

ScamShield AI routes all Gemini requests through the authenticated Supabase Edge Function `supabase/functions/scamshield-gemini/index.ts` so your API key is never exposed in the browser, `.env`, GitHub, or Docker images.

1. Set the secret in your Supabase project (if not already set):
   ```bash
   supabase secrets set GEMINI_API_KEY=<your-google-ai-studio-key>
   ```
   Optional server-side model override (defaults to `gemini-3.8-flash`):
   ```bash
   supabase secrets set GEMINI_MODEL=gemini-3.8-flash
   ```
2. Deploy the Edge Function:
   ```bash
   supabase functions deploy scamshield-gemini
   ```
3. **Resilience & Fallback**: If the Edge Function is unreachable, unconfigured, rate-limited, or Gemini free-tier quota is exhausted (`429`), the deterministic scanner and static Security Assistant guidance continue working automatically.

---

## Free-Tier Limitations & Quotas (₹0 Budget)

- **Supabase Free Tier**: 500 MB PostgreSQL database, 1 GB storage, 50,000 monthly active users, 2 GB bandwidth/month, pauses after 7 days of inactivity. No credit card required.
- **Gemini API Free Tier (`gemini-2.0-flash`)**: Rate-limited (RPM/RPD caps); no credit card required. Prefer configuring `GEMINI_API_KEY` as a Supabase Edge Function secret rather than in the browser. When quota is exhausted (HTTP 429), ScamShield AI falls back to deterministic rules and static safety guidance.
- **Tesseract.js OCR**: Runs 100% in the browser at ₹0 cost.
