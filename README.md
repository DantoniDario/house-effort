# House Effort

A small web app for housemates or couples to log household tasks and see who does how much effort each month.

Built with React, Vite and Supabase, and hosted for free on Vercel.

## Screenshots

| Login | Log a task |
|---|---|
| ![Login](docs/screenshots/login.png) | ![Log a task](docs/screenshots/log.png) |

| Configure tasks | Monthly summary |
|---|---|
| ![Configure tasks](docs/screenshots/config.png) | ![Monthly summary](docs/screenshots/summary.png) |

## Features

- Personal account login (Supabase Auth), then entry into a shared "House" with a house name and code
- **Log a task:** one tap per finished task, with a daily tally and an undo button
- **Configure tasks:** add, rename, reorder, archive and set effort points for each task
- **Monthly summary:** effort per person with a month selector (previous/next arrows)
- Row Level Security: each house only sees its own data

## Tech stack

React 18 · Vite · Supabase (Postgres + Auth) · Vercel

## Run locally

```bash
cp .env.example .env     # then fill in your Supabase URL and anon key
npm install
npm run dev
```

## Set up your own copy

1. Create a free project on [supabase.com](https://supabase.com).
2. In the SQL Editor, run `supabase/schema.sql`, then the permission grants for the `authenticated` role.
3. Copy the Project URL and the anon (publishable) key from Project Settings → API.
4. Deploy on [vercel.com](https://vercel.com) by importing this repository and adding the environment variables
   `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
5. In Supabase → Authentication → URL Configuration, set the Site URL to your Vercel URL.