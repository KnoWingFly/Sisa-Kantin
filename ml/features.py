"""
features.py — Feature engineering for ml-v1 (pooled LightGBM predictor).

Mirrors the TypeScript implementation in
supabase/functions/_shared/ml-features.ts exactly.

Features (8), fixed order:
  0  dow                    day-of-week of target_date (Monday=0 ... Sunday=6)
  1  same_dow_last1         leftover of the most recent same-weekday record
  2  same_dow_last2         leftover of the second-most-recent same-weekday record
  3  same_dow_mean4         mean leftover of the last 4 same-weekday records
  4  same_dow_mean_produced4 mean produced of the last 4 same-weekday records
  5  same_dow_mean_sold4    mean sold of the last 4 same-weekday records
  6  recent7_mean_leftover  mean leftover of the most recent 7 log days
  7  window_mean_leftover   mean leftover over the entire 84-day window

Validity: a row is valid only when
  - there are at least 4 same-weekday records (strictly before target_date and
    within the 84-day window ending before target_date)
  - there are at least 7 log records in total in the same window

Window: logs strictly before target_date AND with log_date >= target_date - 84 days
(Asia/Jakarta calendar dates; since log_dates are already date-only strings the
timezone does not change comparisons).
"""

from __future__ import annotations

import datetime
from typing import Optional

import pandas as pd

FEATURE_NAMES = [
    "dow",
    "same_dow_last1",
    "same_dow_last2",
    "same_dow_mean4",
    "same_dow_mean_produced4",
    "same_dow_mean_sold4",
    "recent7_mean_leftover",
    "window_mean_leftover",
]

WINDOW_DAYS = 84
MIN_SAME_DOW = 4
MIN_TOTAL = 7


def _iso_to_date(s: str) -> datetime.date:
    return datetime.date.fromisoformat(str(s)[:10])


def build_features(
    logs: pd.DataFrame,  # columns: log_date (str/date), produced (int), sold (int)
    target_date_str: str,
) -> Optional[list[float]]:
    """Return a list of 8 feature values, or None if the row is invalid."""
    target = _iso_to_date(target_date_str)
    window_start = target - datetime.timedelta(days=WINDOW_DAYS)

    # Filter: strictly before target, within the 84-day window
    mask = logs["log_date"].apply(_iso_to_date)
    valid = logs[(mask >= window_start) & (mask < target)].copy()
    if len(valid) == 0:
        return None

    valid = valid.copy()
    valid["_date"] = valid["log_date"].apply(_iso_to_date)
    valid["leftover"] = valid["produced"] - valid["sold"]
    # Sort chronologically ascending for slicing (most-recent = last)
    valid = valid.sort_values("_date").reset_index(drop=True)

    total_count = len(valid)

    # Day-of-week (Python: Monday=0 ... Sunday=6)
    target_dow = target.weekday()

    # Same-weekday records (ascending date)
    same_dow = valid[valid["_date"].apply(lambda d: d.weekday()) == target_dow]

    if len(same_dow) < MIN_SAME_DOW or total_count < MIN_TOTAL:
        return None

    # Last 4 same-weekday records
    last4 = same_dow.tail(4)
    last4_leftovers = last4["leftover"].tolist()
    last4_produced = last4["produced"].tolist()
    last4_sold = last4["sold"].tolist()

    same_dow_last1 = float(last4_leftovers[-1])
    same_dow_last2 = float(last4_leftovers[-2])
    same_dow_mean4 = float(sum(last4_leftovers) / 4)
    same_dow_mean_produced4 = float(sum(last4_produced) / 4)
    same_dow_mean_sold4 = float(sum(last4_sold) / 4)

    # Last 7 log days (by chronological position, any weekday)
    last7 = valid.tail(7)
    recent7_mean_leftover = float(last7["leftover"].mean())

    # Whole window mean
    window_mean_leftover = float(valid["leftover"].mean())

    return [
        float(target_dow),
        same_dow_last1,
        same_dow_last2,
        same_dow_mean4,
        same_dow_mean_produced4,
        same_dow_mean_sold4,
        recent7_mean_leftover,
        window_mean_leftover,
    ]
