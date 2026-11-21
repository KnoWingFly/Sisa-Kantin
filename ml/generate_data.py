"""
generate_data.py — Deterministic simulated training data for ml-v1.

Usage (from repo root, with the venv active):
  python ml/generate_data.py

Writes: ml/data/daily_logs.csv
Columns: menu_item_id, log_date, produced, sold, is_simulated

WHY THIS EXISTS
---------------
The demo database (supabase/seed.sql) holds 28 days per menu item. With the
ml-v1 validity rule (>= 4 prior same-weekday rows AND >= 7 prior rows), 28 days
of history yields only 8 valid feature rows in total. A model trained on 8 rows
learns nothing useful (it collapses to a constant), so the committed ml-v1 model
is trained on the larger simulated set produced here instead.

Everything in this file is SIMULATED and deterministic (fixed seed, no wall-clock
randomness). No real canteen data is ever used. Every row has is_simulated = true.

You can still train on the real local database history instead:

  psql postgresql://postgres:postgres@127.0.0.1:54322/postgres \
    -c "\\COPY (SELECT menu_item_id, log_date, produced, sold, is_simulated
                 FROM public.daily_logs) TO 'ml/data/daily_logs.csv' CSV HEADER"

That path is useful for a smoke test, but the resulting model will be weak while
the seed stays at 28 days. See ml/README.md.
"""

from __future__ import annotations

import csv
import datetime
import random
from pathlib import Path

DATA_PATH = Path(__file__).parent / "data" / "daily_logs.csv"

SEED = 20261120
ITEMS = 48
DAYS = 150
# Friday leftovers are visibly higher in the seed too; keep the same shape so the
# model transfers to the demo database.
WEEKDAY_BUMP = {0: 1, 1: 0, 2: 0, 3: 1, 4: 5, 5: 2, 6: 0}  # Monday=0


def main() -> None:
    rng = random.Random(SEED)
    end_date = datetime.date.today()
    start_date = end_date - datetime.timedelta(days=DAYS - 1)

    rows: list[dict[str, object]] = []

    for item_index in range(ITEMS):
        item_id = f"f1000000-0000-4000-8000-{item_index:012d}"
        base_produced = rng.randint(18, 44)
        # How well this item sells on a normal day (0.72 - 0.97).
        sell_rate = rng.uniform(0.72, 0.97)
        # A slow drift so the series is not perfectly stationary.
        drift = rng.uniform(-0.0015, 0.0015)

        for day_offset in range(DAYS):
            log_date = start_date + datetime.timedelta(days=day_offset)
            dow = log_date.weekday()

            produced = base_produced + rng.randint(-3, 3)
            produced = max(6, produced)

            rate = min(0.99, max(0.55, sell_rate + drift * day_offset))
            expected_leftover = produced * (1.0 - rate)
            leftover = round(expected_leftover + WEEKDAY_BUMP[dow] + rng.uniform(-1.5, 1.5))
            leftover = max(0, min(produced, leftover))

            rows.append(
                {
                    "menu_item_id": item_id,
                    "log_date": log_date.isoformat(),
                    "produced": produced,
                    "sold": produced - leftover,
                    "is_simulated": "true",
                }
            )

    DATA_PATH.parent.mkdir(parents=True, exist_ok=True)
    with DATA_PATH.open("w", newline="", encoding="utf-8") as fh:
        writer = csv.DictWriter(
            fh,
            fieldnames=["menu_item_id", "log_date", "produced", "sold", "is_simulated"],
        )
        writer.writeheader()
        writer.writerows(rows)

    print(f"Wrote {DATA_PATH}  ({len(rows)} simulated rows, {ITEMS} items, {DAYS} days)")
    print(f"  date range: {start_date.isoformat()} .. {end_date.isoformat()}")
    print("  All rows are simulated (is_simulated = true).")


if __name__ == "__main__":
    main()
