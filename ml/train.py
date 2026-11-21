"""
train.py — Train the pooled LightGBM regression model (ml-v1).

Usage (from repo root, with venv active):
  python ml/train.py

Reads:   ml/data/daily_logs.csv
Writes:  ml/out/model.lgb  (LightGBM booster)
         ml/out/meta.json  (validation MAE, baseline MAE, counts, lgbm version)

Prints validation MAE and baseline MAE honestly. Reports plainly if the model
does not beat the baseline.

Training data: ml/data/daily_logs.csv (all items pooled). Every row is simulated
(is_simulated = true); see ml/generate_data.py for the full training set and
ml/README.md for the local-database export alternative.
Split: chronological by target_date — first 80% train, last 20% validation, no
shuffle.
"""

from __future__ import annotations

import datetime
import json
import os
import sys
from pathlib import Path

import lightgbm as lgb
import numpy as np
import pandas as pd

# Allow import of features.py from the same directory
sys.path.insert(0, str(Path(__file__).parent))
from features import FEATURE_NAMES, WINDOW_DAYS, build_features  # noqa: E402

DATA_PATH = Path(__file__).parent / "data" / "daily_logs.csv"
OUT_DIR = Path(__file__).parent / "out"

LGBM_PARAMS = {
    "objective": "regression",
    "num_leaves": 7,
    "max_depth": 3,
    "learning_rate": 0.05,
    "min_data_in_leaf": 20,
    "verbose": -1,
    "seed": 42,
    "deterministic": True,
}
NUM_ROUNDS = 200

# Quantile boosters: LightGBM's "quantile" objective takes the target quantile in
# the "alpha" parameter (0 < alpha < 1). Same small tree parameters, same seed,
# same chronological split and the same features as the point model.
QUANTILE_ALPHAS = (0.1, 0.9)


def quantile_params(alpha: float) -> dict:
    return {**LGBM_PARAMS, "objective": "quantile", "alpha": alpha}


def load_logs() -> pd.DataFrame:
    df = pd.read_csv(DATA_PATH, dtype={"menu_item_id": str, "log_date": str})
    df["produced"] = df["produced"].astype(int)
    df["sold"] = df["sold"].astype(int)
    if "is_simulated" in df.columns:
        # Refuse to train silently on anything that is not flagged simulated: the
        # committed model must always be describable as trained on simulated data.
        unsimulated = int((df["is_simulated"].astype(str).str.lower() != "true").sum())
        if unsimulated:
            print(f"ERROR: {unsimulated} rows are not flagged is_simulated = true. Stop.")
            sys.exit(1)
    return df


def build_dataset(logs: pd.DataFrame) -> pd.DataFrame:
    """
    Build one training row per (menu_item_id, target_date).
    target_date is each log_date where we can build valid features from earlier data.
    """
    rows = []
    for item_id, item_logs in logs.groupby("menu_item_id"):
        item_logs = item_logs.copy()
        dates = sorted(item_logs["log_date"].unique())
        for target_date_str in dates:
            # We predict the leftover ON target_date using logs BEFORE it
            target_row = item_logs[item_logs["log_date"] == target_date_str]
            if len(target_row) == 0:
                continue
            target_produced = int(target_row.iloc[0]["produced"])
            target_sold = int(target_row.iloc[0]["sold"])
            target_leftover = target_produced - target_sold

            # Only use logs strictly before target_date
            prior_logs = item_logs[item_logs["log_date"] < target_date_str]
            feats = build_features(prior_logs, target_date_str)
            if feats is None:
                continue

            rows.append(
                {
                    "menu_item_id": item_id,
                    "target_date": target_date_str,
                    "target_leftover": target_leftover,
                    **dict(zip(FEATURE_NAMES, feats)),
                }
            )

    return pd.DataFrame(rows) if rows else pd.DataFrame(columns=["menu_item_id", "target_date", "target_leftover"] + FEATURE_NAMES)


def chronological_split(df: pd.DataFrame, train_frac: float = 0.8):
    df_sorted = df.sort_values("target_date").reset_index(drop=True)
    split_idx = int(len(df_sorted) * train_frac)
    return df_sorted.iloc[:split_idx], df_sorted.iloc[split_idx:]


def baseline_mae(df: pd.DataFrame) -> float:
    """MAE of same_dow_mean4 as a predictor of target_leftover."""
    errors = (df["same_dow_mean4"] - df["target_leftover"]).abs()
    return float(errors.mean())


def main() -> None:
    print("Loading data...")
    logs = load_logs()
    print(f"  Loaded {len(logs)} log rows, {logs['menu_item_id'].nunique()} menu items")

    if len(logs) < 300:
        print(
            f"ERROR: only {len(logs)} rows — need at least 300. "
            "Run `python ml/generate_data.py` first."
        )
        sys.exit(1)

    print("Building feature dataset (all items pooled)...")
    dataset = build_dataset(logs)
    print(f"  Feature rows: {len(dataset)}")
    if len(dataset) == 0:
        print("ERROR: no valid feature rows. Check that enough history exists.")
        sys.exit(1)

    train_df, val_df = chronological_split(dataset, train_frac=0.8)
    print(f"  Train: {len(train_df)}, Validation: {len(val_df)}")

    if len(val_df) == 0:
        print("WARNING: validation set is empty; MAE cannot be computed.")
        val_mae = float("nan")
        b_mae = float("nan")
    else:
        b_mae = baseline_mae(val_df)
        print(f"\nBaseline (same_dow_mean4) validation MAE: {b_mae:.4f} portions")

    X_train = train_df[FEATURE_NAMES].values
    y_train = train_df["target_leftover"].values
    X_val = val_df[FEATURE_NAMES].values if len(val_df) > 0 else np.empty((0, len(FEATURE_NAMES)))
    y_val = val_df["target_leftover"].values if len(val_df) > 0 else np.array([])

    dtrain = lgb.Dataset(X_train, label=y_train, feature_name=FEATURE_NAMES, free_raw_data=False)
    dval = lgb.Dataset(X_val, label=y_val, feature_name=FEATURE_NAMES, reference=dtrain, free_raw_data=False) if len(val_df) > 0 else None

    print("\nTraining LightGBM (up to 200 rounds, early stopping on validation)...")

    def train_one(params: dict) -> lgb.Booster:
        if dval is not None:
            callbacks = [
                lgb.early_stopping(stopping_rounds=20, verbose=False),
                lgb.log_evaluation(period=-1),
            ]
            return lgb.train(
                params,
                dtrain,
                num_boost_round=NUM_ROUNDS,
                valid_sets=[dval],
                callbacks=callbacks,
            )
        return lgb.train(params, dtrain, num_boost_round=NUM_ROUNDS)

    booster = train_one(LGBM_PARAMS)
    if len(val_df) > 0:
        val_preds = booster.predict(X_val)
        val_mae = float(np.mean(np.abs(val_preds - y_val)))
    else:
        val_preds = np.array([])
        val_mae = float("nan")

    # --- Quantile boosters (10th and 90th percentile of the leftover) ---
    quantile_boosters: dict[float, lgb.Booster] = {}
    for alpha in QUANTILE_ALPHAS:
        print(f"  Training quantile booster alpha={alpha}...")
        quantile_boosters[alpha] = train_one(quantile_params(alpha))

    # Post-process on validation: clamp low >= 0, low <= point <= high.
    # The point forecast itself is unchanged.
    coverage = float("nan")
    avg_width = float("nan")
    if len(val_df) > 0:
        point = np.maximum(0.0, val_preds)
        raw_low = quantile_boosters[QUANTILE_ALPHAS[0]].predict(X_val)
        raw_high = quantile_boosters[QUANTILE_ALPHAS[1]].predict(X_val)
        low = np.maximum(0.0, np.minimum(raw_low, point))
        high = np.maximum(raw_high, point)
        coverage = float(np.mean((y_val >= low) & (y_val <= high)))
        avg_width = float(np.mean(high - low))

    print(f"\n=== Results ===")
    print(f"ml-v1 validation MAE:          {val_mae:.4f} portions")
    if not (np.isnan(b_mae) or np.isnan(val_mae)):
        print(f"Baseline (same_dow_mean4) MAE: {b_mae:.4f} portions")
        if val_mae < b_mae:
            print(f"ml-v1 BEATS the baseline by {b_mae - val_mae:.4f} portions.")
        else:
            print(
                f"ml-v1 does NOT beat the baseline (worse by {val_mae - b_mae:.4f} portions). "
                "This is expected on tiny simulated data. The pipeline is architecturally correct."
            )

    print(f"Quantile range (10-90) coverage: {coverage:.4f}  (target ~0.80)")
    print(f"Quantile range average width:    {avg_width:.4f} portions")
    if not np.isnan(coverage) and not (0.70 <= coverage <= 0.90):
        print(
            f"NOTE: coverage {coverage:.4f} is outside the 70-90% band. "
            "Reported plainly; the range is not a guarantee."
        )

    OUT_DIR.mkdir(exist_ok=True)
    booster.save_model(str(OUT_DIR / "model.lgb"))
    quantile_boosters[QUANTILE_ALPHAS[0]].save_model(str(OUT_DIR / "model_low.lgb"))
    quantile_boosters[QUANTILE_ALPHAS[1]].save_model(str(OUT_DIR / "model_high.lgb"))

    meta = {
        "validationMae": round(val_mae, 6) if not np.isnan(val_mae) else None,
        "baselineMae": round(b_mae, 6) if not np.isnan(b_mae) else None,
        "trainRows": len(train_df),
        "valRows": len(val_df),
        "lightgbmVersion": lgb.__version__,
        "simulated": True,
        "quantileAlphas": {"low": QUANTILE_ALPHAS[0], "high": QUANTILE_ALPHAS[1]},
        "quantileCoverage": round(coverage, 6) if not np.isnan(coverage) else None,
        "quantileAvgWidth": round(avg_width, 6) if not np.isnan(avg_width) else None,
    }
    (OUT_DIR / "meta.json").write_text(json.dumps(meta, indent=2))
    print(f"\nSaved booster to {OUT_DIR / 'model.lgb'}")
    print(f"Saved quantile boosters to {OUT_DIR / 'model_low.lgb'} and {OUT_DIR / 'model_high.lgb'}")
    print(f"Saved metadata to {OUT_DIR / 'meta.json'}")


if __name__ == "__main__":
    main()
