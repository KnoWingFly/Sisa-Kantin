-- Follow-up 2b: create several listings at once (Catatan produksi -> "Buat penawaran dari sisa").
-- Each item is checked by create_listing itself (same rules, same error codes). The batch is one
-- transaction: if any item fails, none is created. The failing item's position (0-based) is put
-- in the error DETAIL so the app can name it; MESSAGE and HINT stay the stable code and rule.
--
-- p_items: [{"menu_item_id": uuid, "quantity": int, "discount_price": int,
--            "pickup_deadline": timestamptz, "cooked_at": timestamptz, "consume_by": timestamptz}, ...]

create function public.create_listings_bulk(p_items jsonb)
returns uuid[]
language plpgsql
security definer
set search_path = ''
as $$
declare
  c_max_items constant integer := 20;
  v_item jsonb;
  v_index integer := 0;
  v_ids uuid[] := '{}';
  v_message text;
  v_hint text;
begin
  if private.current_canteen_id() is null then
    raise exception 'NOT_ALLOWED';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array'
     or jsonb_array_length(p_items) = 0 or jsonb_array_length(p_items) > c_max_items then
    raise exception 'INVALID_INPUT';
  end if;
  if (select count(distinct e ->> 'menu_item_id') from jsonb_array_elements(p_items) e)
     <> jsonb_array_length(p_items) then
    raise exception 'INVALID_INPUT' using hint = 'DUPLICATE_ITEM';
  end if;

  for v_item in select e from jsonb_array_elements(p_items) e loop
    begin
      v_ids := v_ids || public.create_listing(
        p_menu_item_id => (v_item ->> 'menu_item_id')::uuid,
        p_quantity => (v_item ->> 'quantity')::integer,
        p_discount_price => (v_item ->> 'discount_price')::integer,
        p_pickup_deadline => (v_item ->> 'pickup_deadline')::timestamptz,
        p_cooked_at => (v_item ->> 'cooked_at')::timestamptz,
        p_consume_by => (v_item ->> 'consume_by')::timestamptz
      );
    exception
      when invalid_text_representation or invalid_datetime_format or datetime_field_overflow
        or numeric_value_out_of_range then
        raise exception 'INVALID_INPUT' using detail = v_index::text;
      when others then
        get stacked diagnostics v_message = message_text, v_hint = pg_exception_hint;
        raise exception '%', v_message using hint = coalesce(v_hint, ''), detail = v_index::text;
    end;
    v_index := v_index + 1;
  end loop;
  return v_ids;
end;
$$;

revoke all on function public.create_listings_bulk(jsonb) from public, anon;
grant execute on function public.create_listings_bulk(jsonb) to authenticated;
