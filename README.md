# Agent Arena

Build a complete, polished full-stack project called Connect4 Agentic Arena.

This is NOT a basic Connect 4 game. It is an LLM Agent Evaluation Arena where AI agents powered by Groq compete against each other and are evaluated on strategy, win rate, ELO, blunders, latency, token usage, confidence, and move quality.

AI Models

Use Groq API with configurable models:

openai/gpt-oss-20b

openai/gpt-oss-120b

llama-3.3-70b-versatile

llama-3.1-8b-instant

Use GROQ_API_KEY from environment variables. Never expose the key in the frontend.

Agents

Create configurable agents with:

Model

Strategy

Temperature

Name

Strategies:

Balanced

Tactical

Aggressive

Defensive

Deep Planner

Also include:

Minimax Agent

Heuristic Agent

Random Agent

All agents must use the same interface so they can compete interchangeably.

Game

Implement a fully functional Connect 4 engine:

7×6 board

Legal move validation

Win/draw detection

Move history

Agent vs Agent

Human vs Agent

Best-of-3 / Best-of-5

Round-robin tournaments

Alternate first player between games

The game engine must be authoritative; LLMs only propose moves.

LLM Response

Require structured output:

{

  "move": 3,

  "confidence": 0.86,

  "decision_factors": [

    "blocks opponent threat",

    "controls center"

  ]

}

Never expose or store private chain-of-thought. Only display the short decision factors.

Evaluation

Track every move:

Model

Strategy

Move

Confidence

Latency

Input/output tokens

Legal/illegal

Board state

Decision factors

Calculate:

Win rate

ELO

Blunder rate

Move quality

Average latency

Token usage

Average confidence

Game length

Use Minimax/heuristics as the reference for move-quality evaluation.

Pages

1. Dashboard

Show:

Total games

Active agents

Top agent

Average latency

Leaderboard

Recent matches

2. Live Arena

Premium interactive Connect 4 board with:

Player cards

Model + strategy

Current turn

Move number

Confidence

Latency

Decision factors

Smooth move animation

3. Leaderboard

Rank agents by ELO with:

Win rate

Games

Blunders

Average latency

Model

Strategy

4. Match Replay

Allow Previous / Play / Next controls and show the board plus move-level evaluation, confidence, latency, and decision factors.

5. Agent Comparison

Compare two agents side-by-side using:

Win rate

ELO

Blunders

Move quality

Latency

Token usage

Confidence

6. Experiments

Allow users to configure:

Agent A

Agent B

Strategies

Number of games

Temperature

Run multiple matches and display aggregate results with charts.

Design

Make the UI look like a premium AI research/evaluation platform, not a gaming website or generic dashboard.

Use:

React + TypeScript

Tailwind CSS

Clean dark-first interface

Generous whitespace

Strong typography

Subtle borders

Minimal gradients

Professional charts

Smooth but restrained animations

The Connect 4 board should be the visual centerpiece.

Backend

Use a secure backend/API layer for Groq requests. Persist:

Agents

Matches

Games

Moves

Experiments

ELO ratings

Use a simple database suitable for deployment.

Include:

.env.example

GROQ_API_KEY

README with setup instructions

Error handling for API failures, rate limits, invalid JSON, illegal moves, and unavailable models.

Important

Make the application fully functional, not a static mockup.

Seed the dashboard with realistic demo match data so the UI looks impressive before API keys are configured, but clearly distinguish demo data from real results.

The core product message should be:

“An arena for evaluating how different LLM models and agent strategies make decisions in a deterministic competitive environment.”

Build the complete application with clean, modular code and make every major page connected and functional.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/a1f5680e-0bd8-4f2d-a2b4-84a0f75b731c).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```