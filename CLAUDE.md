@AGENTS.md

# Flyleaf V4

- Product rules: `SPEC.md`. Build order: `MILESTONES.md`. The spec wins over older Flyleaf repos.
- All layout maths goes in `src/lib/layout/` as pure, unit-tested functions; screens and print files only call it. Store lengths in mm.
- Database changes go in `supabase/migrations/` as numbered SQL files the owner runs in the Supabase SQL Editor.
- The owner is not a developer: finish one milestone at a time and give short numbered steps for anything they must do. Never ask for keys in chat; say which settings screen to paste them into.
- Deploying: until the site launches publicly, the owner wants every change pushed straight to `main` (Vercel deploys it). After launch, switch to preview branches and only merge to `main` once the owner approves.
- Before any launch or go-live step, and whenever the owner mentions launching, remind them of the "Before launch: checklist" in `MILESTONES.md` and go through anything still unticked.
