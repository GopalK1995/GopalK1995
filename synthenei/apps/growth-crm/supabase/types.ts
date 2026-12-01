// Generated from the live Supabase project "Lawsome" (evybdanqxgkjoybrvzru) via generate_typescript_types.
// Do not edit by hand; regenerate after each migration.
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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      accounts: {
        Row: {
          address_line: string | null
          city: string | null
          clerks_count: number | null
          court_focus: string[]
          created_at: string
          current_tools: string | null
          custom: Json
          customer_status: Database["public"]["Enums"]["customer_status"]
          deleted_at: string | null
          district: string | null
          external_data: Json
          external_ids: Json
          id: string
          is_synthetic: boolean
          lawyers_count: number | null
          name: string
          owner_id: string | null
          practice_areas: string[]
          sites: Json
          sites_count: number | null
          size_band: string | null
          state: string
          tenant_id: string
          updated_at: string
          version: number
          website: string | null
          workspace_id: string
        }
        Insert: {
          address_line?: string | null
          city?: string | null
          clerks_count?: number | null
          court_focus?: string[]
          created_at?: string
          current_tools?: string | null
          custom?: Json
          customer_status?: Database["public"]["Enums"]["customer_status"]
          deleted_at?: string | null
          district?: string | null
          external_data?: Json
          external_ids?: Json
          id?: string
          is_synthetic?: boolean
          lawyers_count?: number | null
          name: string
          owner_id?: string | null
          practice_areas?: string[]
          sites?: Json
          sites_count?: number | null
          size_band?: string | null
          state?: string
          tenant_id: string
          updated_at?: string
          version?: number
          website?: string | null
          workspace_id: string
        }
        Update: {
          address_line?: string | null
          city?: string | null
          clerks_count?: number | null
          court_focus?: string[]
          created_at?: string
          current_tools?: string | null
          custom?: Json
          customer_status?: Database["public"]["Enums"]["customer_status"]
          deleted_at?: string | null
          district?: string | null
          external_data?: Json
          external_ids?: Json
          id?: string
          is_synthetic?: boolean
          lawyers_count?: number | null
          name?: string
          owner_id?: string | null
          practice_areas?: string[]
          sites?: Json
          sites_count?: number | null
          size_band?: string | null
          state?: string
          tenant_id?: string
          updated_at?: string
          version?: number
          website?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "accounts_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "accounts_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "accounts_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      activities: {
        Row: {
          account_id: string | null
          body: string | null
          contact_id: string | null
          created_at: string
          deal_id: string | null
          direction: Database["public"]["Enums"]["msg_direction"] | null
          done_at: string | null
          duration_mins: number | null
          id: string
          kind: Database["public"]["Enums"]["activity_kind"]
          lead_id: string | null
          meeting_type: string | null
          outcome: string | null
          owner_id: string | null
          scheduled_at: string | null
          source: string
          subject: string | null
          tenant_id: string
          workspace_id: string
        }
        Insert: {
          account_id?: string | null
          body?: string | null
          contact_id?: string | null
          created_at?: string
          deal_id?: string | null
          direction?: Database["public"]["Enums"]["msg_direction"] | null
          done_at?: string | null
          duration_mins?: number | null
          id?: string
          kind: Database["public"]["Enums"]["activity_kind"]
          lead_id?: string | null
          meeting_type?: string | null
          outcome?: string | null
          owner_id?: string | null
          scheduled_at?: string | null
          source?: string
          subject?: string | null
          tenant_id: string
          workspace_id: string
        }
        Update: {
          account_id?: string | null
          body?: string | null
          contact_id?: string | null
          created_at?: string
          deal_id?: string | null
          direction?: Database["public"]["Enums"]["msg_direction"] | null
          done_at?: string | null
          duration_mins?: number | null
          id?: string
          kind?: Database["public"]["Enums"]["activity_kind"]
          lead_id?: string | null
          meeting_type?: string | null
          outcome?: string | null
          owner_id?: string | null
          scheduled_at?: string | null
          source?: string
          subject?: string | null
          tenant_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "activities_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activities_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "v_crm_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activities_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activities_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "v_contacts_masked"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activities_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "deals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activities_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "v_crm_deals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activities_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "v_crm_leads"
            referencedColumns: ["deal_id"]
          },
          {
            foreignKeyName: "activities_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activities_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "v_crm_leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activities_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "v_leads_masked"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activities_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activities_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activities_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      ad_accounts: {
        Row: {
          created_at: string
          currency: string
          external_id: string
          id: string
          integration_id: string | null
          name: string | null
          platform: string
          tenant_id: string
          timezone: string
          updated_at: string
          workspace_id: string
        }
        Insert: {
          created_at?: string
          currency?: string
          external_id: string
          id?: string
          integration_id?: string | null
          name?: string | null
          platform: string
          tenant_id: string
          timezone?: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          currency?: string
          external_id?: string
          id?: string
          integration_id?: string | null
          name?: string | null
          platform?: string
          tenant_id?: string
          timezone?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ad_accounts_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "integrations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ad_accounts_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ad_accounts_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_runs: {
        Row: {
          agent_id: string
          cost_micro_usd: number
          created_at: string
          error: string | null
          event_id: number | null
          finished_at: string | null
          id: string
          started_at: string | null
          status: string
          steps: Json
          tenant_id: string
          tokens_in: number
          tokens_out: number
          trigger_id: string | null
          workspace_id: string
        }
        Insert: {
          agent_id: string
          cost_micro_usd?: number
          created_at?: string
          error?: string | null
          event_id?: number | null
          finished_at?: string | null
          id?: string
          started_at?: string | null
          status?: string
          steps?: Json
          tenant_id: string
          tokens_in?: number
          tokens_out?: number
          trigger_id?: string | null
          workspace_id: string
        }
        Update: {
          agent_id?: string
          cost_micro_usd?: number
          created_at?: string
          error?: string | null
          event_id?: number | null
          finished_at?: string | null
          id?: string
          started_at?: string | null
          status?: string
          steps?: Json
          tenant_id?: string
          tokens_in?: number
          tokens_out?: number
          trigger_id?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "agent_runs_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_runs_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_runs_trigger_id_fkey"
            columns: ["trigger_id"]
            isOneToOne: false
            referencedRelation: "agent_triggers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_runs_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_triggers: {
        Row: {
          agent_id: string
          created_at: string
          cron: string | null
          enabled: boolean
          event_types: string[]
          filter: Json
          id: string
          kind: string
          tenant_id: string
          webhook_secret_id: string | null
          workspace_id: string
        }
        Insert: {
          agent_id: string
          created_at?: string
          cron?: string | null
          enabled?: boolean
          event_types?: string[]
          filter?: Json
          id?: string
          kind: string
          tenant_id: string
          webhook_secret_id?: string | null
          workspace_id: string
        }
        Update: {
          agent_id?: string
          created_at?: string
          cron?: string | null
          enabled?: boolean
          event_types?: string[]
          filter?: Json
          id?: string
          kind?: string
          tenant_id?: string
          webhook_secret_id?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "agent_triggers_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_triggers_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_triggers_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      agents: {
        Row: {
          bot_user_id: string
          created_at: string
          created_by: string | null
          enabled: boolean
          id: string
          instructions: string
          model: string | null
          name: string
          provider: string
          role_id: string
          tenant_id: string
          tools: string[]
          updated_at: string
          version: number
          workspace_id: string
        }
        Insert: {
          bot_user_id: string
          created_at?: string
          created_by?: string | null
          enabled?: boolean
          id?: string
          instructions?: string
          model?: string | null
          name: string
          provider?: string
          role_id: string
          tenant_id: string
          tools?: string[]
          updated_at?: string
          version?: number
          workspace_id: string
        }
        Update: {
          bot_user_id?: string
          created_at?: string
          created_by?: string | null
          enabled?: boolean
          id?: string
          instructions?: string
          model?: string | null
          name?: string
          provider?: string
          role_id?: string
          tenant_id?: string
          tools?: string[]
          updated_at?: string
          version?: number
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "agents_bot_user_id_fkey"
            columns: ["bot_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agents_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agents_role_id_fkey"
            columns: ["role_id"]
            isOneToOne: false
            referencedRelation: "roles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agents_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agents_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_audit: {
        Row: {
          ai_insight_id: string | null
          at: string
          feature: string
          id: string
          model: string
          output_excerpt: string | null
          principal_id: string | null
          principal_kind: string
          prompt_redacted: string | null
          source_refs: Json
          tenant_id: string
          tool_calls: Json
          workspace_id: string
        }
        Insert: {
          ai_insight_id?: string | null
          at?: string
          feature: string
          id?: string
          model: string
          output_excerpt?: string | null
          principal_id?: string | null
          principal_kind: string
          prompt_redacted?: string | null
          source_refs?: Json
          tenant_id: string
          tool_calls?: Json
          workspace_id: string
        }
        Update: {
          ai_insight_id?: string | null
          at?: string
          feature?: string
          id?: string
          model?: string
          output_excerpt?: string | null
          principal_id?: string | null
          principal_kind?: string
          prompt_redacted?: string | null
          source_refs?: Json
          tenant_id?: string
          tool_calls?: Json
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_audit_ai_insight_id_fkey"
            columns: ["ai_insight_id"]
            isOneToOne: false
            referencedRelation: "ai_insights"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_audit_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_audit_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_insights: {
        Row: {
          campaign_id: string | null
          conversation_id: string | null
          created_at: string
          deal_id: string | null
          decided_at: string | null
          feature: Database["public"]["Enums"]["ai_feature"]
          feedback: string | null
          id: string
          input_summary: string | null
          lead_id: string | null
          model: string | null
          output: string
          output_json: Json | null
          source_refs: Json
          status: Database["public"]["Enums"]["ai_status"]
          tenant_id: string
          user_id: string | null
          workspace_id: string
        }
        Insert: {
          campaign_id?: string | null
          conversation_id?: string | null
          created_at?: string
          deal_id?: string | null
          decided_at?: string | null
          feature: Database["public"]["Enums"]["ai_feature"]
          feedback?: string | null
          id?: string
          input_summary?: string | null
          lead_id?: string | null
          model?: string | null
          output: string
          output_json?: Json | null
          source_refs?: Json
          status?: Database["public"]["Enums"]["ai_status"]
          tenant_id: string
          user_id?: string | null
          workspace_id: string
        }
        Update: {
          campaign_id?: string | null
          conversation_id?: string | null
          created_at?: string
          deal_id?: string | null
          decided_at?: string | null
          feature?: Database["public"]["Enums"]["ai_feature"]
          feedback?: string | null
          id?: string
          input_summary?: string | null
          lead_id?: string | null
          model?: string | null
          output?: string
          output_json?: Json | null
          source_refs?: Json
          status?: Database["public"]["Enums"]["ai_status"]
          tenant_id?: string
          user_id?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_insights_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_insights_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "v_campaign_perf"
            referencedColumns: ["campaign_id"]
          },
          {
            foreignKeyName: "ai_insights_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "v_campaign_reach_profile"
            referencedColumns: ["campaign_id"]
          },
          {
            foreignKeyName: "ai_insights_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "v_crm_campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_insights_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_insights_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "v_conversations_masked"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_insights_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "deals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_insights_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "v_crm_deals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_insights_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "v_crm_leads"
            referencedColumns: ["deal_id"]
          },
          {
            foreignKeyName: "ai_insights_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_insights_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "v_crm_leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_insights_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "v_leads_masked"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_insights_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_insights_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_insights_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_policies: {
        Row: {
          created_at: string
          features: Json
          monthly_call_cap: number | null
          monthly_token_cap: number | null
          per_user_daily_cap: number | null
          pii_redaction: boolean
          store_prompts: string
          tenant_id: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          created_at?: string
          features?: Json
          monthly_call_cap?: number | null
          monthly_token_cap?: number | null
          per_user_daily_cap?: number | null
          pii_redaction?: boolean
          store_prompts?: string
          tenant_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          features?: Json
          monthly_call_cap?: number | null
          monthly_token_cap?: number | null
          per_user_daily_cap?: number | null
          pii_redaction?: boolean
          store_prompts?: string
          tenant_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ai_policies_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: true
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_policies_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_providers: {
        Row: {
          allowed_models: string[]
          created_at: string
          default_model: string | null
          enabled: boolean
          has_secret: boolean | null
          id: string
          provider: string
          secret_id: string | null
          tenant_id: string
          updated_at: string
        }
        Insert: {
          allowed_models?: string[]
          created_at?: string
          default_model?: string | null
          enabled?: boolean
          has_secret?: boolean | null
          id?: string
          provider: string
          secret_id?: string | null
          tenant_id: string
          updated_at?: string
        }
        Update: {
          allowed_models?: string[]
          created_at?: string
          default_model?: string | null
          enabled?: boolean
          has_secret?: boolean | null
          id?: string
          provider?: string
          secret_id?: string | null
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_providers_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_usage: {
        Row: {
          at: string
          cost_micro_usd: number
          feature: string
          id: number
          input_tokens: number
          latency_ms: number | null
          model: string
          output_tokens: number
          principal_id: string | null
          principal_kind: string
          provider: string
          status: string
          tenant_id: string
          workspace_id: string
        }
        Insert: {
          at?: string
          cost_micro_usd?: number
          feature: string
          id?: never
          input_tokens?: number
          latency_ms?: number | null
          model: string
          output_tokens?: number
          principal_id?: string | null
          principal_kind: string
          provider: string
          status?: string
          tenant_id: string
          workspace_id: string
        }
        Update: {
          at?: string
          cost_micro_usd?: number
          feature?: string
          id?: never
          input_tokens?: number
          latency_ms?: number | null
          model?: string
          output_tokens?: number
          principal_id?: string | null
          principal_kind?: string
          provider?: string
          status?: string
          tenant_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_usage_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_usage_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_usage_default: {
        Row: {
          at: string
          cost_micro_usd: number
          feature: string
          id: number
          input_tokens: number
          latency_ms: number | null
          model: string
          output_tokens: number
          principal_id: string | null
          principal_kind: string
          provider: string
          status: string
          tenant_id: string
          workspace_id: string
        }
        Insert: {
          at?: string
          cost_micro_usd?: number
          feature: string
          id?: never
          input_tokens?: number
          latency_ms?: number | null
          model: string
          output_tokens?: number
          principal_id?: string | null
          principal_kind: string
          provider: string
          status?: string
          tenant_id: string
          workspace_id: string
        }
        Update: {
          at?: string
          cost_micro_usd?: number
          feature?: string
          id?: never
          input_tokens?: number
          latency_ms?: number | null
          model?: string
          output_tokens?: number
          principal_id?: string | null
          principal_kind?: string
          provider?: string
          status?: string
          tenant_id?: string
          workspace_id?: string
        }
        Relationships: []
      }
      ai_usage_p202610: {
        Row: {
          at: string
          cost_micro_usd: number
          feature: string
          id: number
          input_tokens: number
          latency_ms: number | null
          model: string
          output_tokens: number
          principal_id: string | null
          principal_kind: string
          provider: string
          status: string
          tenant_id: string
          workspace_id: string
        }
        Insert: {
          at?: string
          cost_micro_usd?: number
          feature: string
          id?: never
          input_tokens?: number
          latency_ms?: number | null
          model: string
          output_tokens?: number
          principal_id?: string | null
          principal_kind: string
          provider: string
          status?: string
          tenant_id: string
          workspace_id: string
        }
        Update: {
          at?: string
          cost_micro_usd?: number
          feature?: string
          id?: never
          input_tokens?: number
          latency_ms?: number | null
          model?: string
          output_tokens?: number
          principal_id?: string | null
          principal_kind?: string
          provider?: string
          status?: string
          tenant_id?: string
          workspace_id?: string
        }
        Relationships: []
      }
      ai_usage_p202611: {
        Row: {
          at: string
          cost_micro_usd: number
          feature: string
          id: number
          input_tokens: number
          latency_ms: number | null
          model: string
          output_tokens: number
          principal_id: string | null
          principal_kind: string
          provider: string
          status: string
          tenant_id: string
          workspace_id: string
        }
        Insert: {
          at?: string
          cost_micro_usd?: number
          feature: string
          id?: never
          input_tokens?: number
          latency_ms?: number | null
          model: string
          output_tokens?: number
          principal_id?: string | null
          principal_kind: string
          provider: string
          status?: string
          tenant_id: string
          workspace_id: string
        }
        Update: {
          at?: string
          cost_micro_usd?: number
          feature?: string
          id?: never
          input_tokens?: number
          latency_ms?: number | null
          model?: string
          output_tokens?: number
          principal_id?: string | null
          principal_kind?: string
          provider?: string
          status?: string
          tenant_id?: string
          workspace_id?: string
        }
        Relationships: []
      }
      ai_usage_p202612: {
        Row: {
          at: string
          cost_micro_usd: number
          feature: string
          id: number
          input_tokens: number
          latency_ms: number | null
          model: string
          output_tokens: number
          principal_id: string | null
          principal_kind: string
          provider: string
          status: string
          tenant_id: string
          workspace_id: string
        }
        Insert: {
          at?: string
          cost_micro_usd?: number
          feature: string
          id?: never
          input_tokens?: number
          latency_ms?: number | null
          model: string
          output_tokens?: number
          principal_id?: string | null
          principal_kind: string
          provider: string
          status?: string
          tenant_id: string
          workspace_id: string
        }
        Update: {
          at?: string
          cost_micro_usd?: number
          feature?: string
          id?: never
          input_tokens?: number
          latency_ms?: number | null
          model?: string
          output_tokens?: number
          principal_id?: string | null
          principal_kind?: string
          provider?: string
          status?: string
          tenant_id?: string
          workspace_id?: string
        }
        Relationships: []
      }
      ai_usage_p202701: {
        Row: {
          at: string
          cost_micro_usd: number
          feature: string
          id: number
          input_tokens: number
          latency_ms: number | null
          model: string
          output_tokens: number
          principal_id: string | null
          principal_kind: string
          provider: string
          status: string
          tenant_id: string
          workspace_id: string
        }
        Insert: {
          at?: string
          cost_micro_usd?: number
          feature: string
          id?: never
          input_tokens?: number
          latency_ms?: number | null
          model: string
          output_tokens?: number
          principal_id?: string | null
          principal_kind: string
          provider: string
          status?: string
          tenant_id: string
          workspace_id: string
        }
        Update: {
          at?: string
          cost_micro_usd?: number
          feature?: string
          id?: never
          input_tokens?: number
          latency_ms?: number | null
          model?: string
          output_tokens?: number
          principal_id?: string | null
          principal_kind?: string
          provider?: string
          status?: string
          tenant_id?: string
          workspace_id?: string
        }
        Relationships: []
      }
      ai_usage_p202702: {
        Row: {
          at: string
          cost_micro_usd: number
          feature: string
          id: number
          input_tokens: number
          latency_ms: number | null
          model: string
          output_tokens: number
          principal_id: string | null
          principal_kind: string
          provider: string
          status: string
          tenant_id: string
          workspace_id: string
        }
        Insert: {
          at?: string
          cost_micro_usd?: number
          feature: string
          id?: never
          input_tokens?: number
          latency_ms?: number | null
          model: string
          output_tokens?: number
          principal_id?: string | null
          principal_kind: string
          provider: string
          status?: string
          tenant_id: string
          workspace_id: string
        }
        Update: {
          at?: string
          cost_micro_usd?: number
          feature?: string
          id?: never
          input_tokens?: number
          latency_ms?: number | null
          model?: string
          output_tokens?: number
          principal_id?: string | null
          principal_kind?: string
          provider?: string
          status?: string
          tenant_id?: string
          workspace_id?: string
        }
        Relationships: []
      }
      ai_usage_p202703: {
        Row: {
          at: string
          cost_micro_usd: number
          feature: string
          id: number
          input_tokens: number
          latency_ms: number | null
          model: string
          output_tokens: number
          principal_id: string | null
          principal_kind: string
          provider: string
          status: string
          tenant_id: string
          workspace_id: string
        }
        Insert: {
          at?: string
          cost_micro_usd?: number
          feature: string
          id?: never
          input_tokens?: number
          latency_ms?: number | null
          model: string
          output_tokens?: number
          principal_id?: string | null
          principal_kind: string
          provider: string
          status?: string
          tenant_id: string
          workspace_id: string
        }
        Update: {
          at?: string
          cost_micro_usd?: number
          feature?: string
          id?: never
          input_tokens?: number
          latency_ms?: number | null
          model?: string
          output_tokens?: number
          principal_id?: string | null
          principal_kind?: string
          provider?: string
          status?: string
          tenant_id?: string
          workspace_id?: string
        }
        Relationships: []
      }
      ai_usage_p202704: {
        Row: {
          at: string
          cost_micro_usd: number
          feature: string
          id: number
          input_tokens: number
          latency_ms: number | null
          model: string
          output_tokens: number
          principal_id: string | null
          principal_kind: string
          provider: string
          status: string
          tenant_id: string
          workspace_id: string
        }
        Insert: {
          at?: string
          cost_micro_usd?: number
          feature: string
          id?: never
          input_tokens?: number
          latency_ms?: number | null
          model: string
          output_tokens?: number
          principal_id?: string | null
          principal_kind: string
          provider: string
          status?: string
          tenant_id: string
          workspace_id: string
        }
        Update: {
          at?: string
          cost_micro_usd?: number
          feature?: string
          id?: never
          input_tokens?: number
          latency_ms?: number | null
          model?: string
          output_tokens?: number
          principal_id?: string | null
          principal_kind?: string
          provider?: string
          status?: string
          tenant_id?: string
          workspace_id?: string
        }
        Relationships: []
      }
      ai_usage_p202705: {
        Row: {
          at: string
          cost_micro_usd: number
          feature: string
          id: number
          input_tokens: number
          latency_ms: number | null
          model: string
          output_tokens: number
          principal_id: string | null
          principal_kind: string
          provider: string
          status: string
          tenant_id: string
          workspace_id: string
        }
        Insert: {
          at?: string
          cost_micro_usd?: number
          feature: string
          id?: never
          input_tokens?: number
          latency_ms?: number | null
          model: string
          output_tokens?: number
          principal_id?: string | null
          principal_kind: string
          provider: string
          status?: string
          tenant_id: string
          workspace_id: string
        }
        Update: {
          at?: string
          cost_micro_usd?: number
          feature?: string
          id?: never
          input_tokens?: number
          latency_ms?: number | null
          model?: string
          output_tokens?: number
          principal_id?: string | null
          principal_kind?: string
          provider?: string
          status?: string
          tenant_id?: string
          workspace_id?: string
        }
        Relationships: []
      }
      ai_usage_p202706: {
        Row: {
          at: string
          cost_micro_usd: number
          feature: string
          id: number
          input_tokens: number
          latency_ms: number | null
          model: string
          output_tokens: number
          principal_id: string | null
          principal_kind: string
          provider: string
          status: string
          tenant_id: string
          workspace_id: string
        }
        Insert: {
          at?: string
          cost_micro_usd?: number
          feature: string
          id?: never
          input_tokens?: number
          latency_ms?: number | null
          model: string
          output_tokens?: number
          principal_id?: string | null
          principal_kind: string
          provider: string
          status?: string
          tenant_id: string
          workspace_id: string
        }
        Update: {
          at?: string
          cost_micro_usd?: number
          feature?: string
          id?: never
          input_tokens?: number
          latency_ms?: number | null
          model?: string
          output_tokens?: number
          principal_id?: string | null
          principal_kind?: string
          provider?: string
          status?: string
          tenant_id?: string
          workspace_id?: string
        }
        Relationships: []
      }
      ai_usage_p202707: {
        Row: {
          at: string
          cost_micro_usd: number
          feature: string
          id: number
          input_tokens: number
          latency_ms: number | null
          model: string
          output_tokens: number
          principal_id: string | null
          principal_kind: string
          provider: string
          status: string
          tenant_id: string
          workspace_id: string
        }
        Insert: {
          at?: string
          cost_micro_usd?: number
          feature: string
          id?: never
          input_tokens?: number
          latency_ms?: number | null
          model: string
          output_tokens?: number
          principal_id?: string | null
          principal_kind: string
          provider: string
          status?: string
          tenant_id: string
          workspace_id: string
        }
        Update: {
          at?: string
          cost_micro_usd?: number
          feature?: string
          id?: never
          input_tokens?: number
          latency_ms?: number | null
          model?: string
          output_tokens?: number
          principal_id?: string | null
          principal_kind?: string
          provider?: string
          status?: string
          tenant_id?: string
          workspace_id?: string
        }
        Relationships: []
      }
      ai_usage_p202708: {
        Row: {
          at: string
          cost_micro_usd: number
          feature: string
          id: number
          input_tokens: number
          latency_ms: number | null
          model: string
          output_tokens: number
          principal_id: string | null
          principal_kind: string
          provider: string
          status: string
          tenant_id: string
          workspace_id: string
        }
        Insert: {
          at?: string
          cost_micro_usd?: number
          feature: string
          id?: never
          input_tokens?: number
          latency_ms?: number | null
          model: string
          output_tokens?: number
          principal_id?: string | null
          principal_kind: string
          provider: string
          status?: string
          tenant_id: string
          workspace_id: string
        }
        Update: {
          at?: string
          cost_micro_usd?: number
          feature?: string
          id?: never
          input_tokens?: number
          latency_ms?: number | null
          model?: string
          output_tokens?: number
          principal_id?: string | null
          principal_kind?: string
          provider?: string
          status?: string
          tenant_id?: string
          workspace_id?: string
        }
        Relationships: []
      }
      ai_usage_p202709: {
        Row: {
          at: string
          cost_micro_usd: number
          feature: string
          id: number
          input_tokens: number
          latency_ms: number | null
          model: string
          output_tokens: number
          principal_id: string | null
          principal_kind: string
          provider: string
          status: string
          tenant_id: string
          workspace_id: string
        }
        Insert: {
          at?: string
          cost_micro_usd?: number
          feature: string
          id?: never
          input_tokens?: number
          latency_ms?: number | null
          model: string
          output_tokens?: number
          principal_id?: string | null
          principal_kind: string
          provider: string
          status?: string
          tenant_id: string
          workspace_id: string
        }
        Update: {
          at?: string
          cost_micro_usd?: number
          feature?: string
          id?: never
          input_tokens?: number
          latency_ms?: number | null
          model?: string
          output_tokens?: number
          principal_id?: string | null
          principal_kind?: string
          provider?: string
          status?: string
          tenant_id?: string
          workspace_id?: string
        }
        Relationships: []
      }
      ai_usage_p202710: {
        Row: {
          at: string
          cost_micro_usd: number
          feature: string
          id: number
          input_tokens: number
          latency_ms: number | null
          model: string
          output_tokens: number
          principal_id: string | null
          principal_kind: string
          provider: string
          status: string
          tenant_id: string
          workspace_id: string
        }
        Insert: {
          at?: string
          cost_micro_usd?: number
          feature: string
          id?: never
          input_tokens?: number
          latency_ms?: number | null
          model: string
          output_tokens?: number
          principal_id?: string | null
          principal_kind: string
          provider: string
          status?: string
          tenant_id: string
          workspace_id: string
        }
        Update: {
          at?: string
          cost_micro_usd?: number
          feature?: string
          id?: never
          input_tokens?: number
          latency_ms?: number | null
          model?: string
          output_tokens?: number
          principal_id?: string | null
          principal_kind?: string
          provider?: string
          status?: string
          tenant_id?: string
          workspace_id?: string
        }
        Relationships: []
      }
      ai_usage_p202711: {
        Row: {
          at: string
          cost_micro_usd: number
          feature: string
          id: number
          input_tokens: number
          latency_ms: number | null
          model: string
          output_tokens: number
          principal_id: string | null
          principal_kind: string
          provider: string
          status: string
          tenant_id: string
          workspace_id: string
        }
        Insert: {
          at?: string
          cost_micro_usd?: number
          feature: string
          id?: never
          input_tokens?: number
          latency_ms?: number | null
          model: string
          output_tokens?: number
          principal_id?: string | null
          principal_kind: string
          provider: string
          status?: string
          tenant_id: string
          workspace_id: string
        }
        Update: {
          at?: string
          cost_micro_usd?: number
          feature?: string
          id?: never
          input_tokens?: number
          latency_ms?: number | null
          model?: string
          output_tokens?: number
          principal_id?: string | null
          principal_kind?: string
          provider?: string
          status?: string
          tenant_id?: string
          workspace_id?: string
        }
        Relationships: []
      }
      ai_usage_p202712: {
        Row: {
          at: string
          cost_micro_usd: number
          feature: string
          id: number
          input_tokens: number
          latency_ms: number | null
          model: string
          output_tokens: number
          principal_id: string | null
          principal_kind: string
          provider: string
          status: string
          tenant_id: string
          workspace_id: string
        }
        Insert: {
          at?: string
          cost_micro_usd?: number
          feature: string
          id?: never
          input_tokens?: number
          latency_ms?: number | null
          model: string
          output_tokens?: number
          principal_id?: string | null
          principal_kind: string
          provider: string
          status?: string
          tenant_id: string
          workspace_id: string
        }
        Update: {
          at?: string
          cost_micro_usd?: number
          feature?: string
          id?: never
          input_tokens?: number
          latency_ms?: number | null
          model?: string
          output_tokens?: number
          principal_id?: string | null
          principal_kind?: string
          provider?: string
          status?: string
          tenant_id?: string
          workspace_id?: string
        }
        Relationships: []
      }
      api_keys: {
        Row: {
          bot_user_id: string | null
          created_at: string
          created_by: string | null
          env: string
          expires_at: string | null
          id: string
          key_hash: string
          last_used_at: string | null
          name: string
          prefix: string
          revoked_at: string | null
          role_id: string | null
          scopes: string[]
          tenant_id: string
          workspace_id: string
        }
        Insert: {
          bot_user_id?: string | null
          created_at?: string
          created_by?: string | null
          env?: string
          expires_at?: string | null
          id?: string
          key_hash: string
          last_used_at?: string | null
          name: string
          prefix: string
          revoked_at?: string | null
          role_id?: string | null
          scopes?: string[]
          tenant_id: string
          workspace_id: string
        }
        Update: {
          bot_user_id?: string | null
          created_at?: string
          created_by?: string | null
          env?: string
          expires_at?: string | null
          id?: string
          key_hash?: string
          last_used_at?: string | null
          name?: string
          prefix?: string
          revoked_at?: string | null
          role_id?: string | null
          scopes?: string[]
          tenant_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "api_keys_role_id_fkey"
            columns: ["role_id"]
            isOneToOne: false
            referencedRelation: "roles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "api_keys_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "api_keys_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      api_request_log: {
        Row: {
          at: string
          id: number
          ip: unknown
          key_id: string | null
          method: string | null
          ms: number | null
          path: string | null
          request_id: string | null
          status: number | null
          tenant_id: string | null
          workspace_id: string | null
        }
        Insert: {
          at?: string
          id?: never
          ip?: unknown
          key_id?: string | null
          method?: string | null
          ms?: number | null
          path?: string | null
          request_id?: string | null
          status?: number | null
          tenant_id?: string | null
          workspace_id?: string | null
        }
        Update: {
          at?: string
          id?: never
          ip?: unknown
          key_id?: string | null
          method?: string | null
          ms?: number | null
          path?: string | null
          request_id?: string | null
          status?: number | null
          tenant_id?: string | null
          workspace_id?: string | null
        }
        Relationships: []
      }
      api_request_log_p202610: {
        Row: {
          at: string
          id: number
          ip: unknown
          key_id: string | null
          method: string | null
          ms: number | null
          path: string | null
          request_id: string | null
          status: number | null
          tenant_id: string | null
          workspace_id: string | null
        }
        Insert: {
          at?: string
          id?: never
          ip?: unknown
          key_id?: string | null
          method?: string | null
          ms?: number | null
          path?: string | null
          request_id?: string | null
          status?: number | null
          tenant_id?: string | null
          workspace_id?: string | null
        }
        Update: {
          at?: string
          id?: never
          ip?: unknown
          key_id?: string | null
          method?: string | null
          ms?: number | null
          path?: string | null
          request_id?: string | null
          status?: number | null
          tenant_id?: string | null
          workspace_id?: string | null
        }
        Relationships: []
      }
      api_request_log_p202611: {
        Row: {
          at: string
          id: number
          ip: unknown
          key_id: string | null
          method: string | null
          ms: number | null
          path: string | null
          request_id: string | null
          status: number | null
          tenant_id: string | null
          workspace_id: string | null
        }
        Insert: {
          at?: string
          id?: never
          ip?: unknown
          key_id?: string | null
          method?: string | null
          ms?: number | null
          path?: string | null
          request_id?: string | null
          status?: number | null
          tenant_id?: string | null
          workspace_id?: string | null
        }
        Update: {
          at?: string
          id?: never
          ip?: unknown
          key_id?: string | null
          method?: string | null
          ms?: number | null
          path?: string | null
          request_id?: string | null
          status?: number | null
          tenant_id?: string | null
          workspace_id?: string | null
        }
        Relationships: []
      }
      api_request_log_p202612: {
        Row: {
          at: string
          id: number
          ip: unknown
          key_id: string | null
          method: string | null
          ms: number | null
          path: string | null
          request_id: string | null
          status: number | null
          tenant_id: string | null
          workspace_id: string | null
        }
        Insert: {
          at?: string
          id?: never
          ip?: unknown
          key_id?: string | null
          method?: string | null
          ms?: number | null
          path?: string | null
          request_id?: string | null
          status?: number | null
          tenant_id?: string | null
          workspace_id?: string | null
        }
        Update: {
          at?: string
          id?: never
          ip?: unknown
          key_id?: string | null
          method?: string | null
          ms?: number | null
          path?: string | null
          request_id?: string | null
          status?: number | null
          tenant_id?: string | null
          workspace_id?: string | null
        }
        Relationships: []
      }
      api_request_log_p202701: {
        Row: {
          at: string
          id: number
          ip: unknown
          key_id: string | null
          method: string | null
          ms: number | null
          path: string | null
          request_id: string | null
          status: number | null
          tenant_id: string | null
          workspace_id: string | null
        }
        Insert: {
          at?: string
          id?: never
          ip?: unknown
          key_id?: string | null
          method?: string | null
          ms?: number | null
          path?: string | null
          request_id?: string | null
          status?: number | null
          tenant_id?: string | null
          workspace_id?: string | null
        }
        Update: {
          at?: string
          id?: never
          ip?: unknown
          key_id?: string | null
          method?: string | null
          ms?: number | null
          path?: string | null
          request_id?: string | null
          status?: number | null
          tenant_id?: string | null
          workspace_id?: string | null
        }
        Relationships: []
      }
      api_request_log_p202702: {
        Row: {
          at: string
          id: number
          ip: unknown
          key_id: string | null
          method: string | null
          ms: number | null
          path: string | null
          request_id: string | null
          status: number | null
          tenant_id: string | null
          workspace_id: string | null
        }
        Insert: {
          at?: string
          id?: never
          ip?: unknown
          key_id?: string | null
          method?: string | null
          ms?: number | null
          path?: string | null
          request_id?: string | null
          status?: number | null
          tenant_id?: string | null
          workspace_id?: string | null
        }
        Update: {
          at?: string
          id?: never
          ip?: unknown
          key_id?: string | null
          method?: string | null
          ms?: number | null
          path?: string | null
          request_id?: string | null
          status?: number | null
          tenant_id?: string | null
          workspace_id?: string | null
        }
        Relationships: []
      }
      api_request_log_p202703: {
        Row: {
          at: string
          id: number
          ip: unknown
          key_id: string | null
          method: string | null
          ms: number | null
          path: string | null
          request_id: string | null
          status: number | null
          tenant_id: string | null
          workspace_id: string | null
        }
        Insert: {
          at?: string
          id?: never
          ip?: unknown
          key_id?: string | null
          method?: string | null
          ms?: number | null
          path?: string | null
          request_id?: string | null
          status?: number | null
          tenant_id?: string | null
          workspace_id?: string | null
        }
        Update: {
          at?: string
          id?: never
          ip?: unknown
          key_id?: string | null
          method?: string | null
          ms?: number | null
          path?: string | null
          request_id?: string | null
          status?: number | null
          tenant_id?: string | null
          workspace_id?: string | null
        }
        Relationships: []
      }
      api_request_log_p202704: {
        Row: {
          at: string
          id: number
          ip: unknown
          key_id: string | null
          method: string | null
          ms: number | null
          path: string | null
          request_id: string | null
          status: number | null
          tenant_id: string | null
          workspace_id: string | null
        }
        Insert: {
          at?: string
          id?: never
          ip?: unknown
          key_id?: string | null
          method?: string | null
          ms?: number | null
          path?: string | null
          request_id?: string | null
          status?: number | null
          tenant_id?: string | null
          workspace_id?: string | null
        }
        Update: {
          at?: string
          id?: never
          ip?: unknown
          key_id?: string | null
          method?: string | null
          ms?: number | null
          path?: string | null
          request_id?: string | null
          status?: number | null
          tenant_id?: string | null
          workspace_id?: string | null
        }
        Relationships: []
      }
      api_request_log_p202705: {
        Row: {
          at: string
          id: number
          ip: unknown
          key_id: string | null
          method: string | null
          ms: number | null
          path: string | null
          request_id: string | null
          status: number | null
          tenant_id: string | null
          workspace_id: string | null
        }
        Insert: {
          at?: string
          id?: never
          ip?: unknown
          key_id?: string | null
          method?: string | null
          ms?: number | null
          path?: string | null
          request_id?: string | null
          status?: number | null
          tenant_id?: string | null
          workspace_id?: string | null
        }
        Update: {
          at?: string
          id?: never
          ip?: unknown
          key_id?: string | null
          method?: string | null
          ms?: number | null
          path?: string | null
          request_id?: string | null
          status?: number | null
          tenant_id?: string | null
          workspace_id?: string | null
        }
        Relationships: []
      }
      api_request_log_p202706: {
        Row: {
          at: string
          id: number
          ip: unknown
          key_id: string | null
          method: string | null
          ms: number | null
          path: string | null
          request_id: string | null
          status: number | null
          tenant_id: string | null
          workspace_id: string | null
        }
        Insert: {
          at?: string
          id?: never
          ip?: unknown
          key_id?: string | null
          method?: string | null
          ms?: number | null
          path?: string | null
          request_id?: string | null
          status?: number | null
          tenant_id?: string | null
          workspace_id?: string | null
        }
        Update: {
          at?: string
          id?: never
          ip?: unknown
          key_id?: string | null
          method?: string | null
          ms?: number | null
          path?: string | null
          request_id?: string | null
          status?: number | null
          tenant_id?: string | null
          workspace_id?: string | null
        }
        Relationships: []
      }
      api_request_log_p202707: {
        Row: {
          at: string
          id: number
          ip: unknown
          key_id: string | null
          method: string | null
          ms: number | null
          path: string | null
          request_id: string | null
          status: number | null
          tenant_id: string | null
          workspace_id: string | null
        }
        Insert: {
          at?: string
          id?: never
          ip?: unknown
          key_id?: string | null
          method?: string | null
          ms?: number | null
          path?: string | null
          request_id?: string | null
          status?: number | null
          tenant_id?: string | null
          workspace_id?: string | null
        }
        Update: {
          at?: string
          id?: never
          ip?: unknown
          key_id?: string | null
          method?: string | null
          ms?: number | null
          path?: string | null
          request_id?: string | null
          status?: number | null
          tenant_id?: string | null
          workspace_id?: string | null
        }
        Relationships: []
      }
      api_request_log_p202708: {
        Row: {
          at: string
          id: number
          ip: unknown
          key_id: string | null
          method: string | null
          ms: number | null
          path: string | null
          request_id: string | null
          status: number | null
          tenant_id: string | null
          workspace_id: string | null
        }
        Insert: {
          at?: string
          id?: never
          ip?: unknown
          key_id?: string | null
          method?: string | null
          ms?: number | null
          path?: string | null
          request_id?: string | null
          status?: number | null
          tenant_id?: string | null
          workspace_id?: string | null
        }
        Update: {
          at?: string
          id?: never
          ip?: unknown
          key_id?: string | null
          method?: string | null
          ms?: number | null
          path?: string | null
          request_id?: string | null
          status?: number | null
          tenant_id?: string | null
          workspace_id?: string | null
        }
        Relationships: []
      }
      api_request_log_p202709: {
        Row: {
          at: string
          id: number
          ip: unknown
          key_id: string | null
          method: string | null
          ms: number | null
          path: string | null
          request_id: string | null
          status: number | null
          tenant_id: string | null
          workspace_id: string | null
        }
        Insert: {
          at?: string
          id?: never
          ip?: unknown
          key_id?: string | null
          method?: string | null
          ms?: number | null
          path?: string | null
          request_id?: string | null
          status?: number | null
          tenant_id?: string | null
          workspace_id?: string | null
        }
        Update: {
          at?: string
          id?: never
          ip?: unknown
          key_id?: string | null
          method?: string | null
          ms?: number | null
          path?: string | null
          request_id?: string | null
          status?: number | null
          tenant_id?: string | null
          workspace_id?: string | null
        }
        Relationships: []
      }
      api_request_log_p202710: {
        Row: {
          at: string
          id: number
          ip: unknown
          key_id: string | null
          method: string | null
          ms: number | null
          path: string | null
          request_id: string | null
          status: number | null
          tenant_id: string | null
          workspace_id: string | null
        }
        Insert: {
          at?: string
          id?: never
          ip?: unknown
          key_id?: string | null
          method?: string | null
          ms?: number | null
          path?: string | null
          request_id?: string | null
          status?: number | null
          tenant_id?: string | null
          workspace_id?: string | null
        }
        Update: {
          at?: string
          id?: never
          ip?: unknown
          key_id?: string | null
          method?: string | null
          ms?: number | null
          path?: string | null
          request_id?: string | null
          status?: number | null
          tenant_id?: string | null
          workspace_id?: string | null
        }
        Relationships: []
      }
      api_request_log_p202711: {
        Row: {
          at: string
          id: number
          ip: unknown
          key_id: string | null
          method: string | null
          ms: number | null
          path: string | null
          request_id: string | null
          status: number | null
          tenant_id: string | null
          workspace_id: string | null
        }
        Insert: {
          at?: string
          id?: never
          ip?: unknown
          key_id?: string | null
          method?: string | null
          ms?: number | null
          path?: string | null
          request_id?: string | null
          status?: number | null
          tenant_id?: string | null
          workspace_id?: string | null
        }
        Update: {
          at?: string
          id?: never
          ip?: unknown
          key_id?: string | null
          method?: string | null
          ms?: number | null
          path?: string | null
          request_id?: string | null
          status?: number | null
          tenant_id?: string | null
          workspace_id?: string | null
        }
        Relationships: []
      }
      api_request_log_p202712: {
        Row: {
          at: string
          id: number
          ip: unknown
          key_id: string | null
          method: string | null
          ms: number | null
          path: string | null
          request_id: string | null
          status: number | null
          tenant_id: string | null
          workspace_id: string | null
        }
        Insert: {
          at?: string
          id?: never
          ip?: unknown
          key_id?: string | null
          method?: string | null
          ms?: number | null
          path?: string | null
          request_id?: string | null
          status?: number | null
          tenant_id?: string | null
          workspace_id?: string | null
        }
        Update: {
          at?: string
          id?: never
          ip?: unknown
          key_id?: string | null
          method?: string | null
          ms?: number | null
          path?: string | null
          request_id?: string | null
          status?: number | null
          tenant_id?: string | null
          workspace_id?: string | null
        }
        Relationships: []
      }
      audience_segments: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          is_icp: boolean
          name: string
          rules: Json
          tenant_id: string
          updated_at: string
          version: number
          workspace_id: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          is_icp?: boolean
          name: string
          rules?: Json
          tenant_id: string
          updated_at?: string
          version?: number
          workspace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          is_icp?: boolean
          name?: string
          rules?: Json
          tenant_id?: string
          updated_at?: string
          version?: number
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "audience_segments_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "audience_segments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "audience_segments_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_log: {
        Row: {
          action: string
          actor_id: string | null
          actor_kind: string | null
          actor_label: string | null
          changes: Json | null
          id: number
          ip: unknown
          occurred_at: string
          reason: string | null
          request_id: string | null
          row_id: string | null
          source: string | null
          summary: string | null
          support_session_id: string | null
          table_name: string
          tenant_id: string | null
          user_agent: string | null
          workspace_id: string | null
        }
        Insert: {
          action: string
          actor_id?: string | null
          actor_kind?: string | null
          actor_label?: string | null
          changes?: Json | null
          id?: never
          ip?: unknown
          occurred_at?: string
          reason?: string | null
          request_id?: string | null
          row_id?: string | null
          source?: string | null
          summary?: string | null
          support_session_id?: string | null
          table_name: string
          tenant_id?: string | null
          user_agent?: string | null
          workspace_id?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          actor_kind?: string | null
          actor_label?: string | null
          changes?: Json | null
          id?: never
          ip?: unknown
          occurred_at?: string
          reason?: string | null
          request_id?: string | null
          row_id?: string | null
          source?: string | null
          summary?: string | null
          support_session_id?: string | null
          table_name?: string
          tenant_id?: string | null
          user_agent?: string | null
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "audit_log_support_session_id_fkey"
            columns: ["support_session_id"]
            isOneToOne: false
            referencedRelation: "support_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "audit_log_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "audit_log_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      backup_alert_rules: {
        Row: {
          check_kind: string
          condition: string
          enabled: boolean
          id: string
          max_age_hours: number | null
          max_size_drop_pct: number | null
          name: string
          notify_to: string
          tenant_id: string | null
          workspace_id: string | null
        }
        Insert: {
          check_kind: string
          condition: string
          enabled?: boolean
          id?: string
          max_age_hours?: number | null
          max_size_drop_pct?: number | null
          name: string
          notify_to: string
          tenant_id?: string | null
          workspace_id?: string | null
        }
        Update: {
          check_kind?: string
          condition?: string
          enabled?: boolean
          id?: string
          max_age_hours?: number | null
          max_size_drop_pct?: number | null
          name?: string
          notify_to?: string
          tenant_id?: string | null
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "backup_alert_rules_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "backup_alert_rules_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      backup_checks: {
        Row: {
          backup_taken_at: string | null
          check_kind: string
          checked_at: string
          detail: string | null
          id: number
          location: string | null
          pitr_enabled: boolean | null
          retention_days: number | null
          row_counts: Json | null
          size_bytes: number | null
          status: Database["public"]["Enums"]["backup_status"]
          tenant_id: string | null
          workspace_id: string | null
        }
        Insert: {
          backup_taken_at?: string | null
          check_kind: string
          checked_at?: string
          detail?: string | null
          id?: never
          location?: string | null
          pitr_enabled?: boolean | null
          retention_days?: number | null
          row_counts?: Json | null
          size_bytes?: number | null
          status: Database["public"]["Enums"]["backup_status"]
          tenant_id?: string | null
          workspace_id?: string | null
        }
        Update: {
          backup_taken_at?: string | null
          check_kind?: string
          checked_at?: string
          detail?: string | null
          id?: never
          location?: string | null
          pitr_enabled?: boolean | null
          retention_days?: number | null
          row_counts?: Json | null
          size_bytes?: number | null
          status?: Database["public"]["Enums"]["backup_status"]
          tenant_id?: string | null
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "backup_checks_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "backup_checks_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      calendar_events: {
        Row: {
          created_at: string
          ends_at: string
          external_id: string | null
          id: string
          integration_id: string | null
          object_id: string | null
          object_type: string | null
          starts_at: string
          status: string
          tenant_id: string
          title: string
          updated_at: string
          workspace_id: string
        }
        Insert: {
          created_at?: string
          ends_at: string
          external_id?: string | null
          id?: string
          integration_id?: string | null
          object_id?: string | null
          object_type?: string | null
          starts_at: string
          status?: string
          tenant_id: string
          title?: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          ends_at?: string
          external_id?: string | null
          id?: string
          integration_id?: string | null
          object_id?: string | null
          object_type?: string | null
          starts_at?: string
          status?: string
          tenant_id?: string
          title?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "calendar_events_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "integrations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "calendar_events_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "calendar_events_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      campaign_daily_metrics: {
        Row: {
          bounces: number
          campaign_id: string
          clicks: number
          comments: number
          day: string
          external_campaign_id: string | null
          imported_at: string
          impressions: number
          integration_id: string | null
          opens: number
          platform_leads: number
          reach: number
          reactions: number
          shares: number
          source: string
          spend_inr: number
          tenant_id: string
          unsubscribes: number
          workspace_id: string
        }
        Insert: {
          bounces?: number
          campaign_id: string
          clicks?: number
          comments?: number
          day: string
          external_campaign_id?: string | null
          imported_at?: string
          impressions?: number
          integration_id?: string | null
          opens?: number
          platform_leads?: number
          reach?: number
          reactions?: number
          shares?: number
          source?: string
          spend_inr?: number
          tenant_id: string
          unsubscribes?: number
          workspace_id: string
        }
        Update: {
          bounces?: number
          campaign_id?: string
          clicks?: number
          comments?: number
          day?: string
          external_campaign_id?: string | null
          imported_at?: string
          impressions?: number
          integration_id?: string | null
          opens?: number
          platform_leads?: number
          reach?: number
          reactions?: number
          shares?: number
          source?: string
          spend_inr?: number
          tenant_id?: string
          unsubscribes?: number
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "campaign_daily_metrics_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campaign_daily_metrics_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "v_campaign_perf"
            referencedColumns: ["campaign_id"]
          },
          {
            foreignKeyName: "campaign_daily_metrics_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "v_campaign_reach_profile"
            referencedColumns: ["campaign_id"]
          },
          {
            foreignKeyName: "campaign_daily_metrics_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "v_crm_campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campaign_daily_metrics_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "integrations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campaign_daily_metrics_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campaign_daily_metrics_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      campaigns: {
        Row: {
          budget_inr: number | null
          channel: Database["public"]["Enums"]["channel_kind"]
          created_at: string
          custom: Json
          ends_on: string | null
          external_ids: Json
          id: string
          is_synthetic: boolean
          name: string
          notes: string | null
          objective: string | null
          owner_id: string | null
          segment_id: string | null
          starts_on: string | null
          status: string
          tenant_id: string
          updated_at: string
          utm_campaign: string
          utm_medium: string
          utm_source: string
          version: number
          workspace_id: string
        }
        Insert: {
          budget_inr?: number | null
          channel: Database["public"]["Enums"]["channel_kind"]
          created_at?: string
          custom?: Json
          ends_on?: string | null
          external_ids?: Json
          id?: string
          is_synthetic?: boolean
          name: string
          notes?: string | null
          objective?: string | null
          owner_id?: string | null
          segment_id?: string | null
          starts_on?: string | null
          status?: string
          tenant_id: string
          updated_at?: string
          utm_campaign: string
          utm_medium: string
          utm_source: string
          version?: number
          workspace_id: string
        }
        Update: {
          budget_inr?: number | null
          channel?: Database["public"]["Enums"]["channel_kind"]
          created_at?: string
          custom?: Json
          ends_on?: string | null
          external_ids?: Json
          id?: string
          is_synthetic?: boolean
          name?: string
          notes?: string | null
          objective?: string | null
          owner_id?: string | null
          segment_id?: string | null
          starts_on?: string | null
          status?: string
          tenant_id?: string
          updated_at?: string
          utm_campaign?: string
          utm_medium?: string
          utm_source?: string
          version?: number
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "campaigns_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campaigns_segment_fk"
            columns: ["segment_id"]
            isOneToOne: false
            referencedRelation: "audience_segments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campaigns_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campaigns_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      comments: {
        Row: {
          author_id: string
          body: string
          created_at: string
          deleted_at: string | null
          edited_at: string | null
          id: string
          mentions: string[]
          object_id: string
          object_type: string
          parent_id: string | null
          tenant_id: string
          workspace_id: string
        }
        Insert: {
          author_id?: string
          body: string
          created_at?: string
          deleted_at?: string | null
          edited_at?: string | null
          id?: string
          mentions?: string[]
          object_id: string
          object_type: string
          parent_id?: string | null
          tenant_id: string
          workspace_id: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          deleted_at?: string | null
          edited_at?: string | null
          id?: string
          mentions?: string[]
          object_id?: string
          object_type?: string
          parent_id?: string | null
          tenant_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "comments_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comments_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comments_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      connector_availability: {
        Row: {
          connector_id: string
          env: string
          gate_status: string
          mode: string
          note: string | null
        }
        Insert: {
          connector_id: string
          env: string
          gate_status: string
          mode: string
          note?: string | null
        }
        Update: {
          connector_id?: string
          env?: string
          gate_status?: string
          mode?: string
          note?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "connector_availability_connector_id_fkey"
            columns: ["connector_id"]
            isOneToOne: false
            referencedRelation: "connector_catalog"
            referencedColumns: ["id"]
          },
        ]
      }
      connector_catalog: {
        Row: {
          auth_kind: string
          category: string
          docs_url: string | null
          gate: string
          id: string
          name: string
          sandbox_supported: boolean
          verticals: string[]
        }
        Insert: {
          auth_kind: string
          category: string
          docs_url?: string | null
          gate?: string
          id: string
          name: string
          sandbox_supported?: boolean
          verticals?: string[]
        }
        Update: {
          auth_kind?: string
          category?: string
          docs_url?: string | null
          gate?: string
          id?: string
          name?: string
          sandbox_supported?: boolean
          verticals?: string[]
        }
        Relationships: []
      }
      consent_log: {
        Row: {
          action: Database["public"]["Enums"]["consent_action"]
          captured_via: string
          id: number
          lead_id: string | null
          note: string | null
          notice_version: string
          occurred_at: string
          purpose: Database["public"]["Enums"]["consent_purpose"]
          recorded_by: string | null
          subject_ref: string
          tenant_id: string
          workspace_id: string
        }
        Insert: {
          action: Database["public"]["Enums"]["consent_action"]
          captured_via: string
          id?: never
          lead_id?: string | null
          note?: string | null
          notice_version: string
          occurred_at?: string
          purpose: Database["public"]["Enums"]["consent_purpose"]
          recorded_by?: string | null
          subject_ref: string
          tenant_id: string
          workspace_id: string
        }
        Update: {
          action?: Database["public"]["Enums"]["consent_action"]
          captured_via?: string
          id?: never
          lead_id?: string | null
          note?: string | null
          notice_version?: string
          occurred_at?: string
          purpose?: Database["public"]["Enums"]["consent_purpose"]
          recorded_by?: string | null
          subject_ref?: string
          tenant_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "consent_log_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "consent_log_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "v_crm_leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "consent_log_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "v_leads_masked"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "consent_log_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "consent_log_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "consent_log_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      contacts: {
        Row: {
          account_id: string | null
          created_at: string
          custom: Json
          deleted_at: string | null
          email: string | null
          external_ids: Json
          full_name: string
          id: string
          is_decision_maker: boolean
          is_synthetic: boolean
          owner_id: string | null
          phone: string | null
          preferred_language: string
          role_title: string | null
          tenant_id: string
          updated_at: string
          version: number
          workspace_id: string
        }
        Insert: {
          account_id?: string | null
          created_at?: string
          custom?: Json
          deleted_at?: string | null
          email?: string | null
          external_ids?: Json
          full_name: string
          id?: string
          is_decision_maker?: boolean
          is_synthetic?: boolean
          owner_id?: string | null
          phone?: string | null
          preferred_language?: string
          role_title?: string | null
          tenant_id: string
          updated_at?: string
          version?: number
          workspace_id: string
        }
        Update: {
          account_id?: string | null
          created_at?: string
          custom?: Json
          deleted_at?: string | null
          email?: string | null
          external_ids?: Json
          full_name?: string
          id?: string
          is_decision_maker?: boolean
          is_synthetic?: boolean
          owner_id?: string | null
          phone?: string | null
          preferred_language?: string
          role_title?: string | null
          tenant_id?: string
          updated_at?: string
          version?: number
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "contacts_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contacts_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "v_crm_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contacts_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contacts_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contacts_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      conversations: {
        Row: {
          assignee_id: string | null
          channel: Database["public"]["Enums"]["conv_channel"]
          contact_id: string | null
          created_at: string
          custom: Json
          external_thread_id: string | null
          id: string
          last_inbound_at: string | null
          last_message_at: string | null
          last_read_at: string | null
          lead_id: string | null
          status: string
          tenant_id: string
          version: number
          workspace_id: string
        }
        Insert: {
          assignee_id?: string | null
          channel: Database["public"]["Enums"]["conv_channel"]
          contact_id?: string | null
          created_at?: string
          custom?: Json
          external_thread_id?: string | null
          id?: string
          last_inbound_at?: string | null
          last_message_at?: string | null
          last_read_at?: string | null
          lead_id?: string | null
          status?: string
          tenant_id: string
          version?: number
          workspace_id: string
        }
        Update: {
          assignee_id?: string | null
          channel?: Database["public"]["Enums"]["conv_channel"]
          contact_id?: string | null
          created_at?: string
          custom?: Json
          external_thread_id?: string | null
          id?: string
          last_inbound_at?: string | null
          last_message_at?: string | null
          last_read_at?: string | null
          lead_id?: string | null
          status?: string
          tenant_id?: string
          version?: number
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversations_assignee_id_fkey"
            columns: ["assignee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "v_contacts_masked"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "v_crm_leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "v_leads_masked"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      deal_stage_history: {
        Row: {
          changed_at: string
          changed_by: string | null
          deal_id: string
          from_stage_id: string | null
          id: number
          tenant_id: string
          to_stage_id: string
          workspace_id: string
        }
        Insert: {
          changed_at?: string
          changed_by?: string | null
          deal_id: string
          from_stage_id?: string | null
          id?: never
          tenant_id: string
          to_stage_id: string
          workspace_id: string
        }
        Update: {
          changed_at?: string
          changed_by?: string | null
          deal_id?: string
          from_stage_id?: string | null
          id?: never
          tenant_id?: string
          to_stage_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "deal_stage_history_changed_by_fkey"
            columns: ["changed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deal_stage_history_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "deals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deal_stage_history_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "v_crm_deals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deal_stage_history_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "v_crm_leads"
            referencedColumns: ["deal_id"]
          },
          {
            foreignKeyName: "deal_stage_history_from_stage_id_fkey"
            columns: ["from_stage_id"]
            isOneToOne: false
            referencedRelation: "pipeline_stages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deal_stage_history_from_stage_id_fkey"
            columns: ["from_stage_id"]
            isOneToOne: false
            referencedRelation: "v_pipeline_summary"
            referencedColumns: ["stage_id"]
          },
          {
            foreignKeyName: "deal_stage_history_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deal_stage_history_to_stage_id_fkey"
            columns: ["to_stage_id"]
            isOneToOne: false
            referencedRelation: "pipeline_stages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deal_stage_history_to_stage_id_fkey"
            columns: ["to_stage_id"]
            isOneToOne: false
            referencedRelation: "v_pipeline_summary"
            referencedColumns: ["stage_id"]
          },
          {
            foreignKeyName: "deal_stage_history_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      deals: {
        Row: {
          account_id: string | null
          competitor: string | null
          created_at: string
          custom: Json
          deleted_at: string | null
          expected_close_on: string | null
          external_data: Json
          external_ids: Json
          id: string
          is_synthetic: boolean
          lead_id: string | null
          lost_at: string | null
          lost_reason: string | null
          name: string
          next_step: string | null
          next_step_at: string | null
          objections: string[]
          owner_id: string | null
          pipeline_id: string | null
          plan: string | null
          primary_contact_id: string | null
          seats: number | null
          stage_entered_at: string
          stage_id: string
          tenant_id: string
          updated_at: string
          value_inr: number
          version: number
          won_at: string | null
          workspace_id: string
        }
        Insert: {
          account_id?: string | null
          competitor?: string | null
          created_at?: string
          custom?: Json
          deleted_at?: string | null
          expected_close_on?: string | null
          external_data?: Json
          external_ids?: Json
          id?: string
          is_synthetic?: boolean
          lead_id?: string | null
          lost_at?: string | null
          lost_reason?: string | null
          name: string
          next_step?: string | null
          next_step_at?: string | null
          objections?: string[]
          owner_id?: string | null
          pipeline_id?: string | null
          plan?: string | null
          primary_contact_id?: string | null
          seats?: number | null
          stage_entered_at?: string
          stage_id: string
          tenant_id: string
          updated_at?: string
          value_inr?: number
          version?: number
          won_at?: string | null
          workspace_id: string
        }
        Update: {
          account_id?: string | null
          competitor?: string | null
          created_at?: string
          custom?: Json
          deleted_at?: string | null
          expected_close_on?: string | null
          external_data?: Json
          external_ids?: Json
          id?: string
          is_synthetic?: boolean
          lead_id?: string | null
          lost_at?: string | null
          lost_reason?: string | null
          name?: string
          next_step?: string | null
          next_step_at?: string | null
          objections?: string[]
          owner_id?: string | null
          pipeline_id?: string | null
          plan?: string | null
          primary_contact_id?: string | null
          seats?: number | null
          stage_entered_at?: string
          stage_id?: string
          tenant_id?: string
          updated_at?: string
          value_inr?: number
          version?: number
          won_at?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "deals_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deals_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "v_crm_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deals_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deals_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "v_crm_leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deals_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "v_leads_masked"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deals_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deals_pipeline_id_fkey"
            columns: ["pipeline_id"]
            isOneToOne: false
            referencedRelation: "pipelines"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deals_primary_contact_id_fkey"
            columns: ["primary_contact_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deals_primary_contact_id_fkey"
            columns: ["primary_contact_id"]
            isOneToOne: false
            referencedRelation: "v_contacts_masked"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deals_stage_id_fkey"
            columns: ["stage_id"]
            isOneToOne: false
            referencedRelation: "pipeline_stages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deals_stage_id_fkey"
            columns: ["stage_id"]
            isOneToOne: false
            referencedRelation: "v_pipeline_summary"
            referencedColumns: ["stage_id"]
          },
          {
            foreignKeyName: "deals_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deals_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      email_identities: {
        Row: {
          created_at: string
          dkim_status: string
          domain: string
          from_addresses: string[]
          id: string
          integration_id: string | null
          provider: string
          spf_status: string
          tenant_id: string
          updated_at: string
          verified_at: string | null
          workspace_id: string
        }
        Insert: {
          created_at?: string
          dkim_status?: string
          domain: string
          from_addresses?: string[]
          id?: string
          integration_id?: string | null
          provider: string
          spf_status?: string
          tenant_id: string
          updated_at?: string
          verified_at?: string | null
          workspace_id: string
        }
        Update: {
          created_at?: string
          dkim_status?: string
          domain?: string
          from_addresses?: string[]
          id?: string
          integration_id?: string | null
          provider?: string
          spf_status?: string
          tenant_id?: string
          updated_at?: string
          verified_at?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "email_identities_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "integrations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "email_identities_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "email_identities_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      email_suppressions: {
        Row: {
          created_at: string
          email: string | null
          email_hash: string | null
          id: string
          lead_id: string | null
          reason: string
          source: string
          tenant_id: string
          workspace_id: string
        }
        Insert: {
          created_at?: string
          email?: string | null
          email_hash?: string | null
          id?: string
          lead_id?: string | null
          reason: string
          source: string
          tenant_id: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          email?: string | null
          email_hash?: string | null
          id?: string
          lead_id?: string | null
          reason?: string
          source?: string
          tenant_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "email_suppressions_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "email_suppressions_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "v_crm_leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "email_suppressions_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "v_leads_masked"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "email_suppressions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "email_suppressions_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      embeddings: {
        Row: {
          chunk_ix: number
          content_hash: string
          created_at: string
          dims: number
          embedding: string
          id: string
          model: string
          object_id: string
          object_type: string
          tenant_id: string
          workspace_id: string
        }
        Insert: {
          chunk_ix?: number
          content_hash: string
          created_at?: string
          dims?: number
          embedding: string
          id?: string
          model: string
          object_id: string
          object_type: string
          tenant_id: string
          workspace_id: string
        }
        Update: {
          chunk_ix?: number
          content_hash?: string
          created_at?: string
          dims?: number
          embedding?: string
          id?: string
          model?: string
          object_id?: string
          object_type?: string
          tenant_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "embeddings_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "embeddings_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      event_types: {
        Row: {
          agent_eligible: boolean
          description: string
          domain: string
          type: string
          webhook_eligible: boolean
        }
        Insert: {
          agent_eligible?: boolean
          description?: string
          domain: string
          type: string
          webhook_eligible?: boolean
        }
        Update: {
          agent_eligible?: boolean
          description?: string
          domain?: string
          type?: string
          webhook_eligible?: boolean
        }
        Relationships: []
      }
      events: {
        Row: {
          actor_id: string | null
          actor_kind: string
          data: Json
          id: number
          object_id: string | null
          object_type: string | null
          occurred_at: string
          request_id: string | null
          support_session_id: string | null
          tenant_id: string
          type: string
          workspace_id: string
        }
        Insert: {
          actor_id?: string | null
          actor_kind?: string
          data?: Json
          id?: never
          object_id?: string | null
          object_type?: string | null
          occurred_at?: string
          request_id?: string | null
          support_session_id?: string | null
          tenant_id: string
          type: string
          workspace_id: string
        }
        Update: {
          actor_id?: string | null
          actor_kind?: string
          data?: Json
          id?: never
          object_id?: string | null
          object_type?: string | null
          occurred_at?: string
          request_id?: string | null
          support_session_id?: string | null
          tenant_id?: string
          type?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "events_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      events_default: {
        Row: {
          actor_id: string | null
          actor_kind: string
          data: Json
          id: number
          object_id: string | null
          object_type: string | null
          occurred_at: string
          request_id: string | null
          support_session_id: string | null
          tenant_id: string
          type: string
          workspace_id: string
        }
        Insert: {
          actor_id?: string | null
          actor_kind?: string
          data?: Json
          id?: never
          object_id?: string | null
          object_type?: string | null
          occurred_at?: string
          request_id?: string | null
          support_session_id?: string | null
          tenant_id: string
          type: string
          workspace_id: string
        }
        Update: {
          actor_id?: string | null
          actor_kind?: string
          data?: Json
          id?: never
          object_id?: string | null
          object_type?: string | null
          occurred_at?: string
          request_id?: string | null
          support_session_id?: string | null
          tenant_id?: string
          type?: string
          workspace_id?: string
        }
        Relationships: []
      }
      events_p202610: {
        Row: {
          actor_id: string | null
          actor_kind: string
          data: Json
          id: number
          object_id: string | null
          object_type: string | null
          occurred_at: string
          request_id: string | null
          support_session_id: string | null
          tenant_id: string
          type: string
          workspace_id: string
        }
        Insert: {
          actor_id?: string | null
          actor_kind?: string
          data?: Json
          id?: never
          object_id?: string | null
          object_type?: string | null
          occurred_at?: string
          request_id?: string | null
          support_session_id?: string | null
          tenant_id: string
          type: string
          workspace_id: string
        }
        Update: {
          actor_id?: string | null
          actor_kind?: string
          data?: Json
          id?: never
          object_id?: string | null
          object_type?: string | null
          occurred_at?: string
          request_id?: string | null
          support_session_id?: string | null
          tenant_id?: string
          type?: string
          workspace_id?: string
        }
        Relationships: []
      }
      events_p202611: {
        Row: {
          actor_id: string | null
          actor_kind: string
          data: Json
          id: number
          object_id: string | null
          object_type: string | null
          occurred_at: string
          request_id: string | null
          support_session_id: string | null
          tenant_id: string
          type: string
          workspace_id: string
        }
        Insert: {
          actor_id?: string | null
          actor_kind?: string
          data?: Json
          id?: never
          object_id?: string | null
          object_type?: string | null
          occurred_at?: string
          request_id?: string | null
          support_session_id?: string | null
          tenant_id: string
          type: string
          workspace_id: string
        }
        Update: {
          actor_id?: string | null
          actor_kind?: string
          data?: Json
          id?: never
          object_id?: string | null
          object_type?: string | null
          occurred_at?: string
          request_id?: string | null
          support_session_id?: string | null
          tenant_id?: string
          type?: string
          workspace_id?: string
        }
        Relationships: []
      }
      events_p202612: {
        Row: {
          actor_id: string | null
          actor_kind: string
          data: Json
          id: number
          object_id: string | null
          object_type: string | null
          occurred_at: string
          request_id: string | null
          support_session_id: string | null
          tenant_id: string
          type: string
          workspace_id: string
        }
        Insert: {
          actor_id?: string | null
          actor_kind?: string
          data?: Json
          id?: never
          object_id?: string | null
          object_type?: string | null
          occurred_at?: string
          request_id?: string | null
          support_session_id?: string | null
          tenant_id: string
          type: string
          workspace_id: string
        }
        Update: {
          actor_id?: string | null
          actor_kind?: string
          data?: Json
          id?: never
          object_id?: string | null
          object_type?: string | null
          occurred_at?: string
          request_id?: string | null
          support_session_id?: string | null
          tenant_id?: string
          type?: string
          workspace_id?: string
        }
        Relationships: []
      }
      events_p202701: {
        Row: {
          actor_id: string | null
          actor_kind: string
          data: Json
          id: number
          object_id: string | null
          object_type: string | null
          occurred_at: string
          request_id: string | null
          support_session_id: string | null
          tenant_id: string
          type: string
          workspace_id: string
        }
        Insert: {
          actor_id?: string | null
          actor_kind?: string
          data?: Json
          id?: never
          object_id?: string | null
          object_type?: string | null
          occurred_at?: string
          request_id?: string | null
          support_session_id?: string | null
          tenant_id: string
          type: string
          workspace_id: string
        }
        Update: {
          actor_id?: string | null
          actor_kind?: string
          data?: Json
          id?: never
          object_id?: string | null
          object_type?: string | null
          occurred_at?: string
          request_id?: string | null
          support_session_id?: string | null
          tenant_id?: string
          type?: string
          workspace_id?: string
        }
        Relationships: []
      }
      events_p202702: {
        Row: {
          actor_id: string | null
          actor_kind: string
          data: Json
          id: number
          object_id: string | null
          object_type: string | null
          occurred_at: string
          request_id: string | null
          support_session_id: string | null
          tenant_id: string
          type: string
          workspace_id: string
        }
        Insert: {
          actor_id?: string | null
          actor_kind?: string
          data?: Json
          id?: never
          object_id?: string | null
          object_type?: string | null
          occurred_at?: string
          request_id?: string | null
          support_session_id?: string | null
          tenant_id: string
          type: string
          workspace_id: string
        }
        Update: {
          actor_id?: string | null
          actor_kind?: string
          data?: Json
          id?: never
          object_id?: string | null
          object_type?: string | null
          occurred_at?: string
          request_id?: string | null
          support_session_id?: string | null
          tenant_id?: string
          type?: string
          workspace_id?: string
        }
        Relationships: []
      }
      events_p202703: {
        Row: {
          actor_id: string | null
          actor_kind: string
          data: Json
          id: number
          object_id: string | null
          object_type: string | null
          occurred_at: string
          request_id: string | null
          support_session_id: string | null
          tenant_id: string
          type: string
          workspace_id: string
        }
        Insert: {
          actor_id?: string | null
          actor_kind?: string
          data?: Json
          id?: never
          object_id?: string | null
          object_type?: string | null
          occurred_at?: string
          request_id?: string | null
          support_session_id?: string | null
          tenant_id: string
          type: string
          workspace_id: string
        }
        Update: {
          actor_id?: string | null
          actor_kind?: string
          data?: Json
          id?: never
          object_id?: string | null
          object_type?: string | null
          occurred_at?: string
          request_id?: string | null
          support_session_id?: string | null
          tenant_id?: string
          type?: string
          workspace_id?: string
        }
        Relationships: []
      }
      events_p202704: {
        Row: {
          actor_id: string | null
          actor_kind: string
          data: Json
          id: number
          object_id: string | null
          object_type: string | null
          occurred_at: string
          request_id: string | null
          support_session_id: string | null
          tenant_id: string
          type: string
          workspace_id: string
        }
        Insert: {
          actor_id?: string | null
          actor_kind?: string
          data?: Json
          id?: never
          object_id?: string | null
          object_type?: string | null
          occurred_at?: string
          request_id?: string | null
          support_session_id?: string | null
          tenant_id: string
          type: string
          workspace_id: string
        }
        Update: {
          actor_id?: string | null
          actor_kind?: string
          data?: Json
          id?: never
          object_id?: string | null
          object_type?: string | null
          occurred_at?: string
          request_id?: string | null
          support_session_id?: string | null
          tenant_id?: string
          type?: string
          workspace_id?: string
        }
        Relationships: []
      }
      events_p202705: {
        Row: {
          actor_id: string | null
          actor_kind: string
          data: Json
          id: number
          object_id: string | null
          object_type: string | null
          occurred_at: string
          request_id: string | null
          support_session_id: string | null
          tenant_id: string
          type: string
          workspace_id: string
        }
        Insert: {
          actor_id?: string | null
          actor_kind?: string
          data?: Json
          id?: never
          object_id?: string | null
          object_type?: string | null
          occurred_at?: string
          request_id?: string | null
          support_session_id?: string | null
          tenant_id: string
          type: string
          workspace_id: string
        }
        Update: {
          actor_id?: string | null
          actor_kind?: string
          data?: Json
          id?: never
          object_id?: string | null
          object_type?: string | null
          occurred_at?: string
          request_id?: string | null
          support_session_id?: string | null
          tenant_id?: string
          type?: string
          workspace_id?: string
        }
        Relationships: []
      }
      events_p202706: {
        Row: {
          actor_id: string | null
          actor_kind: string
          data: Json
          id: number
          object_id: string | null
          object_type: string | null
          occurred_at: string
          request_id: string | null
          support_session_id: string | null
          tenant_id: string
          type: string
          workspace_id: string
        }
        Insert: {
          actor_id?: string | null
          actor_kind?: string
          data?: Json
          id?: never
          object_id?: string | null
          object_type?: string | null
          occurred_at?: string
          request_id?: string | null
          support_session_id?: string | null
          tenant_id: string
          type: string
          workspace_id: string
        }
        Update: {
          actor_id?: string | null
          actor_kind?: string
          data?: Json
          id?: never
          object_id?: string | null
          object_type?: string | null
          occurred_at?: string
          request_id?: string | null
          support_session_id?: string | null
          tenant_id?: string
          type?: string
          workspace_id?: string
        }
        Relationships: []
      }
      events_p202707: {
        Row: {
          actor_id: string | null
          actor_kind: string
          data: Json
          id: number
          object_id: string | null
          object_type: string | null
          occurred_at: string
          request_id: string | null
          support_session_id: string | null
          tenant_id: string
          type: string
          workspace_id: string
        }
        Insert: {
          actor_id?: string | null
          actor_kind?: string
          data?: Json
          id?: never
          object_id?: string | null
          object_type?: string | null
          occurred_at?: string
          request_id?: string | null
          support_session_id?: string | null
          tenant_id: string
          type: string
          workspace_id: string
        }
        Update: {
          actor_id?: string | null
          actor_kind?: string
          data?: Json
          id?: never
          object_id?: string | null
          object_type?: string | null
          occurred_at?: string
          request_id?: string | null
          support_session_id?: string | null
          tenant_id?: string
          type?: string
          workspace_id?: string
        }
        Relationships: []
      }
      events_p202708: {
        Row: {
          actor_id: string | null
          actor_kind: string
          data: Json
          id: number
          object_id: string | null
          object_type: string | null
          occurred_at: string
          request_id: string | null
          support_session_id: string | null
          tenant_id: string
          type: string
          workspace_id: string
        }
        Insert: {
          actor_id?: string | null
          actor_kind?: string
          data?: Json
          id?: never
          object_id?: string | null
          object_type?: string | null
          occurred_at?: string
          request_id?: string | null
          support_session_id?: string | null
          tenant_id: string
          type: string
          workspace_id: string
        }
        Update: {
          actor_id?: string | null
          actor_kind?: string
          data?: Json
          id?: never
          object_id?: string | null
          object_type?: string | null
          occurred_at?: string
          request_id?: string | null
          support_session_id?: string | null
          tenant_id?: string
          type?: string
          workspace_id?: string
        }
        Relationships: []
      }
      events_p202709: {
        Row: {
          actor_id: string | null
          actor_kind: string
          data: Json
          id: number
          object_id: string | null
          object_type: string | null
          occurred_at: string
          request_id: string | null
          support_session_id: string | null
          tenant_id: string
          type: string
          workspace_id: string
        }
        Insert: {
          actor_id?: string | null
          actor_kind?: string
          data?: Json
          id?: never
          object_id?: string | null
          object_type?: string | null
          occurred_at?: string
          request_id?: string | null
          support_session_id?: string | null
          tenant_id: string
          type: string
          workspace_id: string
        }
        Update: {
          actor_id?: string | null
          actor_kind?: string
          data?: Json
          id?: never
          object_id?: string | null
          object_type?: string | null
          occurred_at?: string
          request_id?: string | null
          support_session_id?: string | null
          tenant_id?: string
          type?: string
          workspace_id?: string
        }
        Relationships: []
      }
      events_p202710: {
        Row: {
          actor_id: string | null
          actor_kind: string
          data: Json
          id: number
          object_id: string | null
          object_type: string | null
          occurred_at: string
          request_id: string | null
          support_session_id: string | null
          tenant_id: string
          type: string
          workspace_id: string
        }
        Insert: {
          actor_id?: string | null
          actor_kind?: string
          data?: Json
          id?: never
          object_id?: string | null
          object_type?: string | null
          occurred_at?: string
          request_id?: string | null
          support_session_id?: string | null
          tenant_id: string
          type: string
          workspace_id: string
        }
        Update: {
          actor_id?: string | null
          actor_kind?: string
          data?: Json
          id?: never
          object_id?: string | null
          object_type?: string | null
          occurred_at?: string
          request_id?: string | null
          support_session_id?: string | null
          tenant_id?: string
          type?: string
          workspace_id?: string
        }
        Relationships: []
      }
      events_p202711: {
        Row: {
          actor_id: string | null
          actor_kind: string
          data: Json
          id: number
          object_id: string | null
          object_type: string | null
          occurred_at: string
          request_id: string | null
          support_session_id: string | null
          tenant_id: string
          type: string
          workspace_id: string
        }
        Insert: {
          actor_id?: string | null
          actor_kind?: string
          data?: Json
          id?: never
          object_id?: string | null
          object_type?: string | null
          occurred_at?: string
          request_id?: string | null
          support_session_id?: string | null
          tenant_id: string
          type: string
          workspace_id: string
        }
        Update: {
          actor_id?: string | null
          actor_kind?: string
          data?: Json
          id?: never
          object_id?: string | null
          object_type?: string | null
          occurred_at?: string
          request_id?: string | null
          support_session_id?: string | null
          tenant_id?: string
          type?: string
          workspace_id?: string
        }
        Relationships: []
      }
      events_p202712: {
        Row: {
          actor_id: string | null
          actor_kind: string
          data: Json
          id: number
          object_id: string | null
          object_type: string | null
          occurred_at: string
          request_id: string | null
          support_session_id: string | null
          tenant_id: string
          type: string
          workspace_id: string
        }
        Insert: {
          actor_id?: string | null
          actor_kind?: string
          data?: Json
          id?: never
          object_id?: string | null
          object_type?: string | null
          occurred_at?: string
          request_id?: string | null
          support_session_id?: string | null
          tenant_id: string
          type: string
          workspace_id: string
        }
        Update: {
          actor_id?: string | null
          actor_kind?: string
          data?: Json
          id?: never
          object_id?: string | null
          object_type?: string | null
          occurred_at?: string
          request_id?: string | null
          support_session_id?: string | null
          tenant_id?: string
          type?: string
          workspace_id?: string
        }
        Relationships: []
      }
      external_links: {
        Row: {
          content_hash: string | null
          direction: string
          external_id: string
          external_object: string
          id: string
          integration_id: string
          last_synced_at: string | null
          local_id: string
          local_table: string
          tenant_id: string
          workspace_id: string
        }
        Insert: {
          content_hash?: string | null
          direction?: string
          external_id: string
          external_object: string
          id?: string
          integration_id: string
          last_synced_at?: string | null
          local_id: string
          local_table: string
          tenant_id: string
          workspace_id: string
        }
        Update: {
          content_hash?: string | null
          direction?: string
          external_id?: string
          external_object?: string
          id?: string
          integration_id?: string
          last_synced_at?: string | null
          local_id?: string
          local_table?: string
          tenant_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "external_links_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "integrations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "external_links_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "external_links_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      field_defs: {
        Row: {
          archived_at: string | null
          created_at: string
          default: Json | null
          editable_perm: string | null
          help: Json
          id: string
          is_filterable: boolean
          is_pii: boolean
          is_searchable: boolean
          key: string
          label: Json
          object_type_id: string
          options: Json
          position: number
          required: boolean
          section: string | null
          tenant_id: string
          type: string
          unique_in_workspace: boolean
          updated_at: string
          validation: Json
          version: number
        }
        Insert: {
          archived_at?: string | null
          created_at?: string
          default?: Json | null
          editable_perm?: string | null
          help?: Json
          id?: string
          is_filterable?: boolean
          is_pii?: boolean
          is_searchable?: boolean
          key: string
          label?: Json
          object_type_id: string
          options?: Json
          position?: number
          required?: boolean
          section?: string | null
          tenant_id: string
          type: string
          unique_in_workspace?: boolean
          updated_at?: string
          validation?: Json
          version?: number
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          default?: Json | null
          editable_perm?: string | null
          help?: Json
          id?: string
          is_filterable?: boolean
          is_pii?: boolean
          is_searchable?: boolean
          key?: string
          label?: Json
          object_type_id?: string
          options?: Json
          position?: number
          required?: boolean
          section?: string | null
          tenant_id?: string
          type?: string
          unique_in_workspace?: boolean
          updated_at?: string
          validation?: Json
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "field_defs_object_type_id_fkey"
            columns: ["object_type_id"]
            isOneToOne: false
            referencedRelation: "object_types"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "field_defs_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      follows: {
        Row: {
          created_at: string
          object_id: string
          object_type: string
          user_id: string
        }
        Insert: {
          created_at?: string
          object_id: string
          object_type: string
          user_id: string
        }
        Update: {
          created_at?: string
          object_id?: string
          object_type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "follows_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      ga4_daily: {
        Row: {
          avg_engagement_secs: number | null
          campaign: string
          channel_group: string
          city: string
          day: string
          device_category: string
          engaged_sessions: number
          key_events: number
          landing_page: string
          new_users: number
          sessions: number
          source: string
          source_medium: string
          tenant_id: string
          total_users: number
          workspace_id: string
        }
        Insert: {
          avg_engagement_secs?: number | null
          campaign?: string
          channel_group: string
          city?: string
          day: string
          device_category?: string
          engaged_sessions?: number
          key_events?: number
          landing_page?: string
          new_users?: number
          sessions?: number
          source?: string
          source_medium?: string
          tenant_id: string
          total_users?: number
          workspace_id: string
        }
        Update: {
          avg_engagement_secs?: number | null
          campaign?: string
          channel_group?: string
          city?: string
          day?: string
          device_category?: string
          engaged_sessions?: number
          key_events?: number
          landing_page?: string
          new_users?: number
          sessions?: number
          source?: string
          source_medium?: string
          tenant_id?: string
          total_users?: number
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ga4_daily_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ga4_daily_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      gbp_daily: {
        Row: {
          bookings: number | null
          call_clicks: number | null
          conversations: number | null
          day: string
          direction_requests: number | null
          food_orders: number | null
          imported_at: string
          impressions_maps: number | null
          impressions_search: number | null
          integration_id: string
          location_id: string
          source: string
          tenant_id: string
          website_clicks: number | null
          workspace_id: string
        }
        Insert: {
          bookings?: number | null
          call_clicks?: number | null
          conversations?: number | null
          day: string
          direction_requests?: number | null
          food_orders?: number | null
          imported_at?: string
          impressions_maps?: number | null
          impressions_search?: number | null
          integration_id: string
          location_id: string
          source?: string
          tenant_id: string
          website_clicks?: number | null
          workspace_id: string
        }
        Update: {
          bookings?: number | null
          call_clicks?: number | null
          conversations?: number | null
          day?: string
          direction_requests?: number | null
          food_orders?: number | null
          imported_at?: string
          impressions_maps?: number | null
          impressions_search?: number | null
          integration_id?: string
          location_id?: string
          source?: string
          tenant_id?: string
          website_clicks?: number | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "gbp_daily_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "integrations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gbp_daily_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gbp_daily_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      ical_export_tokens: {
        Row: {
          created_at: string
          created_by: string | null
          exclude_source: string | null
          id: string
          last_fetched_at: string | null
          property_key: string
          revoked_at: string | null
          tenant_id: string
          token_hash: string
          workspace_id: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          exclude_source?: string | null
          id?: string
          last_fetched_at?: string | null
          property_key: string
          revoked_at?: string | null
          tenant_id: string
          token_hash: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          exclude_source?: string | null
          id?: string
          last_fetched_at?: string | null
          property_key?: string
          revoked_at?: string | null
          tenant_id?: string
          token_hash?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ical_export_tokens_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ical_export_tokens_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ical_export_tokens_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      ical_feeds: {
        Row: {
          created_at: string
          failures: number
          id: string
          integration_id: string
          label: string
          last_error: string | null
          last_hash: string | null
          last_ok_at: string | null
          property_key: string
          source: string
          tenant_id: string
          timezone: string | null
          url_host: string | null
          url_secret_id: string
          workspace_id: string
        }
        Insert: {
          created_at?: string
          failures?: number
          id?: string
          integration_id: string
          label?: string
          last_error?: string | null
          last_hash?: string | null
          last_ok_at?: string | null
          property_key: string
          source: string
          tenant_id: string
          timezone?: string | null
          url_host?: string | null
          url_secret_id: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          failures?: number
          id?: string
          integration_id?: string
          label?: string
          last_error?: string | null
          last_hash?: string | null
          last_ok_at?: string | null
          property_key?: string
          source?: string
          tenant_id?: string
          timezone?: string | null
          url_host?: string | null
          url_secret_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ical_feeds_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "integrations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ical_feeds_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ical_feeds_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      idempotency_keys: {
        Row: {
          created_at: string
          idem_key: string
          key_id: string
          request_hash: string
          response: Json | null
          status: number | null
          tenant_id: string
        }
        Insert: {
          created_at?: string
          idem_key: string
          key_id: string
          request_hash: string
          response?: Json | null
          status?: number | null
          tenant_id: string
        }
        Update: {
          created_at?: string
          idem_key?: string
          key_id?: string
          request_hash?: string
          response?: Json | null
          status?: number | null
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "idempotency_keys_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      import_jobs: {
        Row: {
          created_at: string
          created_by: string | null
          error_report_path: string | null
          finished_at: string | null
          id: string
          mapping: Json
          mode: string
          object_type: string
          rows_dup: number
          rows_invalid: number
          rows_ok: number
          rows_total: number
          status: string
          storage_path: string | null
          tenant_id: string
          updated_at: string
          workspace_id: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          error_report_path?: string | null
          finished_at?: string | null
          id?: string
          mapping?: Json
          mode?: string
          object_type: string
          rows_dup?: number
          rows_invalid?: number
          rows_ok?: number
          rows_total?: number
          status?: string
          storage_path?: string | null
          tenant_id: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          error_report_path?: string | null
          finished_at?: string | null
          id?: string
          mapping?: Json
          mode?: string
          object_type?: string
          rows_dup?: number
          rows_invalid?: number
          rows_ok?: number
          rows_total?: number
          status?: string
          storage_path?: string | null
          tenant_id?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "import_jobs_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "import_jobs_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      integration_field_maps: {
        Row: {
          conflict_owner: string
          direction: string
          external_field: string
          external_object: string
          id: string
          integration_id: string
          local_column: string
          local_table: string
          sample_value: string | null
          tenant_id: string
          transform: string | null
          workspace_id: string
        }
        Insert: {
          conflict_owner?: string
          direction: string
          external_field: string
          external_object: string
          id?: string
          integration_id: string
          local_column: string
          local_table: string
          sample_value?: string | null
          tenant_id: string
          transform?: string | null
          workspace_id: string
        }
        Update: {
          conflict_owner?: string
          direction?: string
          external_field?: string
          external_object?: string
          id?: string
          integration_id?: string
          local_column?: string
          local_table?: string
          sample_value?: string | null
          tenant_id?: string
          transform?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "integration_field_maps_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "integrations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "integration_field_maps_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "integration_field_maps_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      integrations: {
        Row: {
          auth_method: string | null
          category: string
          config_ref: string | null
          connected_at: string | null
          connected_by: string | null
          connector_id: string | null
          created_at: string
          credential_secret_id: string | null
          direction: string
          disabled_at: string | null
          external_account_id: string | null
          external_account_label: string | null
          health: Json
          id: string
          label: string
          last_error: string | null
          last_sync_at: string | null
          mode: string
          oauth_scopes: string[] | null
          provider: string
          settings: Json
          status: Database["public"]["Enums"]["integration_status"]
          tenant_id: string
          token_expires_at: string | null
          updated_at: string
          webhook_secret_id: string | null
          workspace_id: string
        }
        Insert: {
          auth_method?: string | null
          category: string
          config_ref?: string | null
          connected_at?: string | null
          connected_by?: string | null
          connector_id?: string | null
          created_at?: string
          credential_secret_id?: string | null
          direction: string
          disabled_at?: string | null
          external_account_id?: string | null
          external_account_label?: string | null
          health?: Json
          id?: string
          label: string
          last_error?: string | null
          last_sync_at?: string | null
          mode?: string
          oauth_scopes?: string[] | null
          provider: string
          settings?: Json
          status?: Database["public"]["Enums"]["integration_status"]
          tenant_id: string
          token_expires_at?: string | null
          updated_at?: string
          webhook_secret_id?: string | null
          workspace_id: string
        }
        Update: {
          auth_method?: string | null
          category?: string
          config_ref?: string | null
          connected_at?: string | null
          connected_by?: string | null
          connector_id?: string | null
          created_at?: string
          credential_secret_id?: string | null
          direction?: string
          disabled_at?: string | null
          external_account_id?: string | null
          external_account_label?: string | null
          health?: Json
          id?: string
          label?: string
          last_error?: string | null
          last_sync_at?: string | null
          mode?: string
          oauth_scopes?: string[] | null
          provider?: string
          settings?: Json
          status?: Database["public"]["Enums"]["integration_status"]
          tenant_id?: string
          token_expires_at?: string | null
          updated_at?: string
          webhook_secret_id?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "integrations_connector_id_fkey"
            columns: ["connector_id"]
            isOneToOne: false
            referencedRelation: "connector_catalog"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "integrations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "integrations_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      invitations: {
        Row: {
          accepted_at: string | null
          created_at: string
          email: string
          expires_at: string
          full_name: string | null
          id: string
          invited_by: string | null
          role: Database["public"]["Enums"]["app_role"]
          role_id: string | null
          tenant_id: string
          territory_districts: string[]
          workspace_id: string
        }
        Insert: {
          accepted_at?: string | null
          created_at?: string
          email: string
          expires_at?: string
          full_name?: string | null
          id?: string
          invited_by?: string | null
          role: Database["public"]["Enums"]["app_role"]
          role_id?: string | null
          tenant_id: string
          territory_districts?: string[]
          workspace_id: string
        }
        Update: {
          accepted_at?: string | null
          created_at?: string
          email?: string
          expires_at?: string
          full_name?: string | null
          id?: string
          invited_by?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          role_id?: string | null
          tenant_id?: string
          territory_districts?: string[]
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "invitations_invited_by_fkey"
            columns: ["invited_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invitations_role_id_fkey"
            columns: ["role_id"]
            isOneToOne: false
            referencedRelation: "roles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invitations_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invitations_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      invoice_series: {
        Row: {
          fy: string
          last_seq: number
        }
        Insert: {
          fy: string
          last_seq?: number
        }
        Update: {
          fy?: string
          last_seq?: number
        }
        Relationships: []
      }
      invoices: {
        Row: {
          amount_paise: number
          created_at: string
          gst_paise: number
          id: string
          issued_at: string | null
          number: string
          pdf_path: string | null
          period_end: string
          period_start: string
          sac_code: string
          status: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          amount_paise: number
          created_at?: string
          gst_paise?: number
          id?: string
          issued_at?: string | null
          number: string
          pdf_path?: string | null
          period_end: string
          period_start: string
          sac_code: string
          status?: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          amount_paise?: number
          created_at?: string
          gst_paise?: number
          id?: string
          issued_at?: string | null
          number?: string
          pdf_path?: string | null
          period_end?: string
          period_start?: string
          sac_code?: string
          status?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "invoices_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      job_runs: {
        Row: {
          attempt: number
          error: string | null
          finished_at: string | null
          id: number
          kind: string
          ms: number | null
          msg_id: number | null
          queue: string
          started_at: string
          status: string
          tenant_id: string | null
          workspace_id: string | null
        }
        Insert: {
          attempt?: number
          error?: string | null
          finished_at?: string | null
          id?: never
          kind: string
          ms?: number | null
          msg_id?: number | null
          queue: string
          started_at?: string
          status?: string
          tenant_id?: string | null
          workspace_id?: string | null
        }
        Update: {
          attempt?: number
          error?: string | null
          finished_at?: string | null
          id?: never
          kind?: string
          ms?: number | null
          msg_id?: number | null
          queue?: string
          started_at?: string
          status?: string
          tenant_id?: string | null
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "job_runs_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_runs_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      layouts: {
        Row: {
          id: string
          kind: string
          object_type_id: string
          role_id: string | null
          spec: Json
          tenant_id: string
          updated_at: string
          updated_by: string | null
          version: number
          workspace_id: string | null
        }
        Insert: {
          id?: string
          kind: string
          object_type_id: string
          role_id?: string | null
          spec?: Json
          tenant_id: string
          updated_at?: string
          updated_by?: string | null
          version?: number
          workspace_id?: string | null
        }
        Update: {
          id?: string
          kind?: string
          object_type_id?: string
          role_id?: string | null
          spec?: Json
          tenant_id?: string
          updated_at?: string
          updated_by?: string | null
          version?: number
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "layouts_object_type_id_fkey"
            columns: ["object_type_id"]
            isOneToOne: false
            referencedRelation: "object_types"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "layouts_role_id_fkey"
            columns: ["role_id"]
            isOneToOne: false
            referencedRelation: "roles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "layouts_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "layouts_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      lead_events: {
        Row: {
          anon_id: string | null
          event_name: string
          id: number
          lead_id: string | null
          occurred_at: string
          path: string | null
          props: Json
          tenant_id: string
          utm: Json
          workspace_id: string
        }
        Insert: {
          anon_id?: string | null
          event_name: string
          id?: never
          lead_id?: string | null
          occurred_at?: string
          path?: string | null
          props?: Json
          tenant_id: string
          utm?: Json
          workspace_id: string
        }
        Update: {
          anon_id?: string | null
          event_name?: string
          id?: never
          lead_id?: string | null
          occurred_at?: string
          path?: string | null
          props?: Json
          tenant_id?: string
          utm?: Json
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lead_events_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lead_events_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "v_crm_leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lead_events_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "v_leads_masked"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lead_events_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lead_events_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      leads: {
        Row: {
          account_id: string | null
          assigned_at: string | null
          campaign_id: string | null
          city: string | null
          click_ids: Json
          consent_demo_followup: boolean
          consent_marketing: boolean
          consent_whatsapp: boolean
          contact_id: string | null
          created_at: string
          custom: Json
          deleted_at: string | null
          disqualify_reason: string | null
          district: string | null
          email: string | null
          external_ids: Json
          firm_name: string | null
          first_response_at: string | null
          first_touch_campaign: string | null
          first_touch_channel:
            | Database["public"]["Enums"]["channel_kind"]
            | null
          full_name: string
          id: string
          is_synthetic: boolean
          landing_path: string | null
          last_touch_at: string | null
          last_touch_campaign: string | null
          last_touch_channel: Database["public"]["Enums"]["channel_kind"] | null
          next_step_at: string | null
          owner_id: string | null
          personal_email: boolean
          phone: string | null
          pipeline_id: string | null
          practice_area: string | null
          role_title: string | null
          score: number | null
          score_factors: Json
          source: string
          stage_id: string | null
          status: Database["public"]["Enums"]["lead_status"]
          tenant_id: string
          updated_at: string
          utm: Json
          version: number
          workspace_id: string
        }
        Insert: {
          account_id?: string | null
          assigned_at?: string | null
          campaign_id?: string | null
          city?: string | null
          click_ids?: Json
          consent_demo_followup?: boolean
          consent_marketing?: boolean
          consent_whatsapp?: boolean
          contact_id?: string | null
          created_at?: string
          custom?: Json
          deleted_at?: string | null
          disqualify_reason?: string | null
          district?: string | null
          email?: string | null
          external_ids?: Json
          firm_name?: string | null
          first_response_at?: string | null
          first_touch_campaign?: string | null
          first_touch_channel?:
            | Database["public"]["Enums"]["channel_kind"]
            | null
          full_name: string
          id?: string
          is_synthetic?: boolean
          landing_path?: string | null
          last_touch_at?: string | null
          last_touch_campaign?: string | null
          last_touch_channel?:
            | Database["public"]["Enums"]["channel_kind"]
            | null
          next_step_at?: string | null
          owner_id?: string | null
          personal_email?: boolean
          phone?: string | null
          pipeline_id?: string | null
          practice_area?: string | null
          role_title?: string | null
          score?: number | null
          score_factors?: Json
          source?: string
          stage_id?: string | null
          status?: Database["public"]["Enums"]["lead_status"]
          tenant_id: string
          updated_at?: string
          utm?: Json
          version?: number
          workspace_id: string
        }
        Update: {
          account_id?: string | null
          assigned_at?: string | null
          campaign_id?: string | null
          city?: string | null
          click_ids?: Json
          consent_demo_followup?: boolean
          consent_marketing?: boolean
          consent_whatsapp?: boolean
          contact_id?: string | null
          created_at?: string
          custom?: Json
          deleted_at?: string | null
          disqualify_reason?: string | null
          district?: string | null
          email?: string | null
          external_ids?: Json
          firm_name?: string | null
          first_response_at?: string | null
          first_touch_campaign?: string | null
          first_touch_channel?:
            | Database["public"]["Enums"]["channel_kind"]
            | null
          full_name?: string
          id?: string
          is_synthetic?: boolean
          landing_path?: string | null
          last_touch_at?: string | null
          last_touch_campaign?: string | null
          last_touch_channel?:
            | Database["public"]["Enums"]["channel_kind"]
            | null
          next_step_at?: string | null
          owner_id?: string | null
          personal_email?: boolean
          phone?: string | null
          pipeline_id?: string | null
          practice_area?: string | null
          role_title?: string | null
          score?: number | null
          score_factors?: Json
          source?: string
          stage_id?: string | null
          status?: Database["public"]["Enums"]["lead_status"]
          tenant_id?: string
          updated_at?: string
          utm?: Json
          version?: number
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "leads_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "v_crm_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "v_campaign_perf"
            referencedColumns: ["campaign_id"]
          },
          {
            foreignKeyName: "leads_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "v_campaign_reach_profile"
            referencedColumns: ["campaign_id"]
          },
          {
            foreignKeyName: "leads_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "v_crm_campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "v_contacts_masked"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_pipeline_id_fkey"
            columns: ["pipeline_id"]
            isOneToOne: false
            referencedRelation: "pipelines"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_stage_id_fkey"
            columns: ["stage_id"]
            isOneToOne: false
            referencedRelation: "pipeline_stages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_stage_id_fkey"
            columns: ["stage_id"]
            isOneToOne: false
            referencedRelation: "v_pipeline_summary"
            referencedColumns: ["stage_id"]
          },
          {
            foreignKeyName: "leads_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      linkedin_assets: {
        Row: {
          created_at: string
          external_id: string
          id: string
          integration_id: string | null
          name: string | null
          platform: string
          tenant_id: string
          updated_at: string
          workspace_id: string
        }
        Insert: {
          created_at?: string
          external_id: string
          id?: string
          integration_id?: string | null
          name?: string | null
          platform: string
          tenant_id: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          external_id?: string
          id?: string
          integration_id?: string | null
          name?: string | null
          platform?: string
          tenant_id?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "linkedin_assets_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "integrations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "linkedin_assets_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "linkedin_assets_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      memberships: {
        Row: {
          attributes: Json
          created_at: string
          id: string
          invited_by: string | null
          is_active: boolean
          role: Database["public"]["Enums"]["app_role"]
          role_id: string
          tenant_id: string
          updated_at: string
          user_id: string
          valid_until: string | null
          workspace_id: string
        }
        Insert: {
          attributes?: Json
          created_at?: string
          id?: string
          invited_by?: string | null
          is_active?: boolean
          role: Database["public"]["Enums"]["app_role"]
          role_id: string
          tenant_id: string
          updated_at?: string
          user_id: string
          valid_until?: string | null
          workspace_id: string
        }
        Update: {
          attributes?: Json
          created_at?: string
          id?: string
          invited_by?: string | null
          is_active?: boolean
          role?: Database["public"]["Enums"]["app_role"]
          role_id?: string
          tenant_id?: string
          updated_at?: string
          user_id?: string
          valid_until?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "memberships_role_id_fkey"
            columns: ["role_id"]
            isOneToOne: false
            referencedRelation: "roles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "memberships_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "memberships_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      message_templates: {
        Row: {
          approval_status: string
          body: string
          category: string
          channel: Database["public"]["Enums"]["conv_channel"]
          components: Json
          id: string
          integration_id: string | null
          language: string
          name: string
          provider_template_id: string | null
          rejected_reason: string | null
          status: string
          subject: string | null
          tenant_id: string
          variables: string[]
          workspace_id: string
        }
        Insert: {
          approval_status?: string
          body: string
          category?: string
          channel?: Database["public"]["Enums"]["conv_channel"]
          components?: Json
          id?: string
          integration_id?: string | null
          language?: string
          name: string
          provider_template_id?: string | null
          rejected_reason?: string | null
          status?: string
          subject?: string | null
          tenant_id: string
          variables?: string[]
          workspace_id: string
        }
        Update: {
          approval_status?: string
          body?: string
          category?: string
          channel?: Database["public"]["Enums"]["conv_channel"]
          components?: Json
          id?: string
          integration_id?: string | null
          language?: string
          name?: string
          provider_template_id?: string | null
          rejected_reason?: string | null
          status?: string
          subject?: string | null
          tenant_id?: string
          variables?: string[]
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_templates_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "integrations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "message_templates_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "message_templates_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          ai_insight_id: string | null
          attachments: Json
          body: string | null
          conversation_id: string
          created_at: string
          direction: Database["public"]["Enums"]["msg_direction"]
          error_code: string | null
          error_detail: string | null
          external_id: string | null
          id: string
          is_internal_note: boolean
          sent_by: string | null
          status: Database["public"]["Enums"]["msg_status"]
          status_at: string | null
          subject: string | null
          template_id: string | null
          tenant_id: string
          workspace_id: string
        }
        Insert: {
          ai_insight_id?: string | null
          attachments?: Json
          body?: string | null
          conversation_id: string
          created_at?: string
          direction: Database["public"]["Enums"]["msg_direction"]
          error_code?: string | null
          error_detail?: string | null
          external_id?: string | null
          id?: string
          is_internal_note?: boolean
          sent_by?: string | null
          status?: Database["public"]["Enums"]["msg_status"]
          status_at?: string | null
          subject?: string | null
          template_id?: string | null
          tenant_id: string
          workspace_id: string
        }
        Update: {
          ai_insight_id?: string | null
          attachments?: Json
          body?: string | null
          conversation_id?: string
          created_at?: string
          direction?: Database["public"]["Enums"]["msg_direction"]
          error_code?: string | null
          error_detail?: string | null
          external_id?: string | null
          id?: string
          is_internal_note?: boolean
          sent_by?: string | null
          status?: Database["public"]["Enums"]["msg_status"]
          status_at?: string | null
          subject?: string | null
          template_id?: string | null
          tenant_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_ai_fk"
            columns: ["ai_insight_id"]
            isOneToOne: false
            referencedRelation: "ai_insights"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "v_conversations_masked"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_sent_by_fkey"
            columns: ["sent_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "message_templates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      meta_assets: {
        Row: {
          created_at: string
          external_id: string
          id: string
          integration_id: string | null
          name: string | null
          platform: string
          tenant_id: string
          updated_at: string
          workspace_id: string
        }
        Insert: {
          created_at?: string
          external_id: string
          id?: string
          integration_id?: string | null
          name?: string | null
          platform: string
          tenant_id: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          external_id?: string
          id?: string
          integration_id?: string | null
          name?: string | null
          platform?: string
          tenant_id?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "meta_assets_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "integrations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meta_assets_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meta_assets_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      meta_deletion_requests: {
        Row: {
          completed_at: string | null
          confirmation_code: string
          id: string
          meta_user_id: string
          requested_at: string
          status: string
        }
        Insert: {
          completed_at?: string | null
          confirmation_code: string
          id?: string
          meta_user_id: string
          requested_at?: string
          status?: string
        }
        Update: {
          completed_at?: string | null
          confirmation_code?: string
          id?: string
          meta_user_id?: string
          requested_at?: string
          status?: string
        }
        Relationships: []
      }
      notification_prefs: {
        Row: {
          channels: string[]
          digest: string
          kind: string
          quiet_from: string | null
          quiet_to: string | null
          quiet_tz: string
          user_id: string
          workspace_id: string
        }
        Insert: {
          channels?: string[]
          digest?: string
          kind: string
          quiet_from?: string | null
          quiet_to?: string | null
          quiet_tz?: string
          user_id: string
          workspace_id: string
        }
        Update: {
          channels?: string[]
          digest?: string
          kind?: string
          quiet_from?: string | null
          quiet_to?: string | null
          quiet_tz?: string
          user_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_prefs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_prefs_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_rules: {
        Row: {
          channels: string[]
          conditions: Json
          created_at: string
          enabled: boolean
          event_type: string
          id: string
          recipients: Json
          template: Json
          tenant_id: string
          workspace_id: string
        }
        Insert: {
          channels?: string[]
          conditions?: Json
          created_at?: string
          enabled?: boolean
          event_type: string
          id?: string
          recipients?: Json
          template?: Json
          tenant_id: string
          workspace_id: string
        }
        Update: {
          channels?: string[]
          conditions?: Json
          created_at?: string
          enabled?: boolean
          event_type?: string
          id?: string
          recipients?: Json
          template?: Json
          tenant_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_rules_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_rules_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          actor_id: string | null
          body: Json
          created_at: string
          dedupe_key: string | null
          id: string
          kind: string
          object_id: string | null
          object_type: string | null
          read_at: string | null
          tenant_id: string
          title: Json
          url: string | null
          user_id: string
          workspace_id: string
        }
        Insert: {
          actor_id?: string | null
          body?: Json
          created_at?: string
          dedupe_key?: string | null
          id?: string
          kind: string
          object_id?: string | null
          object_type?: string | null
          read_at?: string | null
          tenant_id: string
          title?: Json
          url?: string | null
          user_id: string
          workspace_id: string
        }
        Update: {
          actor_id?: string | null
          body?: Json
          created_at?: string
          dedupe_key?: string | null
          id?: string
          kind?: string
          object_id?: string | null
          object_type?: string | null
          read_at?: string | null
          tenant_id?: string
          title?: Json
          url?: string | null
          user_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      oauth_states: {
        Row: {
          connector_id: string
          expires_at: string
          redirect_to: string | null
          state_hash: string
          tenant_id: string
          user_id: string
          workspace_id: string
        }
        Insert: {
          connector_id: string
          expires_at: string
          redirect_to?: string | null
          state_hash: string
          tenant_id: string
          user_id: string
          workspace_id: string
        }
        Update: {
          connector_id?: string
          expires_at?: string
          redirect_to?: string | null
          state_hash?: string
          tenant_id?: string
          user_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "oauth_states_connector_id_fkey"
            columns: ["connector_id"]
            isOneToOne: false
            referencedRelation: "connector_catalog"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "oauth_states_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "oauth_states_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      object_types: {
        Row: {
          created_at: string
          icon: string | null
          id: string
          is_enabled: boolean
          json_schema: Json
          key: string
          kind: string
          label: Json
          position: number
          primary_field: string | null
          schema_version: number
          tenant_id: string
          updated_at: string
          workspace_id: string | null
        }
        Insert: {
          created_at?: string
          icon?: string | null
          id?: string
          is_enabled?: boolean
          json_schema?: Json
          key: string
          kind: string
          label?: Json
          position?: number
          primary_field?: string | null
          schema_version?: number
          tenant_id: string
          updated_at?: string
          workspace_id?: string | null
        }
        Update: {
          created_at?: string
          icon?: string | null
          id?: string
          is_enabled?: boolean
          json_schema?: Json
          key?: string
          kind?: string
          label?: Json
          position?: number
          primary_field?: string | null
          schema_version?: number
          tenant_id?: string
          updated_at?: string
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "object_types_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "object_types_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      org_admin_policies: {
        Row: {
          allow_api_keys: boolean
          allow_byok: boolean
          allow_connectors: string[] | null
          allow_custom_objects: boolean
          allow_custom_roles: boolean
          allow_webhooks: boolean
          allowed_modules: string[] | null
          max_custom_fields: number | null
          max_seats: number | null
          max_workspaces: number | null
          tenant_id: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          allow_api_keys?: boolean
          allow_byok?: boolean
          allow_connectors?: string[] | null
          allow_custom_objects?: boolean
          allow_custom_roles?: boolean
          allow_webhooks?: boolean
          allowed_modules?: string[] | null
          max_custom_fields?: number | null
          max_seats?: number | null
          max_workspaces?: number | null
          tenant_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          allow_api_keys?: boolean
          allow_byok?: boolean
          allow_connectors?: string[] | null
          allow_custom_objects?: boolean
          allow_custom_roles?: boolean
          allow_webhooks?: boolean
          allowed_modules?: string[] | null
          max_custom_fields?: number | null
          max_seats?: number | null
          max_workspaces?: number | null
          tenant_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "org_admin_policies_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: true
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          amount_paise: number
          created_at: string
          created_by: string | null
          currency: string
          deal_id: string | null
          external_id: string | null
          failure_code: string | null
          id: string
          integration_id: string | null
          lead_id: string | null
          link_url: string | null
          paid_at: string | null
          provider: string
          raw_ref: string | null
          record_id: string | null
          refunded_paise: number
          status: string
          tenant_id: string
          updated_at: string
          workspace_id: string
        }
        Insert: {
          amount_paise: number
          created_at?: string
          created_by?: string | null
          currency?: string
          deal_id?: string | null
          external_id?: string | null
          failure_code?: string | null
          id?: string
          integration_id?: string | null
          lead_id?: string | null
          link_url?: string | null
          paid_at?: string | null
          provider: string
          raw_ref?: string | null
          record_id?: string | null
          refunded_paise?: number
          status?: string
          tenant_id: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          amount_paise?: number
          created_at?: string
          created_by?: string | null
          currency?: string
          deal_id?: string | null
          external_id?: string | null
          failure_code?: string | null
          id?: string
          integration_id?: string | null
          lead_id?: string | null
          link_url?: string | null
          paid_at?: string | null
          provider?: string
          raw_ref?: string | null
          record_id?: string | null
          refunded_paise?: number
          status?: string
          tenant_id?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payments_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "deals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "v_crm_deals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "v_crm_leads"
            referencedColumns: ["deal_id"]
          },
          {
            foreignKeyName: "payments_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "integrations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "v_crm_leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "v_leads_masked"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_record_id_fkey"
            columns: ["record_id"]
            isOneToOne: false
            referencedRelation: "records"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      permissions: {
        Row: {
          action: string
          description: string
          is_pii: boolean
          key: string
          platform_only: boolean
          resource: string
          support_blocked: boolean
        }
        Insert: {
          action: string
          description?: string
          is_pii?: boolean
          key: string
          platform_only?: boolean
          resource: string
          support_blocked?: boolean
        }
        Update: {
          action?: string
          description?: string
          is_pii?: boolean
          key?: string
          platform_only?: boolean
          resource?: string
          support_blocked?: boolean
        }
        Relationships: []
      }
      pipeline_stages: {
        Row: {
          archived_at: string | null
          color: string | null
          id: string
          is_lost: boolean
          is_won: boolean
          key: string
          label: string
          max_days: number
          name: Json
          outcome: string
          pipeline_id: string
          position: number
          probability: number
          required_fields: string[]
          sla_hours: number | null
          tenant_id: string
          version: number
          workspace_id: string
        }
        Insert: {
          archived_at?: string | null
          color?: string | null
          id?: string
          is_lost?: boolean
          is_won?: boolean
          key: string
          label: string
          max_days?: number
          name?: Json
          outcome?: string
          pipeline_id: string
          position: number
          probability: number
          required_fields?: string[]
          sla_hours?: number | null
          tenant_id: string
          version?: number
          workspace_id: string
        }
        Update: {
          archived_at?: string | null
          color?: string | null
          id?: string
          is_lost?: boolean
          is_won?: boolean
          key?: string
          label?: string
          max_days?: number
          name?: Json
          outcome?: string
          pipeline_id?: string
          position?: number
          probability?: number
          required_fields?: string[]
          sla_hours?: number | null
          tenant_id?: string
          version?: number
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pipeline_stages_pipeline_id_fkey"
            columns: ["pipeline_id"]
            isOneToOne: false
            referencedRelation: "pipelines"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pipeline_stages_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pipeline_stages_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      pipelines: {
        Row: {
          archived_at: string | null
          created_at: string
          id: string
          is_default: boolean
          key: string
          name: Json
          object_type: string
          position: number
          tenant_id: string
          version: number
          workspace_id: string
        }
        Insert: {
          archived_at?: string | null
          created_at?: string
          id?: string
          is_default?: boolean
          key: string
          name?: Json
          object_type: string
          position?: number
          tenant_id: string
          version?: number
          workspace_id: string
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          id?: string
          is_default?: boolean
          key?: string
          name?: Json
          object_type?: string
          position?: number
          tenant_id?: string
          version?: number
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pipelines_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pipelines_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      plans: {
        Row: {
          created_at: string
          id: string
          is_public: boolean
          limits: Json
          modules: string[]
          name: string
          price_paise_monthly: number
          price_paise_yearly: number
        }
        Insert: {
          created_at?: string
          id: string
          is_public?: boolean
          limits?: Json
          modules?: string[]
          name: string
          price_paise_monthly?: number
          price_paise_yearly?: number
        }
        Update: {
          created_at?: string
          id?: string
          is_public?: boolean
          limits?: Json
          modules?: string[]
          name?: string
          price_paise_monthly?: number
          price_paise_yearly?: number
        }
        Relationships: []
      }
      platform_admin_sessions: {
        Row: {
          created_at: string
          last_seen_at: string
          revoked_at: string | null
          revoked_by: string | null
          sid: string
          user_id: string
        }
        Insert: {
          created_at?: string
          last_seen_at?: string
          revoked_at?: string | null
          revoked_by?: string | null
          sid: string
          user_id: string
        }
        Update: {
          created_at?: string
          last_seen_at?: string
          revoked_at?: string | null
          revoked_by?: string | null
          sid?: string
          user_id?: string
        }
        Relationships: []
      }
      platform_admins: {
        Row: {
          created_at: string
          granted_by: string | null
          is_active: boolean
          mfa_required: boolean
          platform_role: string
          user_id: string
        }
        Insert: {
          created_at?: string
          granted_by?: string | null
          is_active?: boolean
          mfa_required?: boolean
          platform_role?: string
          user_id: string
        }
        Update: {
          created_at?: string
          granted_by?: string | null
          is_active?: boolean
          mfa_required?: boolean
          platform_role?: string
          user_id?: string
        }
        Relationships: []
      }
      privacy_requests: {
        Row: {
          completed_at: string | null
          created_at: string
          due_at: string
          export_path: string | null
          handled_by: string | null
          id: string
          kind: string
          lead_id: string | null
          notes: string | null
          received_at: string
          status: string
          subject_ref: string
          tenant_id: string
          updated_at: string
          workspace_id: string
        }
        Insert: {
          completed_at?: string | null
          created_at?: string
          due_at: string
          export_path?: string | null
          handled_by?: string | null
          id?: string
          kind: string
          lead_id?: string | null
          notes?: string | null
          received_at?: string
          status?: string
          subject_ref: string
          tenant_id: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          due_at?: string
          export_path?: string | null
          handled_by?: string | null
          id?: string
          kind?: string
          lead_id?: string | null
          notes?: string | null
          received_at?: string
          status?: string
          subject_ref?: string
          tenant_id?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "privacy_requests_handled_by_fkey"
            columns: ["handled_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "privacy_requests_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "privacy_requests_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "v_crm_leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "privacy_requests_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "v_leads_masked"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "privacy_requests_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "privacy_requests_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          email: string
          full_name: string
          id: string
          is_active: boolean
          language: string
          last_seen_at: string | null
          last_workspace_id: string | null
          phone: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          email: string
          full_name: string
          id: string
          is_active?: boolean
          language?: string
          last_seen_at?: string | null
          last_workspace_id?: string | null
          phone?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string
          full_name?: string
          id?: string
          is_active?: boolean
          language?: string
          last_seen_at?: string | null
          last_workspace_id?: string | null
          phone?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_last_workspace_id_fkey"
            columns: ["last_workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      rate_limits: {
        Row: {
          bucket: string
          count: number
          window_start: string
        }
        Insert: {
          bucket: string
          count?: number
          window_start: string
        }
        Update: {
          bucket?: string
          count?: number
          window_start?: string
        }
        Relationships: []
      }
      record_links: {
        Row: {
          created_at: string
          from_id: string
          from_type: string
          id: string
          relation: string
          tenant_id: string
          to_id: string
          to_type: string
          workspace_id: string
        }
        Insert: {
          created_at?: string
          from_id: string
          from_type: string
          id?: string
          relation?: string
          tenant_id: string
          to_id: string
          to_type: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          from_id?: string
          from_type?: string
          id?: string
          relation?: string
          tenant_id?: string
          to_id?: string
          to_type?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "record_links_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "record_links_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      records: {
        Row: {
          created_at: string
          created_by: string | null
          data: Json
          deleted_at: string | null
          id: string
          object_type_id: string
          owner_id: string | null
          tenant_id: string
          title: string
          updated_at: string
          version: number
          workspace_id: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          data?: Json
          deleted_at?: string | null
          id?: string
          object_type_id: string
          owner_id?: string | null
          tenant_id: string
          title?: string
          updated_at?: string
          version?: number
          workspace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          data?: Json
          deleted_at?: string | null
          id?: string
          object_type_id?: string
          owner_id?: string | null
          tenant_id?: string
          title?: string
          updated_at?: string
          version?: number
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "records_object_type_id_fkey"
            columns: ["object_type_id"]
            isOneToOne: false
            referencedRelation: "object_types"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "records_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "records_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "records_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      relationship_tuples: {
        Row: {
          created_at: string
          created_by: string | null
          expires_at: string | null
          id: string
          object_id: string
          object_type: string
          relation: string
          subject_id: string
          subject_type: string
          tenant_id: string
          workspace_id: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          id?: string
          object_id: string
          object_type: string
          relation: string
          subject_id: string
          subject_type: string
          tenant_id: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          id?: string
          object_id?: string
          object_type?: string
          relation?: string
          subject_id?: string
          subject_type?: string
          tenant_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "relationship_tuples_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "relationship_tuples_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      retention_policies: {
        Row: {
          action: string
          days: number
          object_type: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          action: string
          days: number
          object_type: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          action?: string
          days?: number
          object_type?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "retention_policies_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      reviews: {
        Row: {
          author_name: string | null
          created_at: string
          external_id: string | null
          external_reply: string | null
          external_reply_at: string | null
          id: string
          integration_id: string | null
          rating: number | null
          replied_at: string | null
          reply_approved_at: string | null
          reply_approved_by: string | null
          reply_draft: string | null
          reply_error: string | null
          reply_source: string | null
          reply_status: string
          review_text: string | null
          reviewed_at: string | null
          tenant_id: string
          updated_at: string
          workspace_id: string
        }
        Insert: {
          author_name?: string | null
          created_at?: string
          external_id?: string | null
          external_reply?: string | null
          external_reply_at?: string | null
          id?: string
          integration_id?: string | null
          rating?: number | null
          replied_at?: string | null
          reply_approved_at?: string | null
          reply_approved_by?: string | null
          reply_draft?: string | null
          reply_error?: string | null
          reply_source?: string | null
          reply_status?: string
          review_text?: string | null
          reviewed_at?: string | null
          tenant_id: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          author_name?: string | null
          created_at?: string
          external_id?: string | null
          external_reply?: string | null
          external_reply_at?: string | null
          id?: string
          integration_id?: string | null
          rating?: number | null
          replied_at?: string | null
          reply_approved_at?: string | null
          reply_approved_by?: string | null
          reply_draft?: string | null
          reply_error?: string | null
          reply_source?: string | null
          reply_status?: string
          review_text?: string | null
          reviewed_at?: string | null
          tenant_id?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reviews_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "integrations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      role_permissions: {
        Row: {
          conditions: Json
          field_mask: string[]
          permission_key: string
          role_id: string
          scope: string
        }
        Insert: {
          conditions?: Json
          field_mask?: string[]
          permission_key: string
          role_id: string
          scope: string
        }
        Update: {
          conditions?: Json
          field_mask?: string[]
          permission_key?: string
          role_id?: string
          scope?: string
        }
        Relationships: [
          {
            foreignKeyName: "role_permissions_permission_key_fkey"
            columns: ["permission_key"]
            isOneToOne: false
            referencedRelation: "permissions"
            referencedColumns: ["key"]
          },
          {
            foreignKeyName: "role_permissions_role_id_fkey"
            columns: ["role_id"]
            isOneToOne: false
            referencedRelation: "roles"
            referencedColumns: ["id"]
          },
        ]
      }
      roles: {
        Row: {
          base_role: Database["public"]["Enums"]["app_role"]
          created_at: string
          created_by: string | null
          description: string
          id: string
          is_system: boolean
          key: string
          name: string
          tenant_id: string | null
          updated_at: string
        }
        Insert: {
          base_role: Database["public"]["Enums"]["app_role"]
          created_at?: string
          created_by?: string | null
          description?: string
          id?: string
          is_system?: boolean
          key: string
          name: string
          tenant_id?: string | null
          updated_at?: string
        }
        Update: {
          base_role?: Database["public"]["Enums"]["app_role"]
          created_at?: string
          created_by?: string | null
          description?: string
          id?: string
          is_system?: boolean
          key?: string
          name?: string
          tenant_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "roles_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      sales_targets: {
        Row: {
          id: string
          month: string
          rep_id: string
          target_demos: number
          tenant_id: string
          won_value_inr: number
          workspace_id: string
        }
        Insert: {
          id?: string
          month: string
          rep_id: string
          target_demos?: number
          tenant_id: string
          won_value_inr?: number
          workspace_id: string
        }
        Update: {
          id?: string
          month?: string
          rep_id?: string
          target_demos?: number
          tenant_id?: string
          won_value_inr?: number
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sales_targets_rep_id_fkey"
            columns: ["rep_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_targets_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_targets_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      saved_views: {
        Row: {
          columns: string[]
          created_at: string
          filters: Json
          id: string
          name: string
          object_type_id: string
          owner_id: string | null
          position: number
          sort: Json
          tenant_id: string
          visibility: string
          workspace_id: string
        }
        Insert: {
          columns?: string[]
          created_at?: string
          filters?: Json
          id?: string
          name: string
          object_type_id: string
          owner_id?: string | null
          position?: number
          sort?: Json
          tenant_id: string
          visibility?: string
          workspace_id: string
        }
        Update: {
          columns?: string[]
          created_at?: string
          filters?: Json
          id?: string
          name?: string
          object_type_id?: string
          owner_id?: string | null
          position?: number
          sort?: Json
          tenant_id?: string
          visibility?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "saved_views_object_type_id_fkey"
            columns: ["object_type_id"]
            isOneToOne: false
            referencedRelation: "object_types"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "saved_views_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "saved_views_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "saved_views_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      scheduled_jobs: {
        Row: {
          created_at: string
          cron: string
          enabled: boolean
          id: string
          kind: string
          last_run_at: string | null
          next_run_at: string | null
          payload: Json
          tenant_id: string | null
          tz: string
          workspace_id: string | null
        }
        Insert: {
          created_at?: string
          cron: string
          enabled?: boolean
          id?: string
          kind: string
          last_run_at?: string | null
          next_run_at?: string | null
          payload?: Json
          tenant_id?: string | null
          tz?: string
          workspace_id?: string | null
        }
        Update: {
          created_at?: string
          cron?: string
          enabled?: boolean
          id?: string
          kind?: string
          last_run_at?: string | null
          next_run_at?: string | null
          payload?: Json
          tenant_id?: string | null
          tz?: string
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "scheduled_jobs_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scheduled_jobs_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      social_account_metrics_daily: {
        Row: {
          account_id: string
          captured_at: string
          day: string
          follower_delta: number | null
          followers: number | null
          id: string
          profile_views: number | null
          reach: number | null
          tenant_id: string
          website_clicks: number | null
          workspace_id: string
        }
        Insert: {
          account_id: string
          captured_at?: string
          day: string
          follower_delta?: number | null
          followers?: number | null
          id?: string
          profile_views?: number | null
          reach?: number | null
          tenant_id: string
          website_clicks?: number | null
          workspace_id: string
        }
        Update: {
          account_id?: string
          captured_at?: string
          day?: string
          follower_delta?: number | null
          followers?: number | null
          id?: string
          profile_views?: number | null
          reach?: number | null
          tenant_id?: string
          website_clicks?: number | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "social_account_metrics_daily_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "social_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "social_account_metrics_daily_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "social_account_metrics_daily_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      social_accounts: {
        Row: {
          created_at: string
          display_name: string | null
          external_id: string
          followers: number | null
          id: string
          integration_id: string | null
          last_error: string | null
          last_sync_status: string | null
          last_synced_at: string | null
          platform: string
          tenant_id: string
          updated_at: string
          username: string | null
          workspace_id: string
        }
        Insert: {
          created_at?: string
          display_name?: string | null
          external_id: string
          followers?: number | null
          id?: string
          integration_id?: string | null
          last_error?: string | null
          last_sync_status?: string | null
          last_synced_at?: string | null
          platform: string
          tenant_id: string
          updated_at?: string
          username?: string | null
          workspace_id: string
        }
        Update: {
          created_at?: string
          display_name?: string | null
          external_id?: string
          followers?: number | null
          id?: string
          integration_id?: string | null
          last_error?: string | null
          last_sync_status?: string | null
          last_synced_at?: string | null
          platform?: string
          tenant_id?: string
          updated_at?: string
          username?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "social_accounts_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "integrations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "social_accounts_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "social_accounts_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      social_post_metrics_daily: {
        Row: {
          captured_at: string
          comments: number | null
          day: string
          engagement_rate: number | null
          id: string
          impressions: number | null
          likes: number | null
          link_clicks: number | null
          post_id: string
          reach: number | null
          saves: number | null
          shares: number | null
          tenant_id: string
          video_views: number | null
          workspace_id: string
        }
        Insert: {
          captured_at?: string
          comments?: number | null
          day: string
          engagement_rate?: number | null
          id?: string
          impressions?: number | null
          likes?: number | null
          link_clicks?: number | null
          post_id: string
          reach?: number | null
          saves?: number | null
          shares?: number | null
          tenant_id: string
          video_views?: number | null
          workspace_id: string
        }
        Update: {
          captured_at?: string
          comments?: number | null
          day?: string
          engagement_rate?: number | null
          id?: string
          impressions?: number | null
          likes?: number | null
          link_clicks?: number | null
          post_id?: string
          reach?: number | null
          saves?: number | null
          shares?: number | null
          tenant_id?: string
          video_views?: number | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "social_post_metrics_daily_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "social_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "social_post_metrics_daily_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "social_post_metrics_daily_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      social_posts: {
        Row: {
          account_id: string
          caption: string | null
          created_at: string
          external_id: string
          id: string
          kind: string
          media_url: string | null
          permalink: string | null
          posted_at: string | null
          status: string
          tenant_id: string
          updated_at: string
          workspace_id: string
        }
        Insert: {
          account_id: string
          caption?: string | null
          created_at?: string
          external_id: string
          id?: string
          kind?: string
          media_url?: string | null
          permalink?: string | null
          posted_at?: string | null
          status?: string
          tenant_id: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          account_id?: string
          caption?: string | null
          created_at?: string
          external_id?: string
          id?: string
          kind?: string
          media_url?: string | null
          permalink?: string | null
          posted_at?: string | null
          status?: string
          tenant_id?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "social_posts_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "social_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "social_posts_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "social_posts_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      support_sessions: {
        Row: {
          admin_id: string
          ended_at: string | null
          expires_at: string
          id: string
          mode: string
          reason: string
          started_at: string
          tenant_id: string
          workspace_id: string
        }
        Insert: {
          admin_id: string
          ended_at?: string | null
          expires_at: string
          id?: string
          mode?: string
          reason: string
          started_at?: string
          tenant_id: string
          workspace_id: string
        }
        Update: {
          admin_id?: string
          ended_at?: string | null
          expires_at?: string
          id?: string
          mode?: string
          reason?: string
          started_at?: string
          tenant_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_sessions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "support_sessions_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      sync_cursors: {
        Row: {
          cursor: Json | null
          integration_id: string
          stream: string
          updated_at: string
        }
        Insert: {
          cursor?: Json | null
          integration_id: string
          stream: string
          updated_at?: string
        }
        Update: {
          cursor?: Json | null
          integration_id?: string
          stream?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sync_cursors_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "integrations"
            referencedColumns: ["id"]
          },
        ]
      }
      sync_runs: {
        Row: {
          error: string | null
          finished_at: string | null
          id: number
          integration_id: string | null
          job_run_id: number | null
          kind: string
          mode: string | null
          payload_sample: Json | null
          rows_in: number
          rows_out: number
          rows_rejected: number
          started_at: string
          started_by: string | null
          status: Database["public"]["Enums"]["sync_status"]
          stream: string | null
          tenant_id: string
          workspace_id: string
        }
        Insert: {
          error?: string | null
          finished_at?: string | null
          id?: never
          integration_id?: string | null
          job_run_id?: number | null
          kind?: string
          mode?: string | null
          payload_sample?: Json | null
          rows_in?: number
          rows_out?: number
          rows_rejected?: number
          started_at?: string
          started_by?: string | null
          status?: Database["public"]["Enums"]["sync_status"]
          stream?: string | null
          tenant_id: string
          workspace_id: string
        }
        Update: {
          error?: string | null
          finished_at?: string | null
          id?: never
          integration_id?: string | null
          job_run_id?: number | null
          kind?: string
          mode?: string | null
          payload_sample?: Json | null
          rows_in?: number
          rows_out?: number
          rows_rejected?: number
          started_at?: string
          started_by?: string | null
          status?: Database["public"]["Enums"]["sync_status"]
          stream?: string | null
          tenant_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sync_runs_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "integrations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sync_runs_job_run_id_fkey"
            columns: ["job_run_id"]
            isOneToOne: false
            referencedRelation: "job_runs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sync_runs_job_run_id_fkey"
            columns: ["job_run_id"]
            isOneToOne: false
            referencedRelation: "v_job_runs_tenant"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sync_runs_started_by_fkey"
            columns: ["started_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sync_runs_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sync_runs_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      tasks: {
        Row: {
          assignee_id: string | null
          completed_at: string | null
          created_at: string
          created_by: string | null
          custom: Json
          deal_id: string | null
          due_at: string
          id: string
          kind: string
          lead_id: string | null
          priority: number
          status: Database["public"]["Enums"]["task_status"]
          tenant_id: string
          title: string
          updated_at: string
          version: number
          workspace_id: string
        }
        Insert: {
          assignee_id?: string | null
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          custom?: Json
          deal_id?: string | null
          due_at: string
          id?: string
          kind?: string
          lead_id?: string | null
          priority?: number
          status?: Database["public"]["Enums"]["task_status"]
          tenant_id: string
          title: string
          updated_at?: string
          version?: number
          workspace_id: string
        }
        Update: {
          assignee_id?: string | null
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          custom?: Json
          deal_id?: string | null
          due_at?: string
          id?: string
          kind?: string
          lead_id?: string | null
          priority?: number
          status?: Database["public"]["Enums"]["task_status"]
          tenant_id?: string
          title?: string
          updated_at?: string
          version?: number
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tasks_assignee_id_fkey"
            columns: ["assignee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "deals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "v_crm_deals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "v_crm_leads"
            referencedColumns: ["deal_id"]
          },
          {
            foreignKeyName: "tasks_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "v_crm_leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "v_leads_masked"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      team_members: {
        Row: {
          is_manager: boolean
          team_id: string
          user_id: string
        }
        Insert: {
          is_manager?: boolean
          team_id: string
          user_id: string
        }
        Update: {
          is_manager?: boolean
          team_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_members_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      teams: {
        Row: {
          created_at: string
          id: string
          name: string
          parent_team_id: string | null
          tenant_id: string
          workspace_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
          parent_team_id?: string | null
          tenant_id: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          parent_team_id?: string | null
          tenant_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "teams_parent_team_id_fkey"
            columns: ["parent_team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teams_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teams_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_config: {
        Row: {
          config: Json
          tenant_id: string
          updated_at: string
          updated_by: string | null
          version: number
        }
        Insert: {
          config?: Json
          tenant_id: string
          updated_at?: string
          updated_by?: string | null
          version?: number
        }
        Update: {
          config?: Json
          tenant_id?: string
          updated_at?: string
          updated_by?: string | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "tenant_config_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: true
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_config_history: {
        Row: {
          actor_label: string | null
          changed_by: string | null
          config: Json
          created_at: string
          id: number
          reason: string | null
          tenant_id: string
          version: number
        }
        Insert: {
          actor_label?: string | null
          changed_by?: string | null
          config: Json
          created_at?: string
          id?: never
          reason?: string | null
          tenant_id: string
          version: number
        }
        Update: {
          actor_label?: string | null
          changed_by?: string | null
          config?: Json
          created_at?: string
          id?: never
          reason?: string | null
          tenant_id?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "tenant_config_history_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenant_subscriptions: {
        Row: {
          billing_address: Json | null
          created_at: string
          current_period_end: string | null
          gstin: string | null
          plan_id: string
          provider: string | null
          provider_subscription_id: string | null
          seats: number | null
          status: string
          tenant_id: string
          trial_ends_at: string | null
          updated_at: string
        }
        Insert: {
          billing_address?: Json | null
          created_at?: string
          current_period_end?: string | null
          gstin?: string | null
          plan_id: string
          provider?: string | null
          provider_subscription_id?: string | null
          seats?: number | null
          status?: string
          tenant_id: string
          trial_ends_at?: string | null
          updated_at?: string
        }
        Update: {
          billing_address?: Json | null
          created_at?: string
          current_period_end?: string | null
          gstin?: string | null
          plan_id?: string
          provider?: string | null
          provider_subscription_id?: string | null
          seats?: number | null
          status?: string
          tenant_id?: string
          trial_ends_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tenant_subscriptions_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tenant_subscriptions_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: true
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      tenants: {
        Row: {
          ai_enabled: Json
          ai_monthly_call_cap: number
          brand_accent: string
          brand_favicon_url: string | null
          brand_logo_dark_url: string | null
          brand_logo_url: string | null
          brand_name: string
          brand_primary: string
          created_at: string
          currency: string
          custom_domain: string | null
          data_region: string
          dpo_contact: Json | null
          email_sender_name: string | null
          id: string
          is_demo: boolean
          name: string
          plan: string
          primary_owner_id: string | null
          privacy_response_days: number
          slug: string
          status: string
          support_email: string | null
          timezone: string
          trial_ends_at: string | null
          updated_at: string
        }
        Insert: {
          ai_enabled?: Json
          ai_monthly_call_cap?: number
          brand_accent?: string
          brand_favicon_url?: string | null
          brand_logo_dark_url?: string | null
          brand_logo_url?: string | null
          brand_name: string
          brand_primary?: string
          created_at?: string
          currency?: string
          custom_domain?: string | null
          data_region?: string
          dpo_contact?: Json | null
          email_sender_name?: string | null
          id?: string
          is_demo?: boolean
          name: string
          plan?: string
          primary_owner_id?: string | null
          privacy_response_days?: number
          slug: string
          status?: string
          support_email?: string | null
          timezone?: string
          trial_ends_at?: string | null
          updated_at?: string
        }
        Update: {
          ai_enabled?: Json
          ai_monthly_call_cap?: number
          brand_accent?: string
          brand_favicon_url?: string | null
          brand_logo_dark_url?: string | null
          brand_logo_url?: string | null
          brand_name?: string
          brand_primary?: string
          created_at?: string
          currency?: string
          custom_domain?: string | null
          data_region?: string
          dpo_contact?: Json | null
          email_sender_name?: string | null
          id?: string
          is_demo?: boolean
          name?: string
          plan?: string
          primary_owner_id?: string | null
          privacy_response_days?: number
          slug?: string
          status?: string
          support_email?: string | null
          timezone?: string
          trial_ends_at?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      territories: {
        Row: {
          district: string
          rep_id: string
          tenant_id: string
          workspace_id: string
        }
        Insert: {
          district: string
          rep_id: string
          tenant_id: string
          workspace_id: string
        }
        Update: {
          district?: string
          rep_id?: string
          tenant_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "territories_rep_id_fkey"
            columns: ["rep_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "territories_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "territories_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      usage_counters: {
        Row: {
          count: number
          metric: string
          period: string
          tenant_id: string
        }
        Insert: {
          count?: number
          metric: string
          period: string
          tenant_id: string
        }
        Update: {
          count?: number
          metric?: string
          period?: string
          tenant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "usage_counters_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      wa_numbers: {
        Row: {
          created_at: string
          display_number: string
          id: string
          integration_id: string | null
          messaging_limit_tier: string | null
          phone_number_id: string
          quality_rating: string
          tenant_id: string
          updated_at: string
          verified_name: string | null
          waba_id: string
          workspace_id: string
        }
        Insert: {
          created_at?: string
          display_number: string
          id?: string
          integration_id?: string | null
          messaging_limit_tier?: string | null
          phone_number_id: string
          quality_rating?: string
          tenant_id: string
          updated_at?: string
          verified_name?: string | null
          waba_id: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          display_number?: string
          id?: string
          integration_id?: string | null
          messaging_limit_tier?: string | null
          phone_number_id?: string
          quality_rating?: string
          tenant_id?: string
          updated_at?: string
          verified_name?: string | null
          waba_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wa_numbers_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "integrations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wa_numbers_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wa_numbers_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      webhook_deliveries: {
        Row: {
          attempt: number
          created_at: string
          endpoint_id: string
          event_id: number | null
          event_type: string
          id: number
          next_attempt_at: string | null
          response_excerpt: string | null
          response_ms: number | null
          response_status: number | null
          status: string
        }
        Insert: {
          attempt?: number
          created_at?: string
          endpoint_id: string
          event_id?: number | null
          event_type: string
          id?: never
          next_attempt_at?: string | null
          response_excerpt?: string | null
          response_ms?: number | null
          response_status?: number | null
          status?: string
        }
        Update: {
          attempt?: number
          created_at?: string
          endpoint_id?: string
          event_id?: number | null
          event_type?: string
          id?: never
          next_attempt_at?: string | null
          response_excerpt?: string | null
          response_ms?: number | null
          response_status?: number | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "webhook_deliveries_endpoint_id_fkey"
            columns: ["endpoint_id"]
            isOneToOne: false
            referencedRelation: "webhook_endpoints"
            referencedColumns: ["id"]
          },
        ]
      }
      webhook_deliveries_p202610: {
        Row: {
          attempt: number
          created_at: string
          endpoint_id: string
          event_id: number | null
          event_type: string
          id: number
          next_attempt_at: string | null
          response_excerpt: string | null
          response_ms: number | null
          response_status: number | null
          status: string
        }
        Insert: {
          attempt?: number
          created_at?: string
          endpoint_id: string
          event_id?: number | null
          event_type: string
          id?: never
          next_attempt_at?: string | null
          response_excerpt?: string | null
          response_ms?: number | null
          response_status?: number | null
          status?: string
        }
        Update: {
          attempt?: number
          created_at?: string
          endpoint_id?: string
          event_id?: number | null
          event_type?: string
          id?: never
          next_attempt_at?: string | null
          response_excerpt?: string | null
          response_ms?: number | null
          response_status?: number | null
          status?: string
        }
        Relationships: []
      }
      webhook_deliveries_p202611: {
        Row: {
          attempt: number
          created_at: string
          endpoint_id: string
          event_id: number | null
          event_type: string
          id: number
          next_attempt_at: string | null
          response_excerpt: string | null
          response_ms: number | null
          response_status: number | null
          status: string
        }
        Insert: {
          attempt?: number
          created_at?: string
          endpoint_id: string
          event_id?: number | null
          event_type: string
          id?: never
          next_attempt_at?: string | null
          response_excerpt?: string | null
          response_ms?: number | null
          response_status?: number | null
          status?: string
        }
        Update: {
          attempt?: number
          created_at?: string
          endpoint_id?: string
          event_id?: number | null
          event_type?: string
          id?: never
          next_attempt_at?: string | null
          response_excerpt?: string | null
          response_ms?: number | null
          response_status?: number | null
          status?: string
        }
        Relationships: []
      }
      webhook_deliveries_p202612: {
        Row: {
          attempt: number
          created_at: string
          endpoint_id: string
          event_id: number | null
          event_type: string
          id: number
          next_attempt_at: string | null
          response_excerpt: string | null
          response_ms: number | null
          response_status: number | null
          status: string
        }
        Insert: {
          attempt?: number
          created_at?: string
          endpoint_id: string
          event_id?: number | null
          event_type: string
          id?: never
          next_attempt_at?: string | null
          response_excerpt?: string | null
          response_ms?: number | null
          response_status?: number | null
          status?: string
        }
        Update: {
          attempt?: number
          created_at?: string
          endpoint_id?: string
          event_id?: number | null
          event_type?: string
          id?: never
          next_attempt_at?: string | null
          response_excerpt?: string | null
          response_ms?: number | null
          response_status?: number | null
          status?: string
        }
        Relationships: []
      }
      webhook_deliveries_p202701: {
        Row: {
          attempt: number
          created_at: string
          endpoint_id: string
          event_id: number | null
          event_type: string
          id: number
          next_attempt_at: string | null
          response_excerpt: string | null
          response_ms: number | null
          response_status: number | null
          status: string
        }
        Insert: {
          attempt?: number
          created_at?: string
          endpoint_id: string
          event_id?: number | null
          event_type: string
          id?: never
          next_attempt_at?: string | null
          response_excerpt?: string | null
          response_ms?: number | null
          response_status?: number | null
          status?: string
        }
        Update: {
          attempt?: number
          created_at?: string
          endpoint_id?: string
          event_id?: number | null
          event_type?: string
          id?: never
          next_attempt_at?: string | null
          response_excerpt?: string | null
          response_ms?: number | null
          response_status?: number | null
          status?: string
        }
        Relationships: []
      }
      webhook_deliveries_p202702: {
        Row: {
          attempt: number
          created_at: string
          endpoint_id: string
          event_id: number | null
          event_type: string
          id: number
          next_attempt_at: string | null
          response_excerpt: string | null
          response_ms: number | null
          response_status: number | null
          status: string
        }
        Insert: {
          attempt?: number
          created_at?: string
          endpoint_id: string
          event_id?: number | null
          event_type: string
          id?: never
          next_attempt_at?: string | null
          response_excerpt?: string | null
          response_ms?: number | null
          response_status?: number | null
          status?: string
        }
        Update: {
          attempt?: number
          created_at?: string
          endpoint_id?: string
          event_id?: number | null
          event_type?: string
          id?: never
          next_attempt_at?: string | null
          response_excerpt?: string | null
          response_ms?: number | null
          response_status?: number | null
          status?: string
        }
        Relationships: []
      }
      webhook_deliveries_p202703: {
        Row: {
          attempt: number
          created_at: string
          endpoint_id: string
          event_id: number | null
          event_type: string
          id: number
          next_attempt_at: string | null
          response_excerpt: string | null
          response_ms: number | null
          response_status: number | null
          status: string
        }
        Insert: {
          attempt?: number
          created_at?: string
          endpoint_id: string
          event_id?: number | null
          event_type: string
          id?: never
          next_attempt_at?: string | null
          response_excerpt?: string | null
          response_ms?: number | null
          response_status?: number | null
          status?: string
        }
        Update: {
          attempt?: number
          created_at?: string
          endpoint_id?: string
          event_id?: number | null
          event_type?: string
          id?: never
          next_attempt_at?: string | null
          response_excerpt?: string | null
          response_ms?: number | null
          response_status?: number | null
          status?: string
        }
        Relationships: []
      }
      webhook_deliveries_p202704: {
        Row: {
          attempt: number
          created_at: string
          endpoint_id: string
          event_id: number | null
          event_type: string
          id: number
          next_attempt_at: string | null
          response_excerpt: string | null
          response_ms: number | null
          response_status: number | null
          status: string
        }
        Insert: {
          attempt?: number
          created_at?: string
          endpoint_id: string
          event_id?: number | null
          event_type: string
          id?: never
          next_attempt_at?: string | null
          response_excerpt?: string | null
          response_ms?: number | null
          response_status?: number | null
          status?: string
        }
        Update: {
          attempt?: number
          created_at?: string
          endpoint_id?: string
          event_id?: number | null
          event_type?: string
          id?: never
          next_attempt_at?: string | null
          response_excerpt?: string | null
          response_ms?: number | null
          response_status?: number | null
          status?: string
        }
        Relationships: []
      }
      webhook_deliveries_p202705: {
        Row: {
          attempt: number
          created_at: string
          endpoint_id: string
          event_id: number | null
          event_type: string
          id: number
          next_attempt_at: string | null
          response_excerpt: string | null
          response_ms: number | null
          response_status: number | null
          status: string
        }
        Insert: {
          attempt?: number
          created_at?: string
          endpoint_id: string
          event_id?: number | null
          event_type: string
          id?: never
          next_attempt_at?: string | null
          response_excerpt?: string | null
          response_ms?: number | null
          response_status?: number | null
          status?: string
        }
        Update: {
          attempt?: number
          created_at?: string
          endpoint_id?: string
          event_id?: number | null
          event_type?: string
          id?: never
          next_attempt_at?: string | null
          response_excerpt?: string | null
          response_ms?: number | null
          response_status?: number | null
          status?: string
        }
        Relationships: []
      }
      webhook_deliveries_p202706: {
        Row: {
          attempt: number
          created_at: string
          endpoint_id: string
          event_id: number | null
          event_type: string
          id: number
          next_attempt_at: string | null
          response_excerpt: string | null
          response_ms: number | null
          response_status: number | null
          status: string
        }
        Insert: {
          attempt?: number
          created_at?: string
          endpoint_id: string
          event_id?: number | null
          event_type: string
          id?: never
          next_attempt_at?: string | null
          response_excerpt?: string | null
          response_ms?: number | null
          response_status?: number | null
          status?: string
        }
        Update: {
          attempt?: number
          created_at?: string
          endpoint_id?: string
          event_id?: number | null
          event_type?: string
          id?: never
          next_attempt_at?: string | null
          response_excerpt?: string | null
          response_ms?: number | null
          response_status?: number | null
          status?: string
        }
        Relationships: []
      }
      webhook_deliveries_p202707: {
        Row: {
          attempt: number
          created_at: string
          endpoint_id: string
          event_id: number | null
          event_type: string
          id: number
          next_attempt_at: string | null
          response_excerpt: string | null
          response_ms: number | null
          response_status: number | null
          status: string
        }
        Insert: {
          attempt?: number
          created_at?: string
          endpoint_id: string
          event_id?: number | null
          event_type: string
          id?: never
          next_attempt_at?: string | null
          response_excerpt?: string | null
          response_ms?: number | null
          response_status?: number | null
          status?: string
        }
        Update: {
          attempt?: number
          created_at?: string
          endpoint_id?: string
          event_id?: number | null
          event_type?: string
          id?: never
          next_attempt_at?: string | null
          response_excerpt?: string | null
          response_ms?: number | null
          response_status?: number | null
          status?: string
        }
        Relationships: []
      }
      webhook_deliveries_p202708: {
        Row: {
          attempt: number
          created_at: string
          endpoint_id: string
          event_id: number | null
          event_type: string
          id: number
          next_attempt_at: string | null
          response_excerpt: string | null
          response_ms: number | null
          response_status: number | null
          status: string
        }
        Insert: {
          attempt?: number
          created_at?: string
          endpoint_id: string
          event_id?: number | null
          event_type: string
          id?: never
          next_attempt_at?: string | null
          response_excerpt?: string | null
          response_ms?: number | null
          response_status?: number | null
          status?: string
        }
        Update: {
          attempt?: number
          created_at?: string
          endpoint_id?: string
          event_id?: number | null
          event_type?: string
          id?: never
          next_attempt_at?: string | null
          response_excerpt?: string | null
          response_ms?: number | null
          response_status?: number | null
          status?: string
        }
        Relationships: []
      }
      webhook_deliveries_p202709: {
        Row: {
          attempt: number
          created_at: string
          endpoint_id: string
          event_id: number | null
          event_type: string
          id: number
          next_attempt_at: string | null
          response_excerpt: string | null
          response_ms: number | null
          response_status: number | null
          status: string
        }
        Insert: {
          attempt?: number
          created_at?: string
          endpoint_id: string
          event_id?: number | null
          event_type: string
          id?: never
          next_attempt_at?: string | null
          response_excerpt?: string | null
          response_ms?: number | null
          response_status?: number | null
          status?: string
        }
        Update: {
          attempt?: number
          created_at?: string
          endpoint_id?: string
          event_id?: number | null
          event_type?: string
          id?: never
          next_attempt_at?: string | null
          response_excerpt?: string | null
          response_ms?: number | null
          response_status?: number | null
          status?: string
        }
        Relationships: []
      }
      webhook_deliveries_p202710: {
        Row: {
          attempt: number
          created_at: string
          endpoint_id: string
          event_id: number | null
          event_type: string
          id: number
          next_attempt_at: string | null
          response_excerpt: string | null
          response_ms: number | null
          response_status: number | null
          status: string
        }
        Insert: {
          attempt?: number
          created_at?: string
          endpoint_id: string
          event_id?: number | null
          event_type: string
          id?: never
          next_attempt_at?: string | null
          response_excerpt?: string | null
          response_ms?: number | null
          response_status?: number | null
          status?: string
        }
        Update: {
          attempt?: number
          created_at?: string
          endpoint_id?: string
          event_id?: number | null
          event_type?: string
          id?: never
          next_attempt_at?: string | null
          response_excerpt?: string | null
          response_ms?: number | null
          response_status?: number | null
          status?: string
        }
        Relationships: []
      }
      webhook_deliveries_p202711: {
        Row: {
          attempt: number
          created_at: string
          endpoint_id: string
          event_id: number | null
          event_type: string
          id: number
          next_attempt_at: string | null
          response_excerpt: string | null
          response_ms: number | null
          response_status: number | null
          status: string
        }
        Insert: {
          attempt?: number
          created_at?: string
          endpoint_id: string
          event_id?: number | null
          event_type: string
          id?: never
          next_attempt_at?: string | null
          response_excerpt?: string | null
          response_ms?: number | null
          response_status?: number | null
          status?: string
        }
        Update: {
          attempt?: number
          created_at?: string
          endpoint_id?: string
          event_id?: number | null
          event_type?: string
          id?: never
          next_attempt_at?: string | null
          response_excerpt?: string | null
          response_ms?: number | null
          response_status?: number | null
          status?: string
        }
        Relationships: []
      }
      webhook_deliveries_p202712: {
        Row: {
          attempt: number
          created_at: string
          endpoint_id: string
          event_id: number | null
          event_type: string
          id: number
          next_attempt_at: string | null
          response_excerpt: string | null
          response_ms: number | null
          response_status: number | null
          status: string
        }
        Insert: {
          attempt?: number
          created_at?: string
          endpoint_id: string
          event_id?: number | null
          event_type: string
          id?: never
          next_attempt_at?: string | null
          response_excerpt?: string | null
          response_ms?: number | null
          response_status?: number | null
          status?: string
        }
        Update: {
          attempt?: number
          created_at?: string
          endpoint_id?: string
          event_id?: number | null
          event_type?: string
          id?: never
          next_attempt_at?: string | null
          response_excerpt?: string | null
          response_ms?: number | null
          response_status?: number | null
          status?: string
        }
        Relationships: []
      }
      webhook_endpoints: {
        Row: {
          active: boolean
          consecutive_failures: number
          created_at: string
          created_by: string | null
          description: string | null
          disabled_reason: string | null
          event_types: string[]
          id: string
          last_success_at: string | null
          options: Json
          previous_secret_id: string | null
          secret_id: string | null
          secret_rotated_at: string | null
          tenant_id: string
          url: string
          workspace_id: string
        }
        Insert: {
          active?: boolean
          consecutive_failures?: number
          created_at?: string
          created_by?: string | null
          description?: string | null
          disabled_reason?: string | null
          event_types?: string[]
          id?: string
          last_success_at?: string | null
          options?: Json
          previous_secret_id?: string | null
          secret_id?: string | null
          secret_rotated_at?: string | null
          tenant_id: string
          url: string
          workspace_id: string
        }
        Update: {
          active?: boolean
          consecutive_failures?: number
          created_at?: string
          created_by?: string | null
          description?: string | null
          disabled_reason?: string | null
          event_types?: string[]
          id?: string
          last_success_at?: string | null
          options?: Json
          previous_secret_id?: string | null
          secret_id?: string | null
          secret_rotated_at?: string | null
          tenant_id?: string
          url?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "webhook_endpoints_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "webhook_endpoints_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      webhook_inbox: {
        Row: {
          body: string | null
          connector_id: string
          error: string | null
          headers: Json
          id: number
          integration_id: string | null
          processed_at: string | null
          provider_event_id: string
          received_at: string
          signature_ok: boolean
          status: string
          tenant_id: string | null
          workspace_id: string | null
        }
        Insert: {
          body?: string | null
          connector_id: string
          error?: string | null
          headers?: Json
          id?: never
          integration_id?: string | null
          processed_at?: string | null
          provider_event_id: string
          received_at?: string
          signature_ok?: boolean
          status?: string
          tenant_id?: string | null
          workspace_id?: string | null
        }
        Update: {
          body?: string | null
          connector_id?: string
          error?: string | null
          headers?: Json
          id?: never
          integration_id?: string | null
          processed_at?: string | null
          provider_event_id?: string
          received_at?: string
          signature_ok?: boolean
          status?: string
          tenant_id?: string | null
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "webhook_inbox_connector_id_fkey"
            columns: ["connector_id"]
            isOneToOne: false
            referencedRelation: "connector_catalog"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "webhook_inbox_integration_id_fkey"
            columns: ["integration_id"]
            isOneToOne: false
            referencedRelation: "integrations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "webhook_inbox_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "webhook_inbox_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      workspaces: {
        Row: {
          archived_at: string | null
          business_hours: Json
          created_at: string
          holidays: string[]
          id: string
          is_demo: boolean
          lead_intake_enabled: boolean
          name: string
          region_label: string | null
          sla_first_response_mins: number
          slug: string
          tenant_id: string
          timezone: string
          updated_at: string
        }
        Insert: {
          archived_at?: string | null
          business_hours?: Json
          created_at?: string
          holidays?: string[]
          id?: string
          is_demo?: boolean
          lead_intake_enabled?: boolean
          name: string
          region_label?: string | null
          sla_first_response_mins?: number
          slug: string
          tenant_id: string
          timezone?: string
          updated_at?: string
        }
        Update: {
          archived_at?: string | null
          business_hours?: Json
          created_at?: string
          holidays?: string[]
          id?: string
          is_demo?: boolean
          lead_intake_enabled?: boolean
          name?: string
          region_label?: string | null
          sla_first_response_mins?: number
          slug?: string
          tenant_id?: string
          timezone?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "workspaces_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      v_activity_feed: {
        Row: {
          actor_id: string | null
          actor_kind: string | null
          data: Json | null
          id: number | null
          object_id: string | null
          object_type: string | null
          occurred_at: string | null
          type: string | null
          workspace_id: string | null
        }
        Insert: {
          actor_id?: string | null
          actor_kind?: string | null
          data?: Json | null
          id?: number | null
          object_id?: string | null
          object_type?: string | null
          occurred_at?: string | null
          type?: string | null
          workspace_id?: string | null
        }
        Update: {
          actor_id?: string | null
          actor_kind?: string | null
          data?: Json | null
          id?: number | null
          object_id?: string | null
          object_type?: string | null
          occurred_at?: string | null
          type?: string | null
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "events_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      v_backup_latest: {
        Row: {
          age_hours: number | null
          backup_taken_at: string | null
          check_kind: string | null
          checked_at: string | null
          location: string | null
          pitr_enabled: boolean | null
          retention_days: number | null
          size_bytes: number | null
          status: Database["public"]["Enums"]["backup_status"] | null
          workspace_id: string | null
        }
        Relationships: [
          {
            foreignKeyName: "backup_checks_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      v_campaign_perf: {
        Row: {
          campaign_id: string | null
          channel: Database["public"]["Enums"]["channel_kind"] | null
          click_to_lead: number | null
          clicks: number | null
          cost_per_demo_inr: number | null
          cpl_inr: number | null
          ctr: number | null
          demos: number | null
          engagement_rate: number | null
          impressions: number | null
          interactions: number | null
          leads: number | null
          name: string | null
          platform_crm_gap: number | null
          platform_leads: number | null
          reach: number | null
          revenue_inr: number | null
          roas: number | null
          spend_inr: number | null
          status: string | null
          utm_campaign: string | null
          won_deals: number | null
          workspace_id: string | null
        }
        Relationships: [
          {
            foreignKeyName: "campaigns_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      v_campaign_reach_profile: {
        Row: {
          axis_cost_efficiency: number | null
          axis_ctr: number | null
          axis_engagement: number | null
          axis_lead_rate: number | null
          axis_reach: number | null
          campaign_id: string | null
          channel: Database["public"]["Enums"]["channel_kind"] | null
          name: string | null
          workspace_id: string | null
        }
        Relationships: [
          {
            foreignKeyName: "campaigns_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      v_contacts_masked: {
        Row: {
          account_id: string | null
          created_at: string | null
          display_name: string | null
          email_masked: string | null
          id: string | null
          is_decision_maker: boolean | null
          owner_id: string | null
          phone_masked: string | null
          preferred_language: string | null
          role_title: string | null
          workspace_id: string | null
        }
        Insert: {
          account_id?: string | null
          created_at?: string | null
          display_name?: never
          email_masked?: never
          id?: string | null
          is_decision_maker?: boolean | null
          owner_id?: string | null
          phone_masked?: never
          preferred_language?: string | null
          role_title?: string | null
          workspace_id?: string | null
        }
        Update: {
          account_id?: string | null
          created_at?: string | null
          display_name?: never
          email_masked?: never
          id?: string | null
          is_decision_maker?: boolean | null
          owner_id?: string | null
          phone_masked?: never
          preferred_language?: string | null
          role_title?: string | null
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "contacts_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contacts_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "v_crm_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contacts_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contacts_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      v_conversations_masked: {
        Row: {
          assignee_id: string | null
          channel: Database["public"]["Enums"]["conv_channel"] | null
          contact_id: string | null
          created_at: string | null
          id: string | null
          last_inbound_at: string | null
          last_message_at: string | null
          lead_id: string | null
          status: string | null
          workspace_id: string | null
        }
        Insert: {
          assignee_id?: string | null
          channel?: Database["public"]["Enums"]["conv_channel"] | null
          contact_id?: string | null
          created_at?: string | null
          id?: string | null
          last_inbound_at?: string | null
          last_message_at?: string | null
          lead_id?: string | null
          status?: string | null
          workspace_id?: string | null
        }
        Update: {
          assignee_id?: string | null
          channel?: Database["public"]["Enums"]["conv_channel"] | null
          contact_id?: string | null
          created_at?: string | null
          id?: string | null
          last_inbound_at?: string | null
          last_message_at?: string | null
          lead_id?: string | null
          status?: string | null
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "conversations_assignee_id_fkey"
            columns: ["assignee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "v_contacts_masked"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "v_crm_leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "v_leads_masked"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      v_crm_accounts: {
        Row: {
          city: string | null
          courts: string[] | null
          created_at: string | null
          current_tools: string | null
          district: string | null
          id: string | null
          is_synthetic: boolean | null
          last_activity_at: string | null
          lawyers: number | null
          locality: string | null
          name: string | null
          owner_id: string | null
          practice_areas: string[] | null
          sites_count: number | null
          size: string | null
          status: Database["public"]["Enums"]["customer_status"] | null
          tenant_id: string | null
          website: string | null
          workspace_id: string | null
        }
        Insert: {
          city?: string | null
          courts?: string[] | null
          created_at?: string | null
          current_tools?: string | null
          district?: string | null
          id?: string | null
          is_synthetic?: boolean | null
          last_activity_at?: never
          lawyers?: number | null
          locality?: string | null
          name?: string | null
          owner_id?: string | null
          practice_areas?: string[] | null
          sites_count?: number | null
          size?: string | null
          status?: Database["public"]["Enums"]["customer_status"] | null
          tenant_id?: string | null
          website?: string | null
          workspace_id?: string | null
        }
        Update: {
          city?: string | null
          courts?: string[] | null
          created_at?: string | null
          current_tools?: string | null
          district?: string | null
          id?: string | null
          is_synthetic?: boolean | null
          last_activity_at?: never
          lawyers?: number | null
          locality?: string | null
          name?: string | null
          owner_id?: string | null
          practice_areas?: string[] | null
          sites_count?: number | null
          size?: string | null
          status?: Database["public"]["Enums"]["customer_status"] | null
          tenant_id?: string | null
          website?: string | null
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "accounts_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "accounts_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "accounts_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      v_crm_campaign_days: {
        Row: {
          bounces: number | null
          campaign_id: string | null
          clicks: number | null
          date: string | null
          engagements: number | null
          impressions: number | null
          opens: number | null
          platform_leads: number | null
          reach: number | null
          source: string | null
          spend: number | null
          tenant_id: string | null
          unsubscribes: number | null
          workspace_id: string | null
        }
        Insert: {
          bounces?: number | null
          campaign_id?: string | null
          clicks?: number | null
          date?: string | null
          engagements?: never
          impressions?: number | null
          opens?: number | null
          platform_leads?: number | null
          reach?: number | null
          source?: string | null
          spend?: number | null
          tenant_id?: string | null
          unsubscribes?: number | null
          workspace_id?: string | null
        }
        Update: {
          bounces?: number | null
          campaign_id?: string | null
          clicks?: number | null
          date?: string | null
          engagements?: never
          impressions?: number | null
          opens?: number | null
          platform_leads?: number | null
          reach?: number | null
          source?: string | null
          spend?: number | null
          tenant_id?: string | null
          unsubscribes?: number | null
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "campaign_daily_metrics_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campaign_daily_metrics_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "v_campaign_perf"
            referencedColumns: ["campaign_id"]
          },
          {
            foreignKeyName: "campaign_daily_metrics_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "v_campaign_reach_profile"
            referencedColumns: ["campaign_id"]
          },
          {
            foreignKeyName: "campaign_daily_metrics_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "v_crm_campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campaign_daily_metrics_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campaign_daily_metrics_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      v_crm_campaigns: {
        Row: {
          budget: number | null
          channel: Database["public"]["Enums"]["channel_kind"] | null
          created_at: string | null
          end_date: string | null
          id: string | null
          is_synthetic: boolean | null
          name: string | null
          notes: string | null
          objective: string | null
          owner_id: string | null
          start_date: string | null
          status: string | null
          tenant_id: string | null
          utm_campaign: string | null
          utm_medium: string | null
          utm_source: string | null
          workspace_id: string | null
        }
        Insert: {
          budget?: number | null
          channel?: Database["public"]["Enums"]["channel_kind"] | null
          created_at?: string | null
          end_date?: string | null
          id?: string | null
          is_synthetic?: boolean | null
          name?: string | null
          notes?: string | null
          objective?: string | null
          owner_id?: string | null
          start_date?: string | null
          status?: never
          tenant_id?: string | null
          utm_campaign?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          workspace_id?: string | null
        }
        Update: {
          budget?: number | null
          channel?: Database["public"]["Enums"]["channel_kind"] | null
          created_at?: string | null
          end_date?: string | null
          id?: string | null
          is_synthetic?: boolean | null
          name?: string | null
          notes?: string | null
          objective?: string | null
          owner_id?: string | null
          start_date?: string | null
          status?: never
          tenant_id?: string | null
          utm_campaign?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "campaigns_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campaigns_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campaigns_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      v_crm_deals: {
        Row: {
          account_id: string | null
          competitor: string | null
          created_at: string | null
          expected_close: string | null
          id: string | null
          is_synthetic: boolean | null
          lead_id: string | null
          lost_at: string | null
          lost_reason: string | null
          name: string | null
          next_step: string | null
          next_step_at: string | null
          objections: string[] | null
          owner_id: string | null
          plan: string | null
          probability: number | null
          seats: number | null
          stage: string | null
          stage_entered_at: string | null
          stage_label: string | null
          tenant_id: string | null
          value: number | null
          won_at: string | null
          workspace_id: string | null
        }
        Relationships: [
          {
            foreignKeyName: "deals_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deals_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "v_crm_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deals_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deals_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "v_crm_leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deals_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "v_leads_masked"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deals_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deals_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deals_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      v_crm_leads: {
        Row: {
          account_id: string | null
          campaign_id: string | null
          channel: Database["public"]["Enums"]["channel_kind"] | null
          city: string | null
          consent_demo_followup: boolean | null
          consent_marketing: boolean | null
          consent_whatsapp: boolean | null
          created_at: string | null
          deal_id: string | null
          district: string | null
          email: string | null
          firm_name: string | null
          first_response_mins: number | null
          first_touch: string | null
          first_touch_campaign: string | null
          id: string | null
          is_synthetic: boolean | null
          last_touch: string | null
          last_touch_at: string | null
          last_touch_campaign: string | null
          name: string | null
          next_action: string | null
          next_action_at: string | null
          owner_id: string | null
          personal_email: boolean | null
          phone: string | null
          potential_value: number | null
          score: number | null
          score_factors: Json | null
          stage: string | null
          status: Database["public"]["Enums"]["lead_status"] | null
          tags: string[] | null
          tenant_id: string | null
          title: string | null
          utm: Json | null
          utm_campaign: string | null
          utm_medium: string | null
          utm_source: string | null
          workspace_id: string | null
        }
        Relationships: [
          {
            foreignKeyName: "leads_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "v_crm_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "v_campaign_perf"
            referencedColumns: ["campaign_id"]
          },
          {
            foreignKeyName: "leads_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "v_campaign_reach_profile"
            referencedColumns: ["campaign_id"]
          },
          {
            foreignKeyName: "leads_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "v_crm_campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      v_crm_tasks: {
        Row: {
          completed_at: string | null
          created_at: string | null
          created_by: string | null
          deal_id: string | null
          due_at: string | null
          id: string | null
          kind: string | null
          lead_id: string | null
          owner_id: string | null
          priority: string | null
          status: Database["public"]["Enums"]["task_status"] | null
          tenant_id: string | null
          title: string | null
          workspace_id: string | null
        }
        Insert: {
          completed_at?: string | null
          created_at?: string | null
          created_by?: string | null
          deal_id?: string | null
          due_at?: string | null
          id?: string | null
          kind?: string | null
          lead_id?: string | null
          owner_id?: string | null
          priority?: never
          status?: Database["public"]["Enums"]["task_status"] | null
          tenant_id?: string | null
          title?: string | null
          workspace_id?: string | null
        }
        Update: {
          completed_at?: string | null
          created_at?: string | null
          created_by?: string | null
          deal_id?: string | null
          due_at?: string | null
          id?: string | null
          kind?: string | null
          lead_id?: string | null
          owner_id?: string | null
          priority?: never
          status?: Database["public"]["Enums"]["task_status"] | null
          tenant_id?: string | null
          title?: string | null
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tasks_assignee_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "deals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "v_crm_deals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_deal_id_fkey"
            columns: ["deal_id"]
            isOneToOne: false
            referencedRelation: "v_crm_leads"
            referencedColumns: ["deal_id"]
          },
          {
            foreignKeyName: "tasks_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "v_crm_leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "v_leads_masked"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      v_funnel_daily: {
        Row: {
          day: string | null
          event_name: string | null
          events: number | null
          people: number | null
          workspace_id: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lead_events_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      v_job_runs_tenant: {
        Row: {
          attempt: number | null
          finished_at: string | null
          id: number | null
          kind: string | null
          ms: number | null
          queue: string | null
          started_at: string | null
          status: string | null
          tenant_id: string | null
          workspace_id: string | null
        }
        Insert: {
          attempt?: number | null
          finished_at?: string | null
          id?: number | null
          kind?: string | null
          ms?: number | null
          queue?: string | null
          started_at?: string | null
          status?: string | null
          tenant_id?: string | null
          workspace_id?: string | null
        }
        Update: {
          attempt?: number | null
          finished_at?: string | null
          id?: number | null
          kind?: string | null
          ms?: number | null
          queue?: string | null
          started_at?: string | null
          status?: string | null
          tenant_id?: string | null
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "job_runs_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_runs_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      v_leads_masked: {
        Row: {
          city: string | null
          created_at: string | null
          display_name: string | null
          district: string | null
          email_masked: string | null
          firm_name: string | null
          first_touch_campaign: string | null
          first_touch_channel:
            | Database["public"]["Enums"]["channel_kind"]
            | null
          id: string | null
          owner_id: string | null
          phone_masked: string | null
          role_title: string | null
          score: number | null
          status: Database["public"]["Enums"]["lead_status"] | null
          workspace_id: string | null
        }
        Insert: {
          city?: string | null
          created_at?: string | null
          display_name?: never
          district?: string | null
          email_masked?: never
          firm_name?: string | null
          first_touch_campaign?: string | null
          first_touch_channel?:
            | Database["public"]["Enums"]["channel_kind"]
            | null
          id?: string | null
          owner_id?: string | null
          phone_masked?: never
          role_title?: string | null
          score?: number | null
          status?: Database["public"]["Enums"]["lead_status"] | null
          workspace_id?: string | null
        }
        Update: {
          city?: string | null
          created_at?: string | null
          display_name?: never
          district?: string | null
          email_masked?: never
          firm_name?: string | null
          first_touch_campaign?: string | null
          first_touch_channel?:
            | Database["public"]["Enums"]["channel_kind"]
            | null
          id?: string | null
          owner_id?: string | null
          phone_masked?: never
          role_title?: string | null
          score?: number | null
          status?: Database["public"]["Enums"]["lead_status"] | null
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "leads_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      v_messages_masked: {
        Row: {
          body_masked: string | null
          conversation_id: string | null
          created_at: string | null
          direction: Database["public"]["Enums"]["msg_direction"] | null
          id: string | null
          is_internal_note: boolean | null
          sent_by: string | null
          status: Database["public"]["Enums"]["msg_status"] | null
          workspace_id: string | null
        }
        Insert: {
          body_masked?: never
          conversation_id?: string | null
          created_at?: string | null
          direction?: Database["public"]["Enums"]["msg_direction"] | null
          id?: string | null
          is_internal_note?: boolean | null
          sent_by?: string | null
          status?: Database["public"]["Enums"]["msg_status"] | null
          workspace_id?: string | null
        }
        Update: {
          body_masked?: never
          conversation_id?: string | null
          created_at?: string | null
          direction?: Database["public"]["Enums"]["msg_direction"] | null
          id?: string | null
          is_internal_note?: boolean | null
          sent_by?: string | null
          status?: Database["public"]["Enums"]["msg_status"] | null
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "v_conversations_masked"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_sent_by_fkey"
            columns: ["sent_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      v_pipeline_summary: {
        Row: {
          deals: number | null
          key: string | null
          label: string | null
          position: number | null
          probability: number | null
          stage_id: string | null
          stuck_deals: number | null
          value_inr: number | null
          weighted_value_inr: number | null
          workspace_id: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pipeline_stages_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      v_rep_scorecard: {
        Row: {
          attainment_pct: number | null
          demos_done: number | null
          full_name: string | null
          leads_this_month: number | null
          open_leads: number | null
          rep_id: string | null
          sla_pct_30d: number | null
          target_demos: number | null
          target_won_inr: number | null
          won_value_inr: number | null
          workspace_id: string | null
        }
        Relationships: [
          {
            foreignKeyName: "memberships_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      v_sync_freshness: {
        Row: {
          category: string | null
          error_rate_7d: number | null
          hours_since_sync: number | null
          label: string | null
          last_sync_at: string | null
          provider: string | null
          status: Database["public"]["Enums"]["integration_status"] | null
          workspace_id: string | null
        }
        Insert: {
          category?: string | null
          error_rate_7d?: never
          hours_since_sync?: never
          label?: string | null
          last_sync_at?: string | null
          provider?: string | null
          status?: Database["public"]["Enums"]["integration_status"] | null
          workspace_id?: string | null
        }
        Update: {
          category?: string | null
          error_rate_7d?: never
          hours_since_sync?: never
          label?: string | null
          last_sync_at?: string | null
          provider?: string | null
          status?: Database["public"]["Enums"]["integration_status"] | null
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "integrations_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      v_webhook_inbox_stats: {
        Row: {
          connector_id: string | null
          events: number | null
          last_received_at: string | null
          status: string | null
          workspace_id: string | null
        }
        Relationships: [
          {
            foreignKeyName: "webhook_inbox_connector_id_fkey"
            columns: ["connector_id"]
            isOneToOne: false
            referencedRelation: "connector_catalog"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "webhook_inbox_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      _add_member_or_invite: {
        Args: {
          p_districts: string[]
          p_email: string
          p_full_name: string
          p_role: Database["public"]["Enums"]["app_role"]
          p_role_id?: string
          p_ws: string
        }
        Returns: Json
      }
      admin_create_tenant: {
        Args: {
          p_branding: Json
          p_name: string
          p_owner_email: string
          p_slug: string
          p_workspace_name?: string
        }
        Returns: Json
      }
      admin_session_state: { Args: { p_sid: string }; Returns: string }
      admin_set_connector_availability: {
        Args: {
          p_connector: string
          p_env: string
          p_gate: string
          p_mode: string
          p_note: string
          p_reason: string
        }
        Returns: undefined
      }
      admin_set_org_admin_policy: {
        Args: { p_policy: Json; p_reason: string; p_tenant: string }
        Returns: undefined
      }
      admin_set_tenant_branding: {
        Args: { p_branding: Json; p_reason: string; p_tenant: string }
        Returns: undefined
      }
      admin_set_tenant_config: {
        Args: { p_config: Json; p_reason: string; p_tenant: string }
        Returns: number
      }
      admin_set_tenant_status: {
        Args: { p_reason?: string; p_status: string; p_tenant: string }
        Returns: undefined
      }
      admin_workspace_stats: {
        Args: never
        Returns: {
          created_at: string
          failed_syncs_24h: number
          integrations_attention: number
          last_activity_at: string
          leads_30d: number
          leads_total: number
          members: number
          primary_owner_name: string
          region_label: string
          tenant_id: string
          tenant_name: string
          tenant_status: string
          workspace_id: string
          workspace_name: string
          workspace_slug: string
        }[]
      }
      agent_enqueue: {
        Args: {
          p_agent: string
          p_event?: number
          p_input?: Json
          p_trigger?: string
        }
        Returns: string
      }
      ai_cap_status: {
        Args: { p_tenant: string; p_user?: string }
        Returns: Json
      }
      ai_usage_expire_pending: { Args: never; Returns: number }
      ai_usage_refund: {
        Args: { p_at: string; p_id: number }
        Returns: boolean
      }
      ai_usage_reserve: {
        Args: {
          p_est_in: number
          p_est_out: number
          p_feature: string
          p_kind: string
          p_model: string
          p_provider: string
          p_tenant: string
          p_user: string
          p_workspace: string
        }
        Returns: Json
      }
      ai_usage_settle: {
        Args: {
          p_at: string
          p_cost: number
          p_id: number
          p_in: number
          p_latency: number
          p_out: number
        }
        Returns: boolean
      }
      audit_record: {
        Args: {
          p_action: string
          p_actor_kind: string
          p_detail: Json
          p_impersonation: boolean
          p_ip: string
          p_object_id: string
          p_object_table: string
          p_reason: string
          p_request_id: string
          p_source: string
          p_summary: string
          p_user_agent: string
          p_workspace: string
        }
        Returns: number
      }
      audit_record_server: {
        Args: {
          p_action: string
          p_actor: string
          p_actor_kind: string
          p_detail: Json
          p_ip: string
          p_object_id: string
          p_object_table: string
          p_request_id: string
          p_source: string
          p_summary: string
          p_user_agent: string
          p_workspace: string
        }
        Returns: number
      }
      auth_throttle_hit: {
        Args: {
          p_dim: string
          p_kind: string
          p_limit: number
          p_value: string
          p_window_s: number
        }
        Returns: boolean
      }
      business_due_at: {
        Args: {
          p_days: number[]
          p_end: string
          p_from: string
          p_holidays: string[]
          p_mins: number
          p_start: string
          p_tz: string
        }
        Returns: string
      }
      can_contact: {
        Args: {
          p_lead: string
          p_purpose: Database["public"]["Enums"]["consent_purpose"]
        }
        Returns: boolean
      }
      can_contact_many: {
        Args: {
          p_leads: string[]
          p_purpose: Database["public"]["Enums"]["consent_purpose"]
        }
        Returns: {
          allowed: boolean
          lead_id: string
        }[]
      }
      co_member_ids: { Args: never; Returns: string[] }
      consent_log_for_subject: {
        Args: { p_ref: string; p_workspace: string }
        Returns: {
          action: Database["public"]["Enums"]["consent_action"]
          captured_via: string
          id: number
          lead_id: string | null
          note: string | null
          notice_version: string
          occurred_at: string
          purpose: Database["public"]["Enums"]["consent_purpose"]
          recorded_by: string | null
          subject_ref: string
          tenant_id: string
          workspace_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "consent_log"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      create_workspace: {
        Args: {
          p_name: string
          p_region_label?: string
          p_slug?: string
          p_tenant: string
        }
        Returns: string
      }
      emit_event: {
        Args: {
          p_data?: Json
          p_object_id: string
          p_object_type: string
          p_type: string
        }
        Returns: number
      }
      end_support_session: {
        Args: { p_id?: string; p_workspace_id?: string }
        Returns: number
      }
      erase_lead: {
        Args: { p_lead: string; p_note?: string }
        Returns: undefined
      }
      get_tenant_config: { Args: { p_tenant: string }; Returns: Json }
      get_tenant_config_history: {
        Args: { p_limit?: number; p_tenant: string }
        Returns: Json
      }
      has_active_support_session: { Args: { ws: string }; Returns: boolean }
      has_member_role: {
        Args: { roles: Database["public"]["Enums"]["app_role"][]; ws: string }
        Returns: boolean
      }
      has_ws_role: {
        Args: { roles: Database["public"]["Enums"]["app_role"][]; ws: string }
        Returns: boolean
      }
      invite_member: {
        Args: {
          p_districts?: string[]
          p_email: string
          p_full_name?: string
          p_role: Database["public"]["Enums"]["app_role"]
          p_role_id?: string
          p_ws: string
        }
        Returns: Json
      }
      is_member: { Args: { ws: string }; Returns: boolean }
      is_platform_admin: { Args: never; Returns: boolean }
      member_role_ws_ids: {
        Args: { roles: Database["public"]["Enums"]["app_role"][] }
        Returns: string[]
      }
      member_tenant_ids: { Args: never; Returns: string[] }
      member_ws_ids: { Args: never; Returns: string[] }
      merge_accounts: {
        Args: {
          p_source: string
          p_target: string
          p_v_source: number
          p_v_target: number
        }
        Returns: Json
      }
      move_deal: {
        Args: {
          p_expected_version: number
          p_extra?: Json
          p_id: string
          p_stage: string
        }
        Returns: Json
      }
      my_grants: { Args: { p_ws: string }; Returns: Json }
      my_workspaces: {
        Args: never
        Returns: {
          branding: Json
          is_demo: boolean
          region_label: string
          role: Database["public"]["Enums"]["app_role"]
          support_session_expires_at: string
          tenant_id: string
          tenant_name: string
          tenant_slug: string
          via_support_session: boolean
          workspace_id: string
          workspace_name: string
          workspace_slug: string
        }[]
      }
      owner_tenant_ids: { Args: never; Returns: string[] }
      queue_archive: {
        Args: { p_msg_id: number; p_queue: string }
        Returns: boolean
      }
      queue_delete: {
        Args: { p_msg_id: number; p_queue: string }
        Returns: boolean
      }
      queue_health: { Args: never; Returns: Json }
      queue_read: {
        Args: { p_qty?: number; p_queue: string; p_vt?: number }
        Returns: Json[]
      }
      queue_send: {
        Args: { p_delay?: number; p_msg: Json; p_queue: string }
        Returns: number
      }
      rate_limit_hit: {
        Args: { p_bucket: string; p_limit: number; p_window_s: number }
        Returns: boolean
      }
      realtime_topic_allowed: {
        Args: { p_topic: string; p_write?: boolean }
        Returns: boolean
      }
      register_admin_session: { Args: { p_sid: string }; Returns: undefined }
      revoke_admin_session: { Args: { p_sid: string }; Returns: boolean }
      revoke_admin_sessions: { Args: { p_user_id?: string }; Returns: number }
      role_ws_ids: {
        Args: { roles: Database["public"]["Enums"]["app_role"][] }
        Returns: string[]
      }
      save_pipeline_stages: {
        Args: { p_pipeline: string; p_stages: Json }
        Returns: Json
      }
      save_role: {
        Args: {
          p_base_role?: Database["public"]["Enums"]["app_role"]
          p_description?: string
          p_expected_updated_at?: string
          p_name: string
          p_perms: Json
          p_role: string
          p_tenant?: string
        }
        Returns: Json
      }
      seed_hospitality_booking: { Args: { p_tenant: string }; Returns: boolean }
      seed_workspace_defaults: { Args: { p_ws: string }; Returns: undefined }
      start_support_session: {
        Args: {
          p_minutes?: number
          p_mode?: string
          p_reason: string
          p_workspace_id: string
        }
        Returns: string
      }
      submit_lead: {
        Args: {
          p_anon_id?: string
          p_city?: string
          p_click_ids?: Json
          p_consent_followup?: boolean
          p_consent_marketing?: boolean
          p_consent_whatsapp?: boolean
          p_district?: string
          p_email: string
          p_firm_name?: string
          p_full_name: string
          p_landing_path?: string
          p_notice_version?: string
          p_phone?: string
          p_practice_area?: string
          p_role_title?: string
          p_utm?: Json
          p_workspace: string
        }
        Returns: string
      }
      suppression_add: {
        Args: {
          p_email: string
          p_lead: string
          p_reason: string
          p_source: string
          p_workspace: string
        }
        Returns: boolean
      }
      suppression_check: {
        Args: { p_email: string; p_workspace: string }
        Returns: boolean
      }
      tenant_branding: {
        Args: { p_domain?: string; p_slug?: string }
        Returns: {
          brand_accent: string
          brand_favicon_url: string
          brand_logo_dark_url: string
          brand_logo_url: string
          brand_name: string
          brand_primary: string
          slug: string
        }[]
      }
      tenant_entitlements: { Args: { p_tenant: string }; Returns: Json }
      track_event: {
        Args: {
          p_anon_id: string
          p_event_name: string
          p_path?: string
          p_props?: Json
          p_utm?: Json
          p_workspace: string
        }
        Returns: undefined
      }
      usage_bump: {
        Args: { p_metric: string; p_n?: number; p_tenant?: string }
        Returns: number
      }
      usage_set: {
        Args: { p_metric: string; p_tenant: string; p_value: number }
        Returns: undefined
      }
      vault_delete_secret: { Args: { p_id: string }; Returns: undefined }
      vault_get_secret: { Args: { p_id: string }; Returns: string }
      vault_put_secret: {
        Args: { p_desc?: string; p_name: string; p_secret: string }
        Returns: string
      }
      webhook_bump_failures: {
        Args: { p_endpoint: string; p_ok: boolean }
        Returns: number
      }
      ws_role: {
        Args: { ws: string }
        Returns: Database["public"]["Enums"]["app_role"]
      }
    }
    Enums: {
      activity_kind: "call" | "whatsapp" | "email" | "meeting" | "note"
      ai_feature:
        | "lead_score"
        | "summary"
        | "next_best_action"
        | "reply_draft"
        | "campaign_digest"
        | "ask_crm"
      ai_status: "draft" | "accepted" | "edited" | "dismissed"
      app_role:
        | "owner"
        | "sales_manager"
        | "sales_rep"
        | "marketing"
        | "data"
        | "viewer"
      backup_status: "success" | "failed" | "missing" | "unknown"
      channel_kind:
        | "email"
        | "linkedin"
        | "meta"
        | "google_ads"
        | "whatsapp"
        | "organic"
        | "direct"
        | "referral"
        | "event"
        | "other"
      consent_action:
        | "granted"
        | "withdrawn"
        | "erasure_requested"
        | "erasure_completed"
      consent_purpose:
        | "demo_followup"
        | "marketing_email"
        | "whatsapp"
        | "analytics_cookies"
        | "ai_processing"
      conv_channel:
        | "whatsapp"
        | "email"
        | "linkedin"
        | "instagram"
        | "sms"
        | "gbp"
      customer_status: "prospect" | "trial" | "customer" | "churned"
      integration_status:
        | "connected"
        | "showcase"
        | "needs_attention"
        | "error"
        | "not_configured"
        | "sandbox"
        | "disconnected"
      lead_status:
        | "new"
        | "contacted"
        | "qualified"
        | "nurturing"
        | "disqualified"
        | "converted"
      msg_direction: "inbound" | "outbound"
      msg_status:
        | "queued"
        | "simulated"
        | "sent"
        | "delivered"
        | "read"
        | "failed"
        | "received"
        | "pending_template"
      sync_status: "running" | "success" | "partial" | "failed" | "skipped"
      task_status: "open" | "done" | "snoozed" | "cancelled"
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
      activity_kind: ["call", "whatsapp", "email", "meeting", "note"],
      ai_feature: [
        "lead_score",
        "summary",
        "next_best_action",
        "reply_draft",
        "campaign_digest",
        "ask_crm",
      ],
      ai_status: ["draft", "accepted", "edited", "dismissed"],
      app_role: [
        "owner",
        "sales_manager",
        "sales_rep",
        "marketing",
        "data",
        "viewer",
      ],
      backup_status: ["success", "failed", "missing", "unknown"],
      channel_kind: [
        "email",
        "linkedin",
        "meta",
        "google_ads",
        "whatsapp",
        "organic",
        "direct",
        "referral",
        "event",
        "other",
      ],
      consent_action: [
        "granted",
        "withdrawn",
        "erasure_requested",
        "erasure_completed",
      ],
      consent_purpose: [
        "demo_followup",
        "marketing_email",
        "whatsapp",
        "analytics_cookies",
        "ai_processing",
      ],
      conv_channel: [
        "whatsapp",
        "email",
        "linkedin",
        "instagram",
        "sms",
        "gbp",
      ],
      customer_status: ["prospect", "trial", "customer", "churned"],
      integration_status: [
        "connected",
        "showcase",
        "needs_attention",
        "error",
        "not_configured",
        "sandbox",
        "disconnected",
      ],
      lead_status: [
        "new",
        "contacted",
        "qualified",
        "nurturing",
        "disqualified",
        "converted",
      ],
      msg_direction: ["inbound", "outbound"],
      msg_status: [
        "queued",
        "simulated",
        "sent",
        "delivered",
        "read",
        "failed",
        "received",
        "pending_template",
      ],
      sync_status: ["running", "success", "partial", "failed", "skipped"],
      task_status: ["open", "done", "snoozed", "cancelled"],
    },
  },
} as const
