export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5";
  };
  public: {
    Tables: {
      auth_attempts: {
        Row: {
          created_at: string;
          id: string;
          identifier: string;
          success: boolean;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          identifier: string;
          success?: boolean;
        };
        Update: {
          created_at?: string;
          id?: string;
          identifier?: string;
          success?: boolean;
        };
        Relationships: [];
      };
      blocked_users: {
        Row: {
          blocked_id: string;
          blocker_id: string;
          created_at: string;
          id: string;
        };
        ComputedFields: never;
        Insert: {
          blocked_id: string;
          blocker_id: string;
          created_at?: string;
          id?: string;
        };
        Update: {
          blocked_id?: string;
          blocker_id?: string;
          created_at?: string;
          id?: string;
        };
        Relationships: [];
      };
      call_logs: {
        Row: {
          callee_id: string;
          caller_id: string;
          duration_seconds: number;
          ended_at: string | null;
          id: string;
          kind: string;
          started_at: string;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          callee_id: string;
          caller_id: string;
          duration_seconds?: number;
          ended_at?: string | null;
          id?: string;
          kind?: string;
          started_at?: string;
          status?: string;
        };
        Update: {
          callee_id?: string;
          caller_id?: string;
          duration_seconds?: number;
          ended_at?: string | null;
          id?: string;
          kind?: string;
          started_at?: string;
          status?: string;
        };
        Relationships: [];
      };
      chat_settings: {
        Row: {
          disappearing_hours: number;
          pair_key: string;
          updated_at: string;
          updated_by: string | null;
        };
        ComputedFields: never;
        Insert: {
          disappearing_hours?: number;
          pair_key: string;
          updated_at?: string;
          updated_by?: string | null;
        };
        Update: {
          disappearing_hours?: number;
          pair_key?: string;
          updated_at?: string;
          updated_by?: string | null;
        };
        Relationships: [];
      };
      close_friends: {
        Row: {
          created_at: string;
          friend_id: string;
          id: string;
          owner_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          friend_id: string;
          id?: string;
          owner_id: string;
        };
        Update: {
          created_at?: string;
          friend_id?: string;
          id?: string;
          owner_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "close_friends_friend_id_fkey";
            columns: ["friend_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "close_friends_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      custom_emoji: {
        Row: {
          created_at: string;
          id: string;
          profile_id: string;
          url: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          profile_id: string;
          url: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          profile_id?: string;
          url?: string;
        };
        Relationships: [];
      };
      friendships: {
        Row: {
          addressee_id: string;
          created_at: string;
          id: string;
          request_message: string | null;
          requester_id: string;
          responded_at: string | null;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          addressee_id: string;
          created_at?: string;
          id?: string;
          request_message?: string | null;
          requester_id: string;
          responded_at?: string | null;
          status?: string;
        };
        Update: {
          addressee_id?: string;
          created_at?: string;
          id?: string;
          request_message?: string | null;
          requester_id?: string;
          responded_at?: string | null;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "friendships_addressee_id_fkey";
            columns: ["addressee_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "friendships_requester_id_fkey";
            columns: ["requester_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      group_members: {
        Row: {
          group_id: string;
          id: string;
          joined_at: string;
          profile_id: string;
          role: string;
        };
        ComputedFields: never;
        Insert: {
          group_id: string;
          id?: string;
          joined_at?: string;
          profile_id: string;
          role?: string;
        };
        Update: {
          group_id?: string;
          id?: string;
          joined_at?: string;
          profile_id?: string;
          role?: string;
        };
        Relationships: [
          {
            foreignKeyName: "group_members_group_id_fkey";
            columns: ["group_id"];
            isOneToOne: false;
            referencedRelation: "groups";
            referencedColumns: ["id"];
          },
        ];
      };
      group_message_pins: {
        Row: {
          created_at: string;
          group_id: string;
          message_id: string;
          pinned_by: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          group_id: string;
          message_id: string;
          pinned_by: string;
        };
        Update: {
          created_at?: string;
          group_id?: string;
          message_id?: string;
          pinned_by?: string;
        };
        Relationships: [
          {
            foreignKeyName: "group_message_pins_group_id_fkey";
            columns: ["group_id"];
            isOneToOne: false;
            referencedRelation: "groups";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "group_message_pins_message_id_fkey";
            columns: ["message_id"];
            isOneToOne: true;
            referencedRelation: "group_messages";
            referencedColumns: ["id"];
          },
        ];
      };
      group_message_reactions: {
        Row: {
          created_at: string;
          emoji: string;
          id: string;
          message_id: string;
          profile_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          emoji: string;
          id?: string;
          message_id: string;
          profile_id: string;
        };
        Update: {
          created_at?: string;
          emoji?: string;
          id?: string;
          message_id?: string;
          profile_id?: string;
        };
        Relationships: [];
      };
      group_messages: {
        Row: {
          content: string;
          created_at: string;
          deleted_for_everyone: boolean;
          edited_at: string | null;
          group_id: string;
          id: string;
          media_url: string | null;
          message_type: string;
          reply_to_id: string | null;
          sender_id: string;
        };
        ComputedFields: never;
        Insert: {
          content?: string;
          created_at?: string;
          deleted_for_everyone?: boolean;
          edited_at?: string | null;
          group_id: string;
          id?: string;
          media_url?: string | null;
          message_type?: string;
          reply_to_id?: string | null;
          sender_id: string;
        };
        Update: {
          content?: string;
          created_at?: string;
          deleted_for_everyone?: boolean;
          edited_at?: string | null;
          group_id?: string;
          id?: string;
          media_url?: string | null;
          message_type?: string;
          reply_to_id?: string | null;
          sender_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "group_messages_group_id_fkey";
            columns: ["group_id"];
            isOneToOne: false;
            referencedRelation: "groups";
            referencedColumns: ["id"];
          },
        ];
      };
      groups: {
        Row: {
          avatar_url: string | null;
          created_at: string;
          created_by: string;
          description: string | null;
          id: string;
          invite_code: string | null;
          name: string;
          who_can_add: string;
          who_can_send: string;
        };
        ComputedFields: never;
        Insert: {
          avatar_url?: string | null;
          created_at?: string;
          created_by: string;
          description?: string | null;
          id?: string;
          invite_code?: string | null;
          name: string;
          who_can_add?: string;
          who_can_send?: string;
        };
        Update: {
          avatar_url?: string | null;
          created_at?: string;
          created_by?: string;
          description?: string | null;
          id?: string;
          invite_code?: string | null;
          name?: string;
          who_can_add?: string;
          who_can_send?: string;
        };
        Relationships: [];
      };
      message_pins: {
        Row: {
          created_at: string;
          message_id: string;
          pair_key: string;
          pinned_by: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          message_id: string;
          pair_key: string;
          pinned_by: string;
        };
        Update: {
          created_at?: string;
          message_id?: string;
          pair_key?: string;
          pinned_by?: string;
        };
        Relationships: [
          {
            foreignKeyName: "message_pins_message_id_fkey";
            columns: ["message_id"];
            isOneToOne: true;
            referencedRelation: "messages";
            referencedColumns: ["id"];
          },
        ];
      };
      message_reactions: {
        Row: {
          created_at: string;
          emoji: string;
          id: string;
          message_id: string;
          profile_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          emoji: string;
          id?: string;
          message_id: string;
          profile_id: string;
        };
        Update: {
          created_at?: string;
          emoji?: string;
          id?: string;
          message_id?: string;
          profile_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "message_reactions_message_id_fkey";
            columns: ["message_id"];
            isOneToOne: false;
            referencedRelation: "messages";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "message_reactions_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      messages: {
        Row: {
          content: string;
          created_at: string;
          deleted_for_everyone: boolean;
          deleted_for_sender: boolean;
          edited_at: string | null;
          expires_at: string | null;
          id: string;
          is_read: boolean;
          media_url: string | null;
          message_type: string;
          read_at: string | null;
          receiver_id: string;
          reply_story: Json | null;
          reply_to_id: string | null;
          sender_id: string;
        };
        ComputedFields: never;
        Insert: {
          content: string;
          created_at?: string;
          deleted_for_everyone?: boolean;
          deleted_for_sender?: boolean;
          edited_at?: string | null;
          expires_at?: string | null;
          id?: string;
          is_read?: boolean;
          media_url?: string | null;
          message_type?: string;
          read_at?: string | null;
          receiver_id: string;
          reply_story?: Json | null;
          reply_to_id?: string | null;
          sender_id: string;
        };
        Update: {
          content?: string;
          created_at?: string;
          deleted_for_everyone?: boolean;
          deleted_for_sender?: boolean;
          edited_at?: string | null;
          expires_at?: string | null;
          id?: string;
          is_read?: boolean;
          media_url?: string | null;
          message_type?: string;
          read_at?: string | null;
          receiver_id?: string;
          reply_story?: Json | null;
          reply_to_id?: string | null;
          sender_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "messages_receiver_id_fkey";
            columns: ["receiver_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "messages_reply_to_id_fkey";
            columns: ["reply_to_id"];
            isOneToOne: false;
            referencedRelation: "messages";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "messages_sender_id_fkey";
            columns: ["sender_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      }
    notes: {
      Row: {
        content: string;
        created_at: string;
        expires_at: string;
        id: string;
        music: Json | null;
        profile_id: string;
      };
      Insert: {
        content?: string;
        created_at?: string;
        expires_at?: string;
        id?: string;
        music?: Json | null;
        profile_id: string;
      };
      Update: {
        content?: string;
        created_at?: string;
        expires_at?: string;
        id?: string;
        music?: Json | null;
        profile_id?: string;
      };
      Relationships: [
        {
          foreignKeyName: "notes_profile_id_fkey";
          columns: ["profile_id"];
          isOneToOne: false;
          referencedRelation: "profiles";
          referencedColumns: ["id"];
        },
      ];
    };
      notifications: {
        Row: {
          actor_id: string | null;
          created_at: string;
          entity_id: string | null;
          id: string;
          profile_id: string;
          read_at: string | null;
          type: string;
        };
        ComputedFields: never;
        Insert: {
          actor_id?: string | null;
          created_at?: string;
          entity_id?: string | null;
          id?: string;
          profile_id: string;
          read_at?: string | null;
          type: string;
        };
        Update: {
          actor_id?: string | null;
          created_at?: string;
          entity_id?: string | null;
          id?: string;
          profile_id?: string;
          read_at?: string | null;
          type?: string;
        };
        Relationships: [
          {
            foreignKeyName: "notifications_actor_id_fkey";
            columns: ["actor_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "notifications_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      poll_votes: {
        Row: {
          created_at: string;
          id: string;
          message_id: string;
          option_index: number;
          profile_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          message_id: string;
          option_index: number;
          profile_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          message_id?: string;
          option_index?: number;
          profile_id?: string;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          allow_group_add: string;
          friend_request_policy: string;
          last_seen_visibility: string;
          read_receipts_enabled: boolean;
          deleted_at: string | null;
          auth_user_id: string | null;
          banner_url: string | null;
          avatar_url: string | null;
          bio: string | null;
          created_at: string;
          full_name: string;
          id: string;
          is_online: boolean;
          last_seen: string;
          onboarding_completed_at: string | null;
          preferred_language: string;
          spotify_track_artist: string | null;
          username_changed_at: string | null;
          spotify_track_image: string | null;
          spotify_track_title: string | null;
          spotify_track_url: string | null;
          status: string | null;
          status_emoji: string | null;
          coins: number;
          equipped_frame: string | null;
          equipped_nameplate: string | null;
          nitro_until: string | null;
          owned_items: string[];
          username: string;
        };
        ComputedFields: never;
        Insert: {
          allow_group_add?: string;
          friend_request_policy?: string;
          last_seen_visibility?: string;
          read_receipts_enabled?: boolean;
          deleted_at?: string | null;
          auth_user_id?: string | null;
          avatar_url?: string | null;
          banner_url?: string | null;
          bio?: string | null;
          created_at?: string;
          full_name: string;
          id?: string;
          is_online?: boolean;
          last_seen?: string;
          onboarding_completed_at?: string | null;
          preferred_language?: string;
          spotify_track_artist?: string | null;
          username_changed_at?: string | null;
          spotify_track_image?: string | null;
          spotify_track_title?: string | null;
          spotify_track_url?: string | null;
          status?: string | null;
          status_emoji?: string | null;
          coins?: number;
          equipped_frame?: string | null;
          equipped_nameplate?: string | null;
          nitro_until?: string | null;
          owned_items?: string[];
          username: string;
        };
        Update: {
          allow_group_add?: string;
          friend_request_policy?: string;
          last_seen_visibility?: string;
          read_receipts_enabled?: boolean;
          deleted_at?: string | null;
          auth_user_id?: string | null;
          avatar_url?: string | null;
          banner_url?: string | null;
          bio?: string | null;
          created_at?: string;
          full_name?: string;
          id?: string;
          is_online?: boolean;
          last_seen?: string;
          onboarding_completed_at?: string | null;
          preferred_language?: string;
          spotify_track_artist?: string | null;
          username_changed_at?: string | null;
          spotify_track_image?: string | null;
          spotify_track_title?: string | null;
          spotify_track_url?: string | null;
          status?: string | null;
          status_emoji?: string | null;
          coins?: number;
          equipped_frame?: string | null;
          equipped_nameplate?: string | null;
          nitro_until?: string | null;
          owned_items?: string[];
          username?: string;
        };
        Relationships: [];
      };
      recovery_codes: {
        Row: {
          auth_user_id: string;
          code_hash: string;
          created_at: string;
          id: string;
          used_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          auth_user_id: string;
          code_hash: string;
          created_at?: string;
          id?: string;
          used_at?: string | null;
        };
        Update: {
          auth_user_id?: string;
          code_hash?: string;
          created_at?: string;
          id?: string;
          used_at?: string | null;
        };
        Relationships: [];
      };
      reports: {
        Row: {
          created_at: string;
          details: string | null;
          id: string;
          reason: string;
          reported_id: string;
          reporter_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          details?: string | null;
          id?: string;
          reason: string;
          reported_id: string;
          reporter_id: string;
        };
        Update: {
          created_at?: string;
          details?: string | null;
          id?: string;
          reason?: string;
          reported_id?: string;
          reporter_id?: string;
        };
        Relationships: [];
      };
      saved_messages: {
        Row: {
          created_at: string;
          id: string;
          message_id: string;
          profile_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          message_id: string;
          profile_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          message_id?: string;
          profile_id?: string;
        };
        Relationships: [];
      };
      scheduled_messages: {
        Row: {
          content: string;
          created_at: string;
          id: string;
          media_url: string | null;
          message_type: string;
          receiver_id: string;
          scheduled_at: string;
          sender_id: string;
          sent_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          content?: string;
          created_at?: string;
          id?: string;
          media_url?: string | null;
          message_type?: string;
          receiver_id: string;
          scheduled_at: string;
          sender_id: string;
          sent_at?: string | null;
        };
        Update: {
          content?: string;
          created_at?: string;
          id?: string;
          media_url?: string | null;
          message_type?: string;
          receiver_id?: string;
          scheduled_at?: string;
          sender_id?: string;
          sent_at?: string | null;
        };
        Relationships: [];
      };
      stories: {
        Row: {
          audience: string;
          bg_color: string | null;
          caption: string | null;
          created_at: string;
          expires_at: string;
          id: string;
          media_type: string;
          media_url: string | null;
          profile_id: string;
          text_content: string | null;
        };
        ComputedFields: never;
        Insert: {
          audience?: string;
          bg_color?: string | null;
          caption?: string | null;
          created_at?: string;
          expires_at?: string;
          id?: string;
          media_type?: string;
          media_url?: string | null;
          profile_id: string;
          text_content?: string | null;
        };
        Update: {
          audience?: string;
          bg_color?: string | null;
          caption?: string | null;
          created_at?: string;
          expires_at?: string;
          id?: string;
          media_type?: string;
          media_url?: string | null;
          profile_id?: string;
          text_content?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "stories_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      story_excluded_viewers: {
        Row: {
          created_at: string;
          id: string;
          profile_id: string;
          story_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          profile_id: string;
          story_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          profile_id?: string;
          story_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "story_excluded_viewers_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "story_excluded_viewers_story_id_fkey";
            columns: ["story_id"];
            isOneToOne: false;
            referencedRelation: "stories";
            referencedColumns: ["id"];
          },
        ];
      };
      story_reactions: {
        Row: {
          created_at: string;
          emoji: string;
          id: string;
          profile_id: string;
          story_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          emoji?: string;
          id?: string;
          profile_id: string;
          story_id: string;
        };
        Update: {
          created_at?: string;
          emoji?: string;
          id?: string;
          profile_id?: string;
          story_id?: string;
        };
        Relationships: [];
      };
      story_views: {
        Row: {
          id: string;
          story_id: string;
          viewed_at: string;
          viewer_id: string;
        };
        ComputedFields: never;
        Insert: {
          id?: string;
          story_id: string;
          viewed_at?: string;
          viewer_id: string;
        };
        Update: {
          id?: string;
          story_id?: string;
          viewed_at?: string;
          viewer_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "story_views_story_id_fkey";
            columns: ["story_id"];
            isOneToOne: false;
            referencedRelation: "stories";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "story_views_viewer_id_fkey";
            columns: ["viewer_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      view_once_views: {
        Row: {
          message_id: string;
          opened_at: string;
        };
        ComputedFields: never;
        Insert: {
          message_id: string;
          opened_at?: string;
        };
        Update: {
          message_id?: string;
          opened_at?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      activate_nitro: { Args: Record<PropertyKey, never>; Returns: string | null };
      are_friends: { Args: { a: string; b: string }; Returns: boolean };
      dispatch_scheduled_messages: { Args: Record<PropertyKey, never>; Returns: number };
      leaderboard_for: {
        Args: { ids: string[] };
        Returns: { profile_id: string; total: number }[];
      };
      memories_on: {
        Args: { _day: number; _month: number };
        Returns: {
          message_id: string;
          peer_id: string;
          content: string;
          message_type: string;
          media_url: string | null;
          sent_at: string;
        }[];
      };
      purchase_item: { Args: { _item: string; _price: number }; Returns: boolean };
      can_read_media: { Args: { _path: string }; Returns: boolean };
      can_view_story: {
        Args: { _story_id: string; _viewer: string };
        Returns: boolean;
      };
      current_profile_id: { Args: Record<PropertyKey, never>; Returns: string };
      is_blocked_between: { Args: { a: string; b: string }; Returns: boolean };
      is_close_friend: {
        Args: { _owner: string; _viewer: string };
        Returns: boolean;
      };
      is_group_admin: {
        Args: { _group_id: string; _profile_id: string };
        Returns: boolean;
      };
      is_group_member: {
        Args: { _group_id: string; _profile_id: string };
        Returns: boolean;
      };
      join_group_by_invite: { Args: { _code: string }; Returns: string | null };
      is_story_excluded: {
        Args: { _story: string; _viewer: string };
        Returns: boolean;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {},
  },
} as const;
