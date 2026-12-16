CREATE TABLE public.agents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  kind text NOT NULL DEFAULT 'llm',
  model text,
  strategy text NOT NULL DEFAULT 'balanced',
  temperature numeric NOT NULL DEFAULT 0.4,
  elo numeric NOT NULL DEFAULT 1200,
  wins int NOT NULL DEFAULT 0,
  losses int NOT NULL DEFAULT 0,
  draws int NOT NULL DEFAULT 0,
  is_demo boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.experiments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  agent_a_id uuid REFERENCES public.agents(id) ON DELETE SET NULL,
  agent_b_id uuid REFERENCES public.agents(id) ON DELETE SET NULL,
  num_games int NOT NULL DEFAULT 3,
  config jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'pending',
  results jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_demo boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.matches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_a_id uuid REFERENCES public.agents(id) ON DELETE SET NULL,
  agent_b_id uuid REFERENCES public.agents(id) ON DELETE SET NULL,
  experiment_id uuid REFERENCES public.experiments(id) ON DELETE SET NULL,
  format text NOT NULL DEFAULT 'single',
  status text NOT NULL DEFAULT 'running',
  winner_agent_id uuid REFERENCES public.agents(id) ON DELETE SET NULL,
  score_a int NOT NULL DEFAULT 0,
  score_b int NOT NULL DEFAULT 0,
  is_demo boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.games (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id uuid REFERENCES public.matches(id) ON DELETE CASCADE,
  game_index int NOT NULL DEFAULT 0,
  first_agent_id uuid REFERENCES public.agents(id) ON DELETE SET NULL,
  winner_agent_id uuid REFERENCES public.agents(id) ON DELETE SET NULL,
  result text NOT NULL DEFAULT 'pending',
  moves_count int NOT NULL DEFAULT 0,
  final_board text,
  is_demo boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.moves (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  game_id uuid REFERENCES public.games(id) ON DELETE CASCADE,
  agent_id uuid REFERENCES public.agents(id) ON DELETE SET NULL,
  ply int NOT NULL,
  col int NOT NULL,
  board_before text NOT NULL,
  confidence numeric,
  latency_ms int,
  input_tokens int NOT NULL DEFAULT 0,
  output_tokens int NOT NULL DEFAULT 0,
  legal boolean NOT NULL DEFAULT true,
  decision_factors jsonb NOT NULL DEFAULT '[]'::jsonb,
  best_move int,
  move_score numeric,
  blunder boolean NOT NULL DEFAULT false,
  is_demo boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX moves_game_idx ON public.moves(game_id, ply);
CREATE INDEX games_match_idx ON public.games(match_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.agents TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.experiments TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.matches TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.games TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.moves TO anon, authenticated;
GRANT ALL ON public.agents, public.experiments, public.matches, public.games, public.moves TO service_role;

ALTER TABLE public.agents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.experiments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.games ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.moves ENABLE ROW LEVEL SECURITY;

CREATE POLICY "public arena access" ON public.agents FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "public arena access" ON public.experiments FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "public arena access" ON public.matches FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "public arena access" ON public.games FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "public arena access" ON public.moves FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
