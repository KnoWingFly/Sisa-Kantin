import type { SalesCanteen, SalesReport, TopMenu } from '../api';

/** Which sales stream the top-menu ranking uses. */
export type TopKind = 'all' | 'rescue';

/**
 * Total recorded value of one canteen: picked-up rescue orders at their price snapshot plus the
 * logged regular sales at the current normal price. A canteen without logs contributes only the
 * rescue part; `has_logs` is kept so the UI can say "no logs" instead of showing a false zero.
 */
export function totalOf(row: SalesCanteen): number {
  return row.revenue + (row.has_logs ? row.logged_revenue : 0);
}

export type SalesSummary = {
  totalRevenue: number;
  rescueRevenue: number;
  regularRevenue: number;
  rescuePortions: number;
  rescueOrders: number;
  regularPortions: number;
  /** Canteens with at least one production log row in the period. */
  loggingCanteens: number;
  /** Canteens with any recorded value (rescue or regular). */
  sellingCanteens: number;
  /** Registered canteens with no recorded value in the period. */
  silentCanteens: number;
  /** Share of the period value that came from picked-up rescue orders (0–1). */
  rescueShare: number;
  regularShare: number;
};

/** Campus-wide totals derived only from the rows the RPC returned. */
export function summarize(rows: readonly SalesCanteen[]): SalesSummary {
  let totalRevenue = 0;
  let rescueRevenue = 0;
  let regularRevenue = 0;
  let rescuePortions = 0;
  let rescueOrders = 0;
  let regularPortions = 0;
  let loggingCanteens = 0;
  let sellingCanteens = 0;

  for (const row of rows) {
    const total = totalOf(row);
    totalRevenue += total;
    rescueRevenue += row.revenue;
    rescuePortions += row.portions;
    rescueOrders += row.orders;
    if (row.has_logs) {
      loggingCanteens += 1;
      regularRevenue += row.logged_revenue;
      regularPortions += row.logged_portions;
    }
    if (total > 0) sellingCanteens += 1;
  }

  return {
    totalRevenue,
    rescueRevenue,
    regularRevenue,
    rescuePortions,
    rescueOrders,
    regularPortions,
    loggingCanteens,
    sellingCanteens,
    silentCanteens: rows.length - sellingCanteens,
    rescueShare: totalRevenue > 0 ? rescueRevenue / totalRevenue : 0,
    regularShare: totalRevenue > 0 ? regularRevenue / totalRevenue : 0,
  };
}

/**
 * Rank only canteens with recorded value, in the RPC's order (total desc, then name). A zero row
 * gets no rank: numbering it would imply an order that the data does not support.
 */
export function rankById(rows: readonly SalesCanteen[]): Map<string, number> {
  const ranks = new Map<string, number>();
  let rank = 0;
  for (const row of rows) {
    if (totalOf(row) > 0) {
      rank += 1;
      ranks.set(row.canteen_id, rank);
    }
  }
  return ranks;
}

export function canteenShare(row: SalesCanteen, totalRevenue: number): number {
  return totalRevenue > 0 ? totalOf(row) / totalRevenue : 0;
}

/** The top-menu array for a report and stream; an absent report is an empty list. */
export function menusFor(report: SalesReport | undefined, kind: TopKind): TopMenu[] {
  if (!report) return [];
  return kind === 'all' ? report.top_menus_all : report.top_menus;
}
