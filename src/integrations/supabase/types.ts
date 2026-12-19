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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      audit_logs: {
        Row: {
          action: string
          actor_user_id: string | null
          created_at: string
          details: NonNullable<Json>
          entity_id: string | null
          entity_type: string
          id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_user_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          entity_id?: string | null
          entity_type: string
          id?: string
        }
        Update: {
          action?: string
          actor_user_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          entity_id?: string | null
          entity_type?: string
          id?: string
        }
        Relationships: []
      }
      commissions: {
        Row: {
          amount: number
          created_at: string
          deposit_id: string | null
          id: string
          level: number
          rate: number
          referred_id: string
          referrer_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          deposit_id?: string | null
          id?: string
          level: number
          rate: number
          referred_id: string
          referrer_id: string
          status?: string
        }
        Update: {
          amount?: number
          created_at?: string
          deposit_id?: string | null
          id?: string
          level?: number
          rate?: number
          referred_id?: string
          referrer_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "commissions_deposit_id_fkey"
            columns: ["deposit_id"]
            isOneToOne: false
            referencedRelation: "deposits"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "commissions_deposit_id_fkey"
            columns: ["deposit_id"]
            isOneToOne: false
            referencedRelation: "public_deposits_feed"
            referencedColumns: ["id"]
          },
        ]
      }
      crash_bets: {
        Row: {
          amount: number
          auto_cashout: number | null
          cashed_out_at: string | null
          cashout_multiplier: number | null
          created_at: string
          id: string
          payout: number
          round_id: string
          slot: number
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          auto_cashout?: number | null
          cashed_out_at?: string | null
          cashout_multiplier?: number | null
          created_at?: string
          id?: string
          payout?: number
          round_id: string
          slot?: number
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          amount?: number
          auto_cashout?: number | null
          cashed_out_at?: string | null
          cashout_multiplier?: number | null
          created_at?: string
          id?: string
          payout?: number
          round_id?: string
          slot?: number
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "crash_bets_round_id_fkey"
            columns: ["round_id"]
            isOneToOne: false
            referencedRelation: "crash_rounds"
            referencedColumns: ["id"]
          },
        ]
      }
      crash_rounds: {
        Row: {
          betting_ends_at: string
          client_seed: string
          crash_multiplier: number
          created_at: string
          ended_at: string | null
          id: string
          nonce: number
          server_seed: string
          server_seed_hash: string
          started_at: string | null
          status: string
          updated_at: string
          crash_round_public: Json | null
        }
        ComputedFields: "crash_round_public"
        Insert: {
          betting_ends_at: string
          client_seed: string
          crash_multiplier: number
          created_at?: string
          ended_at?: string | null
          id?: string
          nonce: number
          server_seed: string
          server_seed_hash: string
          started_at?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          betting_ends_at?: string
          client_seed?: string
          crash_multiplier?: number
          created_at?: string
          ended_at?: string | null
          id?: string
          nonce?: number
          server_seed?: string
          server_seed_hash?: string
          started_at?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      crash_settings: {
        Row: {
          key: string
          label: string
          updated_at: string
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          key: string
          label: string
          updated_at?: string
          value: NonNullable<Json>
        }
        Update: {
          key?: string
          label?: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      crash_wallets: {
        Row: {
          balance: number
          created_at: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          balance?: number
          created_at?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          balance?: number
          created_at?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      daily_checkins: {
        Row: {
          amount: number
          checkin_date: string
          created_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          checkin_date?: string
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          amount?: number
          checkin_date?: string
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      daily_tasks: {
        Row: {
          amount_earned: number
          completed_at: string
          id: string
          plan_name: string
          task_date: string
          task_number: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_earned?: number
          completed_at?: string
          id?: string
          plan_name?: string
          task_date?: string
          task_number: number
          user_id: string
        }
        Update: {
          amount_earned?: number
          completed_at?: string
          id?: string
          plan_name?: string
          task_date?: string
          task_number?: number
          user_id?: string
        }
        Relationships: []
      }
      deposits: {
        Row: {
          amount: number
          country_code: string | null
          created_at: string
          failure_reason: string | null
          fee: number | null
          id: string
          is_first_deposit: boolean | null
          last_checked_at: string | null
          method: string | null
          operator_code: string | null
          pawapay_deposit_id: string | null
          payment_provider: string
          phone_number: string
          provider_reference: string | null
          reference: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          country_code?: string | null
          created_at?: string
          failure_reason?: string | null
          fee?: number | null
          id?: string
          is_first_deposit?: boolean | null
          last_checked_at?: string | null
          method?: string | null
          operator_code?: string | null
          pawapay_deposit_id?: string | null
          payment_provider?: string
          phone_number: string
          provider_reference?: string | null
          reference?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          amount?: number
          country_code?: string | null
          created_at?: string
          failure_reason?: string | null
          fee?: number | null
          id?: string
          is_first_deposit?: boolean | null
          last_checked_at?: string | null
          method?: string | null
          operator_code?: string | null
          pawapay_deposit_id?: string | null
          payment_provider?: string
          phone_number?: string
          provider_reference?: string | null
          reference?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      gift_code_redemptions: {
        Row: {
          amount: number
          created_at: string
          gift_code_id: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          gift_code_id: string
          id?: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          gift_code_id?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "gift_code_redemptions_gift_code_id_fkey"
            columns: ["gift_code_id"]
            isOneToOne: false
            referencedRelation: "gift_codes"
            referencedColumns: ["id"]
          },
        ]
      }
      gift_codes: {
        Row: {
          code: string
          code_date: string
          created_at: string
          id: string
          max_amount: number
          max_uses: number
          min_amount: number
        }
        ComputedFields: never
        Insert: {
          code: string
          code_date: string
          created_at?: string
          id?: string
          max_amount?: number
          max_uses?: number
          min_amount?: number
        }
        Update: {
          code?: string
          code_date?: string
          created_at?: string
          id?: string
          max_amount?: number
          max_uses?: number
          min_amount?: number
        }
        Relationships: []
      }
      investment_plans: {
        Row: {
          atomic_number: number
          color: string | null
          commission_per_task: number
          created_at: string
          daily_return_rate: number
          description: string | null
          duration_days: number
          element: string
          id: string
          is_active: boolean | null
          is_one_time: boolean
          min_amount: number
          name: string
          symbol: string
          tasks_per_day: number
        }
        ComputedFields: never
        Insert: {
          atomic_number: number
          color?: string | null
          commission_per_task?: number
          created_at?: string
          daily_return_rate: number
          description?: string | null
          duration_days?: number
          element: string
          id?: string
          is_active?: boolean | null
          is_one_time?: boolean
          min_amount: number
          name: string
          symbol: string
          tasks_per_day?: number
        }
        Update: {
          atomic_number?: number
          color?: string | null
          commission_per_task?: number
          created_at?: string
          daily_return_rate?: number
          description?: string | null
          duration_days?: number
          element?: string
          id?: string
          is_active?: boolean | null
          is_one_time?: boolean
          min_amount?: number
          name?: string
          symbol?: string
          tasks_per_day?: number
        }
        Relationships: []
      }
      investments: {
        Row: {
          amount: number
          created_at: string
          daily_return: number
          days_completed: number | null
          duration_days: number
          end_date: string | null
          id: string
          last_credit_at: string | null
          plan_id: string
          start_date: string | null
          status: string
          total_return: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          daily_return: number
          days_completed?: number | null
          duration_days: number
          end_date?: string | null
          id?: string
          last_credit_at?: string | null
          plan_id: string
          start_date?: string | null
          status?: string
          total_return?: number | null
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          daily_return?: number
          days_completed?: number | null
          duration_days?: number
          end_date?: string | null
          id?: string
          last_credit_at?: string | null
          plan_id?: string
          start_date?: string | null
          status?: string
          total_return?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "investments_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "investment_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      news_articles: {
        Row: {
          body: string
          category: string
          cover_image: string | null
          created_at: string
          excerpt: string | null
          id: string
          is_active: boolean
          order_index: number
          read_seconds: number
          reward: number
          title: string
        }
        ComputedFields: never
        Insert: {
          body: string
          category?: string
          cover_image?: string | null
          created_at?: string
          excerpt?: string | null
          id?: string
          is_active?: boolean
          order_index?: number
          read_seconds?: number
          reward?: number
          title: string
        }
        Update: {
          body?: string
          category?: string
          cover_image?: string | null
          created_at?: string
          excerpt?: string | null
          id?: string
          is_active?: boolean
          order_index?: number
          read_seconds?: number
          reward?: number
          title?: string
        }
        Relationships: []
      }
      news_reads: {
        Row: {
          article_id: string
          created_at: string
          id: string
          reward: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          article_id: string
          created_at?: string
          id?: string
          reward?: number
          user_id: string
        }
        Update: {
          article_id?: string
          created_at?: string
          id?: string
          reward?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "news_reads_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: false
            referencedRelation: "news_articles"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_settings: {
        Row: {
          created_at: string
          key: string
          label: string
          updated_at: string
          updated_by: string | null
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          key: string
          label: string
          updated_at?: string
          updated_by?: string | null
          value: NonNullable<Json>
        }
        Update: {
          created_at?: string
          key?: string
          label?: string
          updated_at?: string
          updated_by?: string | null
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          balance: number
          country_code: string | null
          created_at: string
          deposit_balance: number
          full_name: string | null
          gift_balance: number
          id: string
          is_vip: boolean | null
          last_checkin_date: string | null
          phone_number: string
          referral_code: string | null
          referred_by: string | null
          signup_bonus_credited: boolean | null
          signup_bonus_granted: boolean | null
          total_deposits: number | null
          total_earned: number
          total_invested: number
          updated_at: string
          user_id: string
          vip_level: number | null
          withdrawable_balance: number
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          balance?: number
          country_code?: string | null
          created_at?: string
          deposit_balance?: number
          full_name?: string | null
          gift_balance?: number
          id?: string
          is_vip?: boolean | null
          last_checkin_date?: string | null
          phone_number: string
          referral_code?: string | null
          referred_by?: string | null
          signup_bonus_credited?: boolean | null
          signup_bonus_granted?: boolean | null
          total_deposits?: number | null
          total_earned?: number
          total_invested?: number
          updated_at?: string
          user_id: string
          vip_level?: number | null
          withdrawable_balance?: number
        }
        Update: {
          avatar_url?: string | null
          balance?: number
          country_code?: string | null
          created_at?: string
          deposit_balance?: number
          full_name?: string | null
          gift_balance?: number
          id?: string
          is_vip?: boolean | null
          last_checkin_date?: string | null
          phone_number?: string
          referral_code?: string | null
          referred_by?: string | null
          signup_bonus_credited?: boolean | null
          signup_bonus_granted?: boolean | null
          total_deposits?: number | null
          total_earned?: number
          total_invested?: number
          updated_at?: string
          user_id?: string
          vip_level?: number | null
          withdrawable_balance?: number
        }
        Relationships: [
          {
            foreignKeyName: "profiles_referred_by_fkey"
            columns: ["referred_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profiles_referred_by_fkey"
            columns: ["referred_by"]
            isOneToOne: false
            referencedRelation: "team_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      quiz_attempts: {
        Row: {
          attempt_date: string
          correct_count: number
          created_at: string
          id: string
          reward: number
          total_count: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attempt_date?: string
          correct_count?: number
          created_at?: string
          id?: string
          reward?: number
          total_count?: number
          user_id: string
        }
        Update: {
          attempt_date?: string
          correct_count?: number
          created_at?: string
          id?: string
          reward?: number
          total_count?: number
          user_id?: string
        }
        Relationships: []
      }
      quiz_questions: {
        Row: {
          correct_index: number
          created_at: string
          id: string
          is_active: boolean
          options: NonNullable<Json>
          order_index: number
          question: string
        }
        ComputedFields: never
        Insert: {
          correct_index: number
          created_at?: string
          id?: string
          is_active?: boolean
          options: NonNullable<Json>
          order_index?: number
          question: string
        }
        Update: {
          correct_index?: number
          created_at?: string
          id?: string
          is_active?: boolean
          options?: NonNullable<Json>
          order_index?: number
          question?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      webhook_events: {
        Row: {
          created_at: string
          event_id: string
          event_type: string
          id: string
          processed: boolean | null
          provider: string | null
          raw_payload: Json | null
          transaction_reference: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_id: string
          event_type: string
          id?: string
          processed?: boolean | null
          provider?: string | null
          raw_payload?: Json | null
          transaction_reference?: string | null
        }
        Update: {
          created_at?: string
          event_id?: string
          event_type?: string
          id?: string
          processed?: boolean | null
          provider?: string | null
          raw_payload?: Json | null
          transaction_reference?: string | null
        }
        Relationships: []
      }
      withdrawals: {
        Row: {
          amount: number
          beneficiary_name: string
          country_code: string | null
          created_at: string
          failure_reason: string | null
          fee: number | null
          id: string
          last_checked_at: string | null
          method: string | null
          net_amount: number | null
          operator_code: string | null
          pawapay_payout_id: string | null
          saspay_fee_estimate: number | null
          saspay_recipient_estimate: number | null
          payment_provider: string
          phone_number: string
          provider_reference: string | null
          reference: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          beneficiary_name: string
          country_code?: string | null
          created_at?: string
          failure_reason?: string | null
          fee?: number | null
          id?: string
          last_checked_at?: string | null
          method?: string | null
          net_amount?: number | null
          operator_code?: string | null
          pawapay_payout_id?: string | null
          saspay_fee_estimate?: number | null
          saspay_recipient_estimate?: number | null
          payment_provider?: string
          phone_number: string
          provider_reference?: string | null
          reference?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          amount?: number
          beneficiary_name?: string
          country_code?: string | null
          created_at?: string
          failure_reason?: string | null
          fee?: number | null
          id?: string
          last_checked_at?: string | null
          method?: string | null
          net_amount?: number | null
          operator_code?: string | null
          pawapay_payout_id?: string | null
          saspay_fee_estimate?: number | null
          saspay_recipient_estimate?: number | null
          payment_provider?: string
          phone_number?: string
          provider_reference?: string | null
          reference?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      investment_plans_listing: {
        Row: {
          atomic_number: number | null
          color: string | null
          element: string | null
          id: string | null
          is_active: boolean | null
          min_amount: number | null
          name: string | null
          symbol: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      public_deposits_feed: {
        Row: {
          amount: number | null
          created_at: string | null
          id: string | null
          masked_phone: string | null
        }
        ComputedFields: never
        Insert: {
          amount?: number | null
          created_at?: string | null
          id?: string | null
          masked_phone?: never
        }
        Update: {
          amount?: number | null
          created_at?: string | null
          id?: string | null
          masked_phone?: never
        }
        Relationships: []
      }
      public_withdrawals_feed: {
        Row: {
          amount: number | null
          created_at: string | null
          id: string | null
          masked_phone: string | null
        }
        ComputedFields: never
        Insert: {
          amount?: number | null
          created_at?: string | null
          id?: string | null
          masked_phone?: never
        }
        Update: {
          amount?: number | null
          created_at?: string | null
          id?: string | null
          masked_phone?: never
        }
        Relationships: []
      }
      team_profiles: {
        Row: {
          created_at: string | null
          full_name: string | null
          id: string | null
          masked_phone: string | null
          referred_by: string | null
          total_invested: number | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          full_name?: string | null
          id?: string | null
          masked_phone?: never
          referred_by?: string | null
          total_invested?: number | null
          user_id?: string | null
        }
        Update: {
          created_at?: string | null
          full_name?: string | null
          id?: string | null
          masked_phone?: never
          referred_by?: string | null
          total_invested?: number | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_referred_by_fkey"
            columns: ["referred_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profiles_referred_by_fkey"
            columns: ["referred_by"]
            isOneToOne: false
            referencedRelation: "team_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      admin_bulk_delete_manual_credited_users: {
        Args: Record<PropertyKey, never>
        Returns: {
          deleted_name: string
          deleted_phone: string
          deleted_user_id: string
        }[]
      }
      admin_credit_user: {
        Args: { p_amount: number; p_reason?: string; p_user_id: string }
        Returns: undefined
      }
      admin_credit_user_with_options: {
        Args: {
          p_amount: number
          p_reason?: string
          p_user_id: string
          p_withdrawable?: boolean
        }
        Returns: undefined
      }
      admin_manual_deposit: {
        Args: { p_amount: number; p_reason?: string; p_user_id: string }
        Returns: string
      }
      admin_today_gift_code: { Args: Record<PropertyKey, never>; Returns: Json }
      claim_news_reward: { Args: { p_article_id: string }; Returns: Json }
      collect_machine: {
        Args: { p_investment_id: string; p_machine_number: number }
        Returns: Json
      }
      crash_cashout: { Args: { p_slot: number }; Returns: Json }
      crash_engine_tick: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      crash_history: {
        Args: { p_limit?: number }
        Returns: {
          client_seed: string
          crash_multiplier: number
          ended_at: string
          nonce: number
          server_seed: string
          server_seed_hash: string
        }[]
      }
      crash_multiplier_at: {
        Args: { p_at: string; p_started_at: string }
        Returns: number
      }
      crash_place_bet: {
        Args: { p_amount: number; p_auto_cashout: number; p_slot: number }
        Returns: Json
      }
      crash_point: {
        Args: { p_client_seed: string; p_nonce: number; p_server_seed: string }
        Returns: number
      }
      crash_round_activity: {
        Args: { p_round_id: string }
        Returns: {
          amount: number
          cashout_multiplier: number
          player: string
          status: string
        }[]
      }
      crash_round_duration_ms: { Args: { p_crash: number }; Returns: number }
      crash_round_public: {
        Args: {
          p_round: Omit<
            Database["public"]["Tables"]["crash_rounds"]["Row"],
            Database["public"]["Tables"]["crash_rounds"]["ComputedFields"]
          >
        }
        Returns: Json
      }
      crash_setting_bool: {
        Args: { p_default: boolean; p_key: string }
        Returns: boolean
      }
      crash_setting_num: {
        Args: { p_default: number; p_key: string }
        Returns: number
      }
      crash_settle_round: { Args: { p_round_id: string }; Returns: undefined }
      crash_tick: { Args: Record<PropertyKey, never>; Returns: Json }
      crash_wallet: { Args: Record<PropertyKey, never>; Returns: number }
      credit_daily_return: {
        Args: { p_amount: number; p_user_id: string }
        Returns: undefined
      }
      credit_deposit: {
        Args: { p_amount: number; p_user_id: string }
        Returns: undefined
      }
      daily_checkin: { Args: Record<PropertyKey, never>; Returns: Json }
      ensure_today_gift_code: {
        Args: Record<PropertyKey, never>
        Returns: {
          code: string
          code_date: string
          created_at: string
          id: string
          max_amount: number
          max_uses: number
          min_amount: number
        }
        SetofOptions: {
          from: "*"
          to: "gift_codes"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      generate_referral_code: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      get_active_referrals_count: {
        Args: { p_profile_id: string }
        Returns: number
      }
      get_balance_without_commissions: {
        Args: { p_user_id: string }
        Returns: number
      }
      get_credit_score: { Args: { p_user_id: string }; Returns: number }
      get_direct_referrals_count: {
        Args: { p_viewer_user_id: string }
        Returns: number
      }
      get_investment_plans_listing: {
        Args: Record<PropertyKey, never>
        Returns: {
          atomic_number: number
          color: string
          element: string
          id: string
          is_active: boolean
          min_amount: number
          name: string
          symbol: string
        }[]
      }
      get_quiz_questions: {
        Args: Record<PropertyKey, never>
        Returns: {
          id: string
          options: Json
          order_index: number
          question: string
        }[]
      }
      get_referral_team: {
        Args: { p_viewer_user_id: string }
        Returns: {
          full_name: string
          id: string
          level: number
          phone_masked: string
          status: string
          total_invested: number
        }[]
      }
      get_referrer_id_by_code: {
        Args: { p_referral_code: string }
        Returns: string
      }
      get_visible_referral_ids: {
        Args: { viewer_user_id: string }
        Returns: string[]
      }
      get_withdrawable_amount: { Args: { p_user_id: string }; Returns: number }
      get_withdrawable_amount_base: {
        Args: { p_user_id: string }
        Returns: number
      }
      gift_remaining_after_event: {
        Args: { p_amount: number; p_is_gift: boolean; p_remaining: number }
        Returns: number
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      process_referral_commissions: {
        Args: { p_amount: number; p_deposit_id: string; p_user_id: string }
        Returns: undefined
      }
      purchase_investment: { Args: { p_plan_id: string }; Returns: string }
      redeem_gift_code: { Args: { p_code: string }; Returns: Json }
      refund_withdrawal: {
        Args: { p_withdrawal_id: string }
        Returns: undefined
      }
      registration_phone_is_valid: {
        Args: { p_country: string; p_national: string }
        Returns: boolean
      }
      request_withdrawal: {
        Args: {
          p_amount: number
          p_beneficiary_name: string
          p_country_code: string
          p_fee: number
          p_net_amount: number
          p_operator_code: string
          p_phone_number: string
        }
        Returns: string
      }
      settle_provider_payment: {
        Args: {
          p_id: string
          p_kind: string
          p_provider: string
          p_status: string
        }
        Returns: boolean
      }
      submit_quiz: { Args: { p_answers: Json }; Returns: Json }
      withdrawal_maintenance_active: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
    }
    Enums: {
      app_role: "admin" | "user" | "promoter"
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
      app_role: ["admin", "user", "promoter"],
    },
  },
} as const
