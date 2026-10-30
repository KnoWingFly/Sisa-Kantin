
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "admin_audit_log": {
                  Row: {
                    "action": string,"actor_id": string | null,"canteen_id": string | null,"created_at": string,"details": NonNullable<Json>,"id": number
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"canteen_id"?: string | null,"created_at"?: string,"details"?: NonNullable<Json>,"id"?: never
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"canteen_id"?: string | null,"created_at"?: string,"details"?: NonNullable<Json>,"id"?: never
                  }
                  Relationships: [
                    {
      foreignKeyName: "admin_audit_log_canteen_id_fkey"
      columns: ["canteen_id"]
isOneToOne: false
      referencedRelation: "canteens"
      referencedColumns: ["id"]
    }
                  ]
                },"ai_usage": {
                  Row: {
                    "created_at": string,"id": number,"kind": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: never,"kind": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: never,"kind"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"canteens": {
                  Row: {
                    "created_at": string,"id": string,"is_active": boolean,"location": string,"login_id": string,"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"is_active"?: boolean,"location"?: string,"login_id"?: string,"name": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"is_active"?: boolean,"location"?: string,"login_id"?: string,"name"?: string
                  }
                  Relationships: [
                    
                  ]
                },"daily_logs": {
                  Row: {
                    "created_at": string,"id": string,"is_simulated": boolean,"leftover": number,"log_date": string,"menu_item_id": string,"produced": number,"sold": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"is_simulated"?: boolean,"leftover"?: never,"log_date": string,"menu_item_id": string,"produced": number,"sold": number,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"is_simulated"?: boolean,"leftover"?: never,"log_date"?: string,"menu_item_id"?: string,"produced"?: number,"sold"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "daily_logs_menu_item_id_fkey"
      columns: ["menu_item_id"]
isOneToOne: false
      referencedRelation: "menu_items"
      referencedColumns: ["id"]
    }
                  ]
                },"listings": {
                  Row: {
                    "canteen_id": string,"created_at": string,"description": string,"discount_price": number,"id": string,"is_simulated": boolean,"menu_item_id": string,"photo_path": string | null,"pickup_deadline": string,"quantity_available": number,"quantity_total": number,"status": Database["public"]['Enums']["listing_status"],"title": string
                  }
                  ComputedFields: never
                  Insert: {
                    "canteen_id": string,"created_at"?: string,"description"?: string,"discount_price": number,"id"?: string,"is_simulated"?: boolean,"menu_item_id": string,"photo_path"?: string | null,"pickup_deadline": string,"quantity_available": number,"quantity_total": number,"status"?: Database["public"]['Enums']["listing_status"],"title": string
                  }
                  Update: {
                    "canteen_id"?: string,"created_at"?: string,"description"?: string,"discount_price"?: number,"id"?: string,"is_simulated"?: boolean,"menu_item_id"?: string,"photo_path"?: string | null,"pickup_deadline"?: string,"quantity_available"?: number,"quantity_total"?: number,"status"?: Database["public"]['Enums']["listing_status"],"title"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "listings_canteen_id_fkey"
      columns: ["canteen_id"]
isOneToOne: false
      referencedRelation: "canteens"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "listings_menu_item_canteen_fkey"
      columns: ["menu_item_id","canteen_id"]
isOneToOne: false
      referencedRelation: "menu_items"
      referencedColumns: ["id","canteen_id"]
    }
                  ]
                },"menu_items": {
                  Row: {
                    "canteen_id": string,"category": string,"created_at": string,"description": string | null,"id": string,"is_active": boolean,"name": string,"normal_price": number,"photo_path": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "canteen_id": string,"category"?: string,"created_at"?: string,"description"?: string | null,"id"?: string,"is_active"?: boolean,"name": string,"normal_price": number,"photo_path"?: string | null
                  }
                  Update: {
                    "canteen_id"?: string,"category"?: string,"created_at"?: string,"description"?: string | null,"id"?: string,"is_active"?: boolean,"name"?: string,"normal_price"?: number,"photo_path"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "menu_items_canteen_id_fkey"
      columns: ["canteen_id"]
isOneToOne: false
      referencedRelation: "canteens"
      referencedColumns: ["id"]
    }
                  ]
                },"orders": {
                  Row: {
                    "created_at": string,"id": string,"listing_id": string,"picked_up_at": string | null,"pickup_code": string,"quantity": number,"status": Database["public"]['Enums']["order_status"],"student_id": string,"unit_discount_price": number,"unit_normal_price": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"listing_id": string,"picked_up_at"?: string | null,"pickup_code": string,"quantity": number,"status"?: Database["public"]['Enums']["order_status"],"student_id": string,"unit_discount_price": number,"unit_normal_price": number
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"listing_id"?: string,"picked_up_at"?: string | null,"pickup_code"?: string,"quantity"?: number,"status"?: Database["public"]['Enums']["order_status"],"student_id"?: string,"unit_discount_price"?: number,"unit_normal_price"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "orders_listing_id_fkey"
      columns: ["listing_id"]
isOneToOne: false
      referencedRelation: "listings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "orders_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"predictions": {
                  Row: {
                    "created_at": string,"id": string,"inputs_simulated": boolean,"menu_item_id": string,"model_version": string,"predicted_leftover": number,"sample_count": number,"suggested_discount_percent": number,"suggested_production": number,"target_date": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"inputs_simulated"?: boolean,"menu_item_id": string,"model_version": string,"predicted_leftover": number,"sample_count"?: number,"suggested_discount_percent": number,"suggested_production": number,"target_date": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"inputs_simulated"?: boolean,"menu_item_id"?: string,"model_version"?: string,"predicted_leftover"?: number,"sample_count"?: number,"suggested_discount_percent"?: number,"suggested_production"?: number,"target_date"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "predictions_menu_item_id_fkey"
      columns: ["menu_item_id"]
isOneToOne: false
      referencedRelation: "menu_items"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "canteen_id": string | null,"created_at": string,"display_name": string,"id": string,"preferred_language": Database["public"]['Enums']["app_language"],"role": Database["public"]['Enums']["user_role"]
                  }
                  ComputedFields: never
                  Insert: {
                    "canteen_id"?: string | null,"created_at"?: string,"display_name": string,"id": string,"preferred_language"?: Database["public"]['Enums']["app_language"],"role"?: Database["public"]['Enums']["user_role"]
                  }
                  Update: {
                    "canteen_id"?: string | null,"created_at"?: string,"display_name"?: string,"id"?: string,"preferred_language"?: Database["public"]['Enums']["app_language"],"role"?: Database["public"]['Enums']["user_role"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "profiles_canteen_id_fkey"
      columns: ["canteen_id"]
isOneToOne: false
      referencedRelation: "canteens"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "admin_activate_canteen":
{ Args: { "p_canteen_id": string }; Returns: undefined
                           },
"admin_canteen_history":
{ Args: { "p_canteen_id": string,"p_limit"?: number }; Returns: {
              "action": string,"actor_name": string,"created_at": string,"details": Json,"id": number
            }[]
                           },
"admin_deactivate_canteen":
{ Args: { "p_canteen_id": string }; Returns: {
              "cancelled_orders": number,"closed_listings": number
            }[]
                           },
"admin_get_canteen":
{ Args: { "p_canteen_id": string }; Returns: {
              "active_listings": number,"active_menu_items": number,"active_portions": number,"created_at": string,"has_account": boolean,"id": string,"is_active": boolean,"last_sign_in_at": string,"location": string,"login_id": string,"name": string,"pending_orders": number,"portions_saved": number,"rupiah_saved": number,"top_items": Json,"weekly_portions": Json
            }[]
                           },
"admin_list_canteens":
{ Args: Record<PropertyKey, never>; Returns: {
              "active_listings": number,"active_portions": number,"created_at": string,"id": string,"is_active": boolean,"last_sign_in_at": string,"location": string,"login_id": string,"name": string
            }[]
                           },
"admin_update_canteen":
{ Args: { "p_canteen_id": string,"p_location": string,"p_name": string }; Returns: undefined
                           },
"cancel_order":
{ Args: { "p_order_id": string }; Returns: undefined
                           },
"confirm_pickup":
{ Args: { "p_code": string }; Returns: {
              "listing_title": string,"order_id": string,"quantity": number,"total_due": number,"unit_discount_price": number
            }[]
                           },
"consume_ai_quota":
{ Args: { "p_kind": string,"p_limit": number,"p_user_id": string }; Returns: boolean
                           },
"create_listing":
{ Args: { "p_description"?: string,"p_discount_price": number,"p_menu_item_id": string,"p_pickup_deadline": string,"p_quantity": number,"p_title"?: string }; Returns: string
                           },
"get_campus_impact":
{ Args: { "p_period"?: string }; Returns: {
              "canteen_id": string,"canteen_name": string,"has_account": boolean,"is_active": boolean,"last_activity_at": string,"last_sign_in_at": string,"picked_up_orders": number,"portions_saved": number,"rupiah_saved": number
            }[]
                           },
"get_canteen_today_summary":
{ Args: Record<PropertyKey, never>; Returns: {
              "leftover": number,"listed_portions": number,"logged_items": number,"picked_up_portions": number,"produced": number,"reserved_portions": number
            }[]
                           },
"get_my_impact":
{ Args: Record<PropertyKey, never>; Returns: {
              "picked_up_orders": number,"portions_saved": number,"rupiah_saved": number
            }[]
                           },
"get_my_orders":
{ Args: Record<PropertyKey, never>; Returns: {
              "canteen_name": string,"created_at": string,"id": string,"listing_id": string,"listing_title": string,"picked_up_at": string,"pickup_code": string,"pickup_deadline": string,"quantity": number,"status": Database["public"]['Enums']["order_status"],"unit_discount_price": number,"unit_normal_price": number
            }[]
                           },
"get_my_weekly_impact":
{ Args: Record<PropertyKey, never>; Returns: {
              "day": string,"portions": number,"rupiah_saved": number
            }[]
                           },
"preview_pickup":
{ Args: { "p_code": string }; Returns: {
              "listing_title": string,"order_id": string,"pickup_deadline": string,"quantity": number,"student_name": string,"total_due": number,"unit_discount_price": number
            }[]
                           },
"reserve_listing":
{ Args: { "p_listing_id": string,"p_quantity": number }; Returns: {
              "order_id": string,"pickup_code": string,"quantity": number,"unit_discount_price": number
            }[]
                           },
"upsert_daily_logs":
{ Args: { "p_entries": Json,"p_log_date": string }; Returns: number
                           }
          }
          Enums: {
            "app_language": "id"|"en","listing_status": "draft"|"active"|"closed"|"expired","order_status": "reserved"|"picked_up"|"expired"|"cancelled","user_role": "student"|"canteen"|"admin"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "app_language": ["id", "en"],"listing_status": ["draft", "active", "closed", "expired"],"order_status": ["reserved", "picked_up", "expired", "cancelled"],"user_role": ["student", "canteen", "admin"]
          }
        }
} as const
