# Aamantra

Wedding and celebration invitations in Marathi and English, shared by link, QR code and print.

**Status: closed-beta implementation running locally only. Not production-ready.** Gate 1 is open,
and the A4/A5 PDF page-size requirement (P3) currently fails. Nothing is deployed.

- What is built and what is missing: [docs/IMPLEMENTATION.md](docs/IMPLEMENTATION.md)
- Latest test results: [docs/TEST-REPORT.md](docs/TEST-REPORT.md)
- Product and architecture plans: [docs/planning/](docs/planning/README.md)
- Rendering proof of concept and its evidence: `poc/rendering/`

## Running it locally

Requirements: Node 26, and a local Chrome or Chromium for PDF and image output. The Playwright
Chrome for Testing cache is detected automatically; you can also set `CHROMIUM_PATH`.

```bash
npm install
cp .env.example .env.local        # fill in the local secrets as described in the file
npm run db:start                  # local PostgreSQL 17 (leave it running)
npm run db:migrate
npm run db:seed                   # synthetic accounts and invitations
npm run dev                       # http://localhost:3000
```

Sign in as `creator@example.test` or `admin@example.test`. Codes are not emailed in local
development: they appear at <http://localhost:3000/dev/outbox>.

## Tests

```bash
npm run typecheck && npm run lint
npm run test:unit
npm run test:integration          # needs npm run db:start
npm run test:pdf                  # exits 1 while P3 fails; this is intended
npm run test:visual               # reference images; Windows and one pinned Chrome build
npm run build && npm start        # then, in another terminal:
npm run test:e2e
```

## Rules for this repository

- There is one branch, `main`. Commits are local until the product owner authorises a push.
- Use synthetic data only. Never commit `.env.local` or anything under `.data/`.
