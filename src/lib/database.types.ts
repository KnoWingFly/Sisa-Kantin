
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
            "ai_usage": {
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
                    "created_at": string,"id": string,"is_active": boolean,"location": string,"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"is_active"?: boolean,"location"?: string,"name": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"is_active"?: boolean,"location"?: string,"name"?: string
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
      foreignKeyName: "listings_menu_item_canteen_fkey"
      columns: ["menu_item_id","canteen_id"]
isOneToOne: false
      referencedRelation: "menu_items"
      referencedColumns: ["id","canteen_id"]
    }
                  ]
                },"menu_items": {
                  Row: {
                    "canteen_id": string,"category": string,"created_at": string,"id": string,"is_active": boolean,"name": string,"normal_price": number
                  }
                  ComputedFields: never
                  Insert: {
                    "canteen_id": string,"category"?: string,"created_at"?: string,"id"?: string,"is_active"?: boolean,"name": string,"normal_price": number
                  }
                  Update: {
                    "canteen_id"?: string,"category"?: string,"created_at"?: string,"id"?: string,"is_active"?: boolean,"name"?: string,"normal_price"?: number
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
            [_ in never]: never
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
