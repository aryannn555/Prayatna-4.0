export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type EventKind =
  | 'checkin'
  | 'ceremony'
  | 'hacking'
  | 'break'
  | 'mentor'
  | 'judging'
  | 'other';

export type SubmissionStatus = 'draft' | 'submitted';

export type PushPlatform = 'ios' | 'android' | 'web';

export type UserRole = 'participant' | 'judge' | 'admin';

export type MealType = 'breakfast' | 'lunch' | 'high_tea' | 'dinner';

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          full_name: string | null;
          email: string | null;
          phone: string | null;
          team_id: string | null;
          bus_id: string | null;
          boarding_stop_id: string | null;
          must_change_password: boolean;
          role: string;
          created_at: string;
        };
        Insert: {
          id: string;
          full_name?: string | null;
          email?: string | null;
          phone?: string | null;
          team_id?: string | null;
          bus_id?: string | null;
          boarding_stop_id?: string | null;
          must_change_password?: boolean;
          role?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          full_name?: string | null;
          email?: string | null;
          phone?: string | null;
          team_id?: string | null;
          bus_id?: string | null;
          boarding_stop_id?: string | null;
          must_change_password?: boolean;
          role?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'profiles_team_id_fkey';
            columns: ['team_id'];
            referencedRelation: 'teams';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'profiles_bus_id_fkey';
            columns: ['bus_id'];
            referencedRelation: 'buses';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'profiles_boarding_stop_id_fkey';
            columns: ['boarding_stop_id'];
            referencedRelation: 'bus_stops';
            referencedColumns: ['id'];
          },
        ];
      };
      teams: {
        Row: {
          id: string;
          name: string;
          room: string | null;
          track: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          room?: string | null;
          track?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          room?: string | null;
          track?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      buses: {
        Row: {
          id: string;
          name: string;
          origin: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          origin?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          origin?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      bus_stops: {
        Row: {
          id: string;
          bus_id: string;
          seq: number;
          name: string;
          latitude: number | null;
          longitude: number | null;
          departs_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          bus_id: string;
          seq: number;
          name: string;
          latitude?: number | null;
          longitude?: number | null;
          departs_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          bus_id?: string;
          seq?: number;
          name?: string;
          latitude?: number | null;
          longitude?: number | null;
          departs_at?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'bus_stops_bus_id_fkey';
            columns: ['bus_id'];
            referencedRelation: 'buses';
            referencedColumns: ['id'];
          },
        ];
      };
      events: {
        Row: {
          id: string;
          title: string;
          location: string | null;
          day: number;
          starts_at: string;
          ends_at: string;
          kind: EventKind;
          created_at: string;
        };
        Insert: {
          id?: string;
          title: string;
          location?: string | null;
          day: number;
          starts_at: string;
          ends_at: string;
          kind: EventKind;
          created_at?: string;
        };
        Update: {
          id?: string;
          title?: string;
          location?: string | null;
          day?: number;
          starts_at?: string;
          ends_at?: string;
          kind?: EventKind;
          created_at?: string;
        };
        Relationships: [];
      };
      announcements: {
        Row: {
          id: string;
          title: string;
          body: string;
          pinned: boolean;
          notify: boolean;
          created_by: string | null;
          bus_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          title: string;
          body: string;
          pinned?: boolean;
          notify?: boolean;
          created_by?: string | null;
          bus_id?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          title?: string;
          body?: string;
          pinned?: boolean;
          notify?: boolean;
          created_by?: string | null;
          bus_id?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'announcements_bus_id_fkey';
            columns: ['bus_id'];
            referencedRelation: 'buses';
            referencedColumns: ['id'];
          },
        ];
      };
      problem_statements: {
        Row: {
          id: string;
          code: string;
          title: string;
          description: string;
          track: string | null;
          reveal_at: string;
          is_published: boolean;
          reveal_notified: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          code: string;
          title: string;
          description: string;
          track?: string | null;
          reveal_at: string;
          is_published?: boolean;
          reveal_notified?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          code?: string;
          title?: string;
          description?: string;
          track?: string | null;
          reveal_at?: string;
          is_published?: boolean;
          reveal_notified?: boolean;
          created_at?: string;
        };
        Relationships: [];
      };
      rounds: {
        Row: {
          id: string;
          name: string;
          seq: number;
          is_published: boolean;
          published_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          seq: number;
          is_published?: boolean;
          published_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          seq?: number;
          is_published?: boolean;
          published_at?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      criteria: {
        Row: {
          id: string;
          round_id: string;
          name: string;
          max_points: number;
          weight: number;
          seq: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          round_id: string;
          name: string;
          max_points: number;
          weight?: number;
          seq: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          round_id?: string;
          name?: string;
          max_points?: number;
          weight?: number;
          seq?: number;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'criteria_round_id_fkey';
            columns: ['round_id'];
            referencedRelation: 'rounds';
            referencedColumns: ['id'];
          },
        ];
      };
      judges: {
        Row: {
          id: string;
          judge_code: string;
          display_name: string;
          created_at: string;
        };
        Insert: {
          id: string;
          judge_code: string;
          display_name: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          judge_code?: string;
          display_name?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      judge_assignments: {
        Row: {
          judge_id: string;
          team_id: string;
          round_id: string;
          created_at: string;
        };
        Insert: {
          judge_id: string;
          team_id: string;
          round_id: string;
          created_at?: string;
        };
        Update: {
          judge_id?: string;
          team_id?: string;
          round_id?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'judge_assignments_judge_id_fkey';
            columns: ['judge_id'];
            referencedRelation: 'judges';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'judge_assignments_team_id_fkey';
            columns: ['team_id'];
            referencedRelation: 'teams';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'judge_assignments_round_id_fkey';
            columns: ['round_id'];
            referencedRelation: 'rounds';
            referencedColumns: ['id'];
          },
        ];
      };
      submissions: {
        Row: {
          judge_id: string;
          team_id: string;
          round_id: string;
          status: SubmissionStatus;
          submitted_at: string | null;
          created_at: string;
        };
        Insert: {
          judge_id: string;
          team_id: string;
          round_id: string;
          status?: SubmissionStatus;
          submitted_at?: string | null;
          created_at?: string;
        };
        Update: {
          judge_id?: string;
          team_id?: string;
          round_id?: string;
          status?: SubmissionStatus;
          submitted_at?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'submissions_judge_id_fkey';
            columns: ['judge_id'];
            referencedRelation: 'judges';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'submissions_team_id_fkey';
            columns: ['team_id'];
            referencedRelation: 'teams';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'submissions_round_id_fkey';
            columns: ['round_id'];
            referencedRelation: 'rounds';
            referencedColumns: ['id'];
          },
        ];
      };
      scores: {
        Row: {
          id: string;
          judge_id: string;
          team_id: string;
          round_id: string;
          criterion_id: string;
          value: number;
          comment: string | null;
          updated_at: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          judge_id: string;
          team_id: string;
          round_id: string;
          criterion_id: string;
          value: number;
          comment?: string | null;
          updated_at?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          judge_id?: string;
          team_id?: string;
          round_id?: string;
          criterion_id?: string;
          value?: number;
          comment?: string | null;
          updated_at?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'scores_judge_id_fkey';
            columns: ['judge_id'];
            referencedRelation: 'judges';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'scores_team_id_fkey';
            columns: ['team_id'];
            referencedRelation: 'teams';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'scores_round_id_fkey';
            columns: ['round_id'];
            referencedRelation: 'rounds';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'scores_criterion_id_fkey';
            columns: ['criterion_id'];
            referencedRelation: 'criteria';
            referencedColumns: ['id'];
          },
        ];
      };
      leaderboard_published: {
        Row: {
          round_id: string;
          team_id: string;
          total: number;
          rank: number;
          published_at: string;
          created_at: string;
        };
        Insert: {
          round_id: string;
          team_id: string;
          total: number;
          rank: number;
          published_at?: string;
          created_at?: string;
        };
        Update: {
          round_id?: string;
          team_id?: string;
          total?: number;
          rank?: number;
          published_at?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'leaderboard_published_round_id_fkey';
            columns: ['round_id'];
            referencedRelation: 'rounds';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'leaderboard_published_team_id_fkey';
            columns: ['team_id'];
            referencedRelation: 'teams';
            referencedColumns: ['id'];
          },
        ];
      };
      push_tokens: {
        Row: {
          user_id: string;
          token: string;
          platform: PushPlatform;
          updated_at: string;
          created_at: string;
        };
        Insert: {
          user_id: string;
          token: string;
          platform: PushPlatform;
          updated_at?: string;
          created_at?: string;
        };
        Update: {
          user_id?: string;
          token?: string;
          platform?: PushPlatform;
          updated_at?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      push_log: {
        Row: {
          id: string;
          caller_id: string | null;
          audience: string;
          title: string;
          body: string;
          token_count: number;
          success_count: number;
          error_count: number;
          details: Json | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          caller_id?: string | null;
          audience: string;
          title: string;
          body: string;
          token_count?: number;
          success_count?: number;
          error_count?: number;
          details?: Json | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          caller_id?: string | null;
          audience?: string;
          title?: string;
          body?: string;
          token_count?: number;
          success_count?: number;
          error_count?: number;
          details?: Json | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'push_log_caller_id_fkey';
            columns: ['caller_id'];
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
        ];
      };
      meal_slots: {
        Row: {
          id: string;
          day: number;
          meal_type: MealType;
          label: string;
          is_enabled: boolean;
          sort_order: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          day: number;
          meal_type: MealType;
          label: string;
          is_enabled?: boolean;
          sort_order?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          day?: number;
          meal_type?: MealType;
          label?: string;
          is_enabled?: boolean;
          sort_order?: number;
          created_at?: string;
        };
        Relationships: [];
      };
      meal_claims: {
        Row: {
          id: string;
          meal_slot_id: string;
          user_id: string;
          claimed_by: string | null;
          claimed_at: string;
        };
        Insert: {
          id?: string;
          meal_slot_id: string;
          user_id: string;
          claimed_by?: string | null;
          claimed_at?: string;
        };
        Update: {
          id?: string;
          meal_slot_id?: string;
          user_id?: string;
          claimed_by?: string | null;
          claimed_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'meal_claims_meal_slot_id_fkey';
            columns: ['meal_slot_id'];
            referencedRelation: 'meal_slots';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'meal_claims_user_id_fkey';
            columns: ['user_id'];
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      resting_passes: {
        Row: {
          id: string;
          user_id: string;
          team_id: string;
          admitted_at: string;
          admitted_by: string | null;
          exited_at: string | null;
          exited_by: string | null;
        };
        Insert: {
          id?: string;
          user_id: string;
          team_id: string;
          admitted_at?: string;
          admitted_by?: string | null;
          exited_at?: string | null;
          exited_by?: string | null;
        };
        Update: {
          id?: string;
          user_id?: string;
          team_id?: string;
          admitted_at?: string;
          admitted_by?: string | null;
          exited_at?: string | null;
          exited_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'resting_passes_user_id_fkey';
            columns: ['user_id'];
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'resting_passes_team_id_fkey';
            columns: ['team_id'];
            referencedRelation: 'teams';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Views: {
      next_reveal: {
        Row: {
          next_reveal_at: string | null;
          upcoming_count: number | null;
        };
        Relationships: [];
      };
    };
    Functions: {
      current_role: {
        Args: Record<PropertyKey, never>;
        Returns: string;
      };
      is_admin: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      is_judge: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      get_server_time: {
        Args: Record<PropertyKey, never>;
        Returns: string;
      };
      has_completed_password_change: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      complete_password_change: {
        Args: Record<PropertyKey, never>;
        Returns: void;
      };
      publish_round: {
        Args: {
          p_round: string;
        };
        Returns: void;
      };
      unpublish_round: {
        Args: {
          p_round: string;
        };
        Returns: void;
      };
      unlock_submission: {
        Args: {
          p_judge: string;
          p_team: string;
          p_round: string;
        };
        Returns: void;
      };
      admin_score_matrix: {
        Args: {
          p_round: string;
        };
        Returns: {
          team_id: string;
          team_name: string;
          judge_id: string;
          judge_code: string;
          judge_display_name: string;
          submission_status: string;
          judge_score: number | null;
          team_average: number | null;
        }[];
      };
      get_my_team_resting_status: {
        Args: Record<PropertyKey, never>;
        Returns: Json;
      };
      scan_meal_pass: {
        Args: {
          p_user_id: string;
          p_meal_slot_id: string;
        };
        Returns: Json;
      };
      scan_resting_pass: {
        Args: {
          p_user_id: string;
          p_action?: string;
        };
        Returns: Json;
      };
    };
    Enums: {
      event_kind: EventKind;
      submission_status: SubmissionStatus;
      push_platform: PushPlatform;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
}
