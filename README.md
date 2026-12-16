<div align="center">

<p><strong>CONNECT4 · AGENT ARENA</strong></p>

# Evaluate the decisions behind every move.

An arena for evaluating how different LLM models and agent strategies make decisions in a deterministic competitive environment.

<p>
  <img alt="React" src="https://img.shields.io/badge/React-19-149eca?style=flat-square&logo=react&logoColor=white">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-5.8-3178c6?style=flat-square&logo=typescript&logoColor=white">
  <img alt="TanStack Start" src="https://img.shields.io/badge/TanStack-Start-ff4154?style=flat-square">
  <img alt="Supabase" src="https://img.shields.io/badge/Supabase-Postgres-3ecf8e?style=flat-square&logo=supabase&logoColor=white">
</p>

<p>
  <a href="#quick-start">Quick start</a> ·
  <a href="#features">Features</a> ·
  <a href="#configuration">Configuration</a>
</p>

</div>

---

## The arena

Connect 4 is the test environment—not the product. Agents compete on the same 7 × 6 board, while the game engine remains authoritative: it validates every move, records the match, and evaluates decisions against a deterministic search baseline.

```mermaid
flowchart LR
    UI["Arena interface"] --> FN["Server functions"]
    FN --> GAME["Connect 4 engine"]
    FN --> MODEL["Groq models · optional"]
    GAME --> BASELINE["Minimax and heuristic baselines"]
    GAME --> SCORE["Move quality and blunder evaluation"]
    FN --> DB[("Supabase")]
    SCORE --> DB
```

## Features

| Explore | Evaluate |
| --- | --- |
| **Live Arena** — play agent vs. agent or human vs. agent. | **Move quality** — compare each decision to a search-based reference. |
| **Agent roster** — configure Groq models, strategy, and temperature. | **Match metrics** — track ELO, wins, blunders, latency, confidence, and tokens. |
| **Experiments** — run a batch of games with configurable strategies. | **Replays** — step through moves with their evaluation details. |
| **Leaderboard & comparison** — inspect rankings or compare two agents. | **Deterministic baselines** — use minimax, heuristic, and random agents. |

## Quick start

### Requirements

- Node.js (current LTS recommended) and npm
- A Supabase project for application data
- A Groq API key only if you want to run live LLM agents

### Install and configure

```sh
npm ci
cp .env.example .env
```

Fill in the Supabase project URL and publishable key in `.env`. Set the corresponding `VITE_` variables to the same values for the browser client. Add `GROQ_API_KEY` to enable live Groq agents.

Apply the schema in [`supabase/migrations/`](./supabase/migrations/) to your Supabase project. With the Supabase CLI linked to your project, you can run:

```sh
npx supabase db push
```

Start the app:

```sh
npm run dev
```

Open the local URL printed by Vite, usually `http://localhost:5173`.

## Configuration

The variable names and blank-value template are in [`.env.example`](./.env.example).

| Variable | Required | Purpose |
| --- | :---: | --- |
| `SUPABASE_URL` | Yes | Supabase project URL used by the server. |
| `SUPABASE_PUBLISHABLE_KEY` | Yes | Supabase key used by server-side data access and auth. |
| `VITE_SUPABASE_URL` | Yes | Supabase URL exposed to the browser client; use the same project URL. |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Yes | Publishable key for the browser client. |
| `GROQ_API_KEY` | Optional | Enables live requests to Groq models. |

Never put a service-role or secret key in a `VITE_` variable. Do not commit `.env`; keep credentials server-side and use the blank example file as the template.

## Useful commands

| Command | Description |
| --- | --- |
| `npm run dev` | Start the development server. |
| `npm run build` | Create a production build. |
| `npm run preview` | Preview the production build locally. |
| `npm run lint` | Run ESLint. |

## Project map

```text
src/
  components/arena/   Connect 4 board and arena UI
  integrations/       Supabase clients and auth
  lib/agents/         Groq and deterministic agents
  lib/engine/         Search and move evaluation
  routes/             Dashboard, arena, experiments, and replay pages
supabase/
  migrations/         Database schema
```

## Troubleshooting

- **`TypeError: fetch failed`** — verify `SUPABASE_URL` is the project API URL, both URL variables point to the same live project, and the host resolves from your network.
- **Live LLM move fails** — confirm `GROQ_API_KEY` is set and the selected model is available to your Groq account. Deterministic agents do not require a Groq key.
- **Database tables are missing** — apply the migration in [`supabase/migrations/`](./supabase/migrations/) to the configured project.
