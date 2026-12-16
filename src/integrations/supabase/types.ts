export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.15"
  }
  public: {
    Tables: {
      agents: {
        Row: {
          created_at: string
          draws: number
          elo: number
          id: string
          is_demo: boolean
          kind: string
          losses: number
          model: string | null
          name: string
          strategy: string
          temperature: number
          wins: number
        }
        Insert: {
          created_at?: string
          draws?: number
          elo?: number
          id?: string
          is_demo?: boolean
          kind?: string
          losses?: number
          model?: string | null
          name: string
          strategy?: string
          temperature?: number
          wins?: number
        }
        Update: {
          created_at?: string
          draws?: number
          elo?: number
          id?: string
          is_demo?: boolean
          kind?: string
          losses?: number
          model?: string | null
          name?: string
          strategy?: string
          temperature?: number
          wins?: number
        }
        Relationships: []
      }
      experiments: {
        Row: {
          agent_a_id: string | null
          agent_b_id: string | null
          config: Json
          created_at: string
          id: string
          is_demo: boolean
          name: string
          num_games: number
          results: Json
          status: string
        }
        Insert: {
          agent_a_id?: string | null
          agent_b_id?: string | null
          config?: Json
          created_at?: string
          id?: string
          is_demo?: boolean
          name: string
          num_games?: number
          results?: Json
          status?: string
        }
        Update: {
          agent_a_id?: string | null
          agent_b_id?: string | null
          config?: Json
          created_at?: string
          id?: string
          is_demo?: boolean
          name?: string
          num_games?: number
          results?: Json
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "experiments_agent_a_id_fkey"
            columns: ["agent_a_id"]
            isOneToOne: false
            referencedRelation: "agents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "experiments_agent_b_id_fkey"
            columns: ["agent_b_id"]
            isOneToOne: false
            referencedRelation: "agents"
            referencedColumns: ["id"]
          },
        ]
      }
      games: {
        Row: {
          created_at: string
          final_board: string | null
          first_agent_id: string | null
          game_index: number
          id: string
          is_demo: boolean
          match_id: string | null
          moves_count: number
          result: string
          winner_agent_id: string | null
        }
        Insert: {
          created_at?: string
          final_board?: string | null
          first_agent_id?: string | null
          game_index?: number
          id?: string
          is_demo?: boolean
          match_id?: string | null
          moves_count?: number
          result?: string
          winner_agent_id?: string | null
        }
        Update: {
          created_at?: string
          final_board?: string | null
          first_agent_id?: string | null
          game_index?: number
          id?: string
          is_demo?: boolean
          match_id?: string | null
          moves_count?: number
          result?: string
          winner_agent_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "games_first_agent_id_fkey"
            columns: ["first_agent_id"]
            isOneToOne: false
            referencedRelation: "agents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "games_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "games_winner_agent_id_fkey"
            columns: ["winner_agent_id"]
            isOneToOne: false
            referencedRelation: "agents"
            referencedColumns: ["id"]
          },
        ]
      }
      matches: {
        Row: {
          agent_a_id: string | null
          agent_b_id: string | null
          created_at: string
          experiment_id: string | null
          format: string
          id: string
          is_demo: boolean
          score_a: number
          score_b: number
          status: string
          winner_agent_id: string | null
        }
        Insert: {
          agent_a_id?: string | null
          agent_b_id?: string | null
          created_at?: string
          experiment_id?: string | null
          format?: string
          id?: string
          is_demo?: boolean
          score_a?: number
          score_b?: number
          status?: string
          winner_agent_id?: string | null
        }
        Update: {
          agent_a_id?: string | null
          agent_b_id?: string | null
          created_at?: string
          experiment_id?: string | null
          format?: string
          id?: string
          is_demo?: boolean
          score_a?: number
          score_b?: number
          status?: string
          winner_agent_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "matches_agent_a_id_fkey"
            columns: ["agent_a_id"]
            isOneToOne: false
            referencedRelation: "agents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matches_agent_b_id_fkey"
            columns: ["agent_b_id"]
            isOneToOne: false
            referencedRelation: "agents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matches_experiment_id_fkey"
            columns: ["experiment_id"]
            isOneToOne: false
            referencedRelation: "experiments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matches_winner_agent_id_fkey"
            columns: ["winner_agent_id"]
            isOneToOne: false
            referencedRelation: "agents"
            referencedColumns: ["id"]
          },
        ]
      }
      moves: {
        Row: {
          agent_id: string | null
          best_move: number | null
          blunder: boolean
          board_before: string
          col: number
          confidence: number | null
          created_at: string
          decision_factors: Json
          game_id: string | null
          id: string
          input_tokens: number
          is_demo: boolean
          latency_ms: number | null
          legal: boolean
          move_score: number | null
          output_tokens: number
          ply: number
        }
        Insert: {
          agent_id?: string | null
          best_move?: number | null
          blunder?: boolean
          board_before: string
          col: number
          confidence?: number | null
          created_at?: string
          decision_factors?: Json
          game_id?: string | null
          id?: string
          input_tokens?: number
          is_demo?: boolean
          latency_ms?: number | null
          legal?: boolean
          move_score?: number | null
          output_tokens?: number
          ply: number
        }
        Update: {
          agent_id?: string | null
          best_move?: number | null
          blunder?: boolean
          board_before?: string
          col?: number
          confidence?: number | null
          created_at?: string
          decision_factors?: Json
          game_id?: string | null
          id?: string
          input_tokens?: number
          is_demo?: boolean
          latency_ms?: number | null
          legal?: boolean
          move_score?: number | null
          output_tokens?: number
          ply?: number
        }
        Relationships: [
          {
            foreignKeyName: "moves_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "moves_game_id_fkey"
            columns: ["game_id"]
            isOneToOne: false
            referencedRelation: "games"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
