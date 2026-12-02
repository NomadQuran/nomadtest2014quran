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
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      activity_feed: {
        Row: {
          created_at: string
          event_data: NonNullable<Json>
          event_type: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_data?: NonNullable<Json>
          event_type: string
          id?: string
          user_id: string
        }
        Update: {
          created_at?: string
          event_data?: NonNullable<Json>
          event_type?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      banned_users: {
        Row: {
          banned_at: string
          reason: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          banned_at?: string
          reason?: string | null
          user_id: string
        }
        Update: {
          banned_at?: string
          reason?: string | null
          user_id?: string
        }
        Relationships: []
      }
      flagged_users: {
        Row: {
          created_at: string
          details: Json | null
          id: string
          reason: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          updated_at: string
          user_id: string
          username: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          details?: Json | null
          id?: string
          reason: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          updated_at?: string
          user_id: string
          username?: string | null
        }
        Update: {
          created_at?: string
          details?: Json | null
          id?: string
          reason?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          updated_at?: string
          user_id?: string
          username?: string | null
        }
        Relationships: []
      }
      friend_challenges: {
        Row: {
          challenged_id: string
          challenged_score: number | null
          challenger_id: string
          challenger_score: number | null
          created_at: string
          id: string
          session_limit: number
          status: string
          surah_number: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          challenged_id: string
          challenged_score?: number | null
          challenger_id: string
          challenger_score?: number | null
          created_at?: string
          id?: string
          session_limit?: number
          status?: string
          surah_number: number
          updated_at?: string
        }
        Update: {
          challenged_id?: string
          challenged_score?: number | null
          challenger_id?: string
          challenger_score?: number | null
          created_at?: string
          id?: string
          session_limit?: number
          status?: string
          surah_number?: number
          updated_at?: string
        }
        Relationships: []
      }
      friend_leagues: {
        Row: {
          created_at: string
          creator_id: string
          description: string | null
          id: string
          invite_code: string
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          creator_id: string
          description?: string | null
          id?: string
          invite_code?: string
          name: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          creator_id?: string
          description?: string | null
          id?: string
          invite_code?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      halaqa_participants: {
        Row: {
          id: string
          joined_at: string
          left_at: string | null
          session_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          joined_at?: string
          left_at?: string | null
          session_id: string
          user_id: string
        }
        Update: {
          id?: string
          joined_at?: string
          left_at?: string | null
          session_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "halaqa_participants_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "halaqa_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      halaqa_sessions: {
        Row: {
          content_type: string
          current_ayah: number
          ended_at: string | null
          id: string
          is_playing: boolean
          leader_id: string
          league_id: string
          playback_position: number
          playback_started_at: string | null
          reciter_id: string
          started_at: string
          status: string
          surah_number: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          content_type?: string
          current_ayah?: number
          ended_at?: string | null
          id?: string
          is_playing?: boolean
          leader_id: string
          league_id: string
          playback_position?: number
          playback_started_at?: string | null
          reciter_id?: string
          started_at?: string
          status?: string
          surah_number: number
          updated_at?: string
        }
        Update: {
          content_type?: string
          current_ayah?: number
          ended_at?: string | null
          id?: string
          is_playing?: boolean
          leader_id?: string
          league_id?: string
          playback_position?: number
          playback_started_at?: string | null
          reciter_id?: string
          started_at?: string
          status?: string
          surah_number?: number
          updated_at?: string
        }
        Relationships: []
      }
      league_challenge_scores: {
        Row: {
          challenge_id: string
          created_at: string
          id: string
          score: number
          sessions_completed: number
          total_correct: number
          total_questions: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          challenge_id: string
          created_at?: string
          id?: string
          score?: number
          sessions_completed?: number
          total_correct?: number
          total_questions?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          challenge_id?: string
          created_at?: string
          id?: string
          score?: number
          sessions_completed?: number
          total_correct?: number
          total_questions?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "league_challenge_scores_challenge_id_fkey"
            columns: ["challenge_id"]
            isOneToOne: false
            referencedRelation: "league_challenges"
            referencedColumns: ["id"]
          },
        ]
      }
      league_challenges: {
        Row: {
          created_at: string
          created_by: string
          deadline: string
          id: string
          league_id: string
          status: string
          surah_number: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          deadline: string
          id?: string
          league_id: string
          status?: string
          surah_number: number
        }
        Update: {
          created_at?: string
          created_by?: string
          deadline?: string
          id?: string
          league_id?: string
          status?: string
          surah_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "league_challenges_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "friend_leagues"
            referencedColumns: ["id"]
          },
        ]
      }
      league_lesson_plans: {
        Row: {
          ayahs_per_day: number
          created_at: string
          created_by: string
          id: string
          league_id: string
          start_date: string
          surah_number: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ayahs_per_day?: number
          created_at?: string
          created_by: string
          id?: string
          league_id: string
          start_date?: string
          surah_number: number
          updated_at?: string
        }
        Update: {
          ayahs_per_day?: number
          created_at?: string
          created_by?: string
          id?: string
          league_id?: string
          start_date?: string
          surah_number?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "league_lesson_plans_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: true
            referencedRelation: "friend_leagues"
            referencedColumns: ["id"]
          },
        ]
      }
      league_members: {
        Row: {
          id: string
          joined_at: string
          league_id: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          joined_at?: string
          league_id: string
          role?: string
          user_id: string
        }
        Update: {
          id?: string
          joined_at?: string
          league_id?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "league_members_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "friend_leagues"
            referencedColumns: ["id"]
          },
        ]
      }
      league_messages: {
        Row: {
          content: string
          created_at: string
          id: string
          league_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          league_id: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          league_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "league_messages_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "friend_leagues"
            referencedColumns: ["id"]
          },
        ]
      }
      league_plan_progress: {
        Row: {
          completed_days: NonNullable<Json>
          created_at: string
          id: string
          league_id: string
          plan_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_days?: NonNullable<Json>
          created_at?: string
          id?: string
          league_id: string
          plan_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          completed_days?: NonNullable<Json>
          created_at?: string
          id?: string
          league_id?: string
          plan_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "league_plan_progress_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "friend_leagues"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "league_plan_progress_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "league_lesson_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      lesson_plans: {
        Row: {
          ayahs_per_day: number
          completed_days: NonNullable<Json>
          created_at: string
          id: string
          start_date: string
          surah_number: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ayahs_per_day?: number
          completed_days?: NonNullable<Json>
          created_at?: string
          id?: string
          start_date?: string
          surah_number: number
          updated_at?: string
          user_id: string
        }
        Update: {
          ayahs_per_day?: number
          completed_days?: NonNullable<Json>
          created_at?: string
          id?: string
          start_date?: string
          surah_number?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      memorization_progress: {
        Row: {
          ayah_number: number
          created_at: string
          id: string
          last_reviewed: string
          level: number
          next_review: string
          surah_number: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ayah_number: number
          created_at?: string
          id?: string
          last_reviewed?: string
          level?: number
          next_review?: string
          surah_number: number
          updated_at?: string
          user_id: string
        }
        Update: {
          ayah_number?: number
          created_at?: string
          id?: string
          last_reviewed?: string
          level?: number
          next_review?: string
          surah_number?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      messages: {
        Row: {
          content: string
          created_at: string
          id: string
          read: boolean
          receiver_id: string
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          read?: boolean
          receiver_id: string
          sender_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          read?: boolean
          receiver_id?: string
          sender_id?: string
        }
        Relationships: []
      }
      mushaf_annotations: {
        Row: {
          ayah: number
          created_at: string
          created_by: string | null
          height: number
          id: string
          page: number
          surah: number
          updated_at: string
          variant: string
          width: number
          x: number
          y: number
        }
        ComputedFields: never
        Insert: {
          ayah: number
          created_at?: string
          created_by?: string | null
          height: number
          id?: string
          page: number
          surah: number
          updated_at?: string
          variant: string
          width: number
          x: number
          y: number
        }
        Update: {
          ayah?: number
          created_at?: string
          created_by?: string | null
          height?: number
          id?: string
          page?: number
          surah?: number
          updated_at?: string
          variant?: string
          width?: number
          x?: number
          y?: number
        }
        Relationships: []
      }
      noorani_progress: {
        Row: {
          completed_lessons: NonNullable<Json>
          created_at: string
          review_items: NonNullable<Json>
          total_score: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_lessons?: NonNullable<Json>
          created_at?: string
          review_items?: NonNullable<Json>
          total_score?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          completed_lessons?: NonNullable<Json>
          created_at?: string
          review_items?: NonNullable<Json>
          total_score?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          arabic_font_size: number | null
          avatar_url: string | null
          ayah_bookmarks: Json | null
          background_image: string | null
          background_opacity: number | null
          bookmark_folder_items: NonNullable<Json>
          bookmark_folders: NonNullable<Json>
          color_scheme: string | null
          created_at: string
          custom_theme_colors: Json | null
          favorite_editions: Json | null
          frame_color: string | null
          frame_variant: string | null
          id: string
          invite_code: string | null
          learn_card_theme: Json | null
          level: number
          pinned_ayahs: Json | null
          reciter_id: string | null
          show_translation: boolean | null
          show_transliteration: boolean | null
          streak: number
          surah_bookmarks: NonNullable<Json>
          tajweed_color_mode: string
          tajweed_font_size: number | null
          tajweed_theme_id: string | null
          theme_mode: string | null
          translation_edition: Json | null
          updated_at: string
          use_tajweed: boolean | null
          username: string | null
          username_changes: number
          word_by_word_mode: boolean | null
          xp: number
        }
        ComputedFields: never
        Insert: {
          arabic_font_size?: number | null
          avatar_url?: string | null
          ayah_bookmarks?: Json | null
          background_image?: string | null
          background_opacity?: number | null
          bookmark_folder_items?: NonNullable<Json>
          bookmark_folders?: NonNullable<Json>
          color_scheme?: string | null
          created_at?: string
          custom_theme_colors?: Json | null
          favorite_editions?: Json | null
          frame_color?: string | null
          frame_variant?: string | null
          id: string
          invite_code?: string | null
          learn_card_theme?: Json | null
          level?: number
          pinned_ayahs?: Json | null
          reciter_id?: string | null
          show_translation?: boolean | null
          show_transliteration?: boolean | null
          streak?: number
          surah_bookmarks?: NonNullable<Json>
          tajweed_color_mode?: string
          tajweed_font_size?: number | null
          tajweed_theme_id?: string | null
          theme_mode?: string | null
          translation_edition?: Json | null
          updated_at?: string
          use_tajweed?: boolean | null
          username?: string | null
          username_changes?: number
          word_by_word_mode?: boolean | null
          xp?: number
        }
        Update: {
          arabic_font_size?: number | null
          avatar_url?: string | null
          ayah_bookmarks?: Json | null
          background_image?: string | null
          background_opacity?: number | null
          bookmark_folder_items?: NonNullable<Json>
          bookmark_folders?: NonNullable<Json>
          color_scheme?: string | null
          created_at?: string
          custom_theme_colors?: Json | null
          favorite_editions?: Json | null
          frame_color?: string | null
          frame_variant?: string | null
          id?: string
          invite_code?: string | null
          learn_card_theme?: Json | null
          level?: number
          pinned_ayahs?: Json | null
          reciter_id?: string | null
          show_translation?: boolean | null
          show_transliteration?: boolean | null
          streak?: number
          surah_bookmarks?: NonNullable<Json>
          tajweed_color_mode?: string
          tajweed_font_size?: number | null
          tajweed_theme_id?: string | null
          theme_mode?: string | null
          translation_edition?: Json | null
          updated_at?: string
          use_tajweed?: boolean | null
          username?: string | null
          username_changes?: number
          word_by_word_mode?: boolean | null
          xp?: number
        }
        Relationships: []
      }
      qaida_cell_maps: {
        Row: {
          cells: NonNullable<Json>
          created_at: string
          page: number
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          cells?: NonNullable<Json>
          created_at?: string
          page: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          cells?: NonNullable<Json>
          created_at?: string
          page?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      qaida_page_audio: {
        Row: {
          created_at: string
          page: number
          slices: NonNullable<Json>
          track: Json | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          page: number
          slices?: NonNullable<Json>
          track?: Json | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          page?: number
          slices?: NonNullable<Json>
          track?: Json | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      recitation_attempts: {
        Row: {
          ayah_number: number
          created_at: string
          flags: NonNullable<Json>
          id: string
          letter_score: number
          rule_score: number
          surah_number: number
          transcript: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ayah_number: number
          created_at?: string
          flags?: NonNullable<Json>
          id?: string
          letter_score: number
          rule_score: number
          surah_number: number
          transcript?: string | null
          user_id: string
        }
        Update: {
          ayah_number?: number
          created_at?: string
          flags?: NonNullable<Json>
          id?: string
          letter_score?: number
          rule_score?: number
          surah_number?: number
          transcript?: string | null
          user_id?: string
        }
        Relationships: []
      }
      shared_recitations: {
        Row: {
          audio_deleted_at: string | null
          audio_path: string
          ayah_timings: NonNullable<Json>
          created_at: string
          downloaded_at: string | null
          duration_seconds: number
          expires_at: string | null
          id: string
          marks: NonNullable<Json>
          surah_number: number
          target_id: string
          target_type: string
          total_ayahs: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          audio_deleted_at?: string | null
          audio_path: string
          ayah_timings?: NonNullable<Json>
          created_at?: string
          downloaded_at?: string | null
          duration_seconds?: number
          expires_at?: string | null
          id?: string
          marks?: NonNullable<Json>
          surah_number: number
          target_id: string
          target_type: string
          total_ayahs?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          audio_deleted_at?: string | null
          audio_path?: string
          ayah_timings?: NonNullable<Json>
          created_at?: string
          downloaded_at?: string | null
          duration_seconds?: number
          expires_at?: string | null
          id?: string
          marks?: NonNullable<Json>
          surah_number?: number
          target_id?: string
          target_type?: string
          total_ayahs?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_ai_keys: {
        Row: {
          created_at: string
          key_ciphertext: string
          key_hint: string | null
          model: string
          provider: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          key_ciphertext: string
          key_hint?: string | null
          model: string
          provider: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          key_ciphertext?: string
          key_hint?: string | null
          model?: string
          provider?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_follows: {
        Row: {
          created_at: string
          follower_id: string
          following_id: string
          id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          follower_id: string
          following_id: string
          id?: string
          status?: string
        }
        Update: {
          created_at?: string
          follower_id?: string
          following_id?: string
          id?: string
          status?: string
        }
        Relationships: []
      }
      user_learning_data: {
        Row: {
          achievements: NonNullable<Json>
          arabic_review_stats: NonNullable<Json>
          ayah_review_stats: NonNullable<Json>
          created_at: string
          daily_challenge: NonNullable<Json>
          daily_stats: NonNullable<Json>
          harakat_progress: NonNullable<Json>
          hisn_bookmarks: NonNullable<Json>
          id: string
          names_of_allah: NonNullable<Json>
          quran_words: NonNullable<Json>
          updated_at: string
          user_id: string
          user_stats: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          achievements?: NonNullable<Json>
          arabic_review_stats?: NonNullable<Json>
          ayah_review_stats?: NonNullable<Json>
          created_at?: string
          daily_challenge?: NonNullable<Json>
          daily_stats?: NonNullable<Json>
          harakat_progress?: NonNullable<Json>
          hisn_bookmarks?: NonNullable<Json>
          id?: string
          names_of_allah?: NonNullable<Json>
          quran_words?: NonNullable<Json>
          updated_at?: string
          user_id: string
          user_stats?: NonNullable<Json>
        }
        Update: {
          achievements?: NonNullable<Json>
          arabic_review_stats?: NonNullable<Json>
          ayah_review_stats?: NonNullable<Json>
          created_at?: string
          daily_challenge?: NonNullable<Json>
          daily_stats?: NonNullable<Json>
          harakat_progress?: NonNullable<Json>
          hisn_bookmarks?: NonNullable<Json>
          id?: string
          names_of_allah?: NonNullable<Json>
          quran_words?: NonNullable<Json>
          updated_at?: string
          user_id?: string
          user_stats?: NonNullable<Json>
        }
        Relationships: []
      }
      user_reports: {
        Row: {
          created_at: string
          details: string | null
          id: string
          reason: string
          reported_user_id: string
          reporter_id: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          details?: string | null
          id?: string
          reason: string
          reported_user_id: string
          reporter_id: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
        }
        Update: {
          created_at?: string
          details?: string | null
          id?: string
          reason?: string
          reported_user_id?: string
          reporter_id?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      weekly_xp: {
        Row: {
          created_at: string
          id: string
          updated_at: string
          user_id: string
          week_start: string
          xp: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          updated_at?: string
          user_id: string
          week_start?: string
          xp?: number
        }
        Update: {
          created_at?: string
          id?: string
          updated_at?: string
          user_id?: string
          week_start?: string
          xp?: number
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      find_league_by_invite_code: { Args: { _code: string }; Returns: string }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_league_admin_or_leader: {
        Args: { _league_id: string; _user_id: string }
        Returns: boolean
      }
      is_league_member: {
        Args: { _league_id: string; _user_id: string }
        Returns: boolean
      }
      is_username_clean: { Args: { uname: string }; Returns: boolean }
    }
    Enums: {
      app_role: "admin" | "moderator" | "user"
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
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
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "moderator", "user"],
    },
  },
} as const
