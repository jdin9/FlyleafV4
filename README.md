# Flyleaf Frames (Flyleaf V4)

Custom book cover designer: design covers or spine wraps for one book or a whole set, then order them printed and shipped.

- **[SPEC.md](./SPEC.md)**: the product spec (what we're building and the rules)
- **[MILESTONES.md](./MILESTONES.md)**: the step-by-step build plan

## Running it locally (for developers)

```bash
cp .env.example .env.local   # then fill in the Supabase values
npm install
npm run dev
```

Database setup: run each file in `supabase/migrations/` in order in the Supabase SQL Editor.
