/**
 * lgbm.ts — Pure TypeScript evaluator for a serialised LightGBM booster.
 *
 * No Deno globals, no URL imports — importable by Jest and by the Edge Function.
 *
 * Tree walk rule: go LEFT if features[node.f] <= node.t, else RIGHT.
 * This matches the standard LightGBM export convention verified in export_model.py.
 *
 * Final prediction = sum of all tree leaf outputs, clamped to >= 0.
 */

import { z } from 'zod';

// ---------------------------------------------------------------------------
// Zod schema (validates the model object at load time)
// ---------------------------------------------------------------------------

export type LeafNode = { v: number };
export type SplitNode = {
  f: number;
  t: number;
  l: TreeNode;
  r: TreeNode;
};
export type TreeNode = LeafNode | SplitNode;

const leafNodeSchema: z.ZodType<LeafNode> = z.object({ v: z.number() });

const splitNodeSchema: z.ZodType<SplitNode> = z.lazy(() =>
  z.object({
    f: z.number().int().min(0),
    t: z.number(),
    l: treeNodeSchema,
    r: treeNodeSchema,
  }),
);

const treeNodeSchema: z.ZodType<TreeNode> = z.lazy(() =>
  z.union([leafNodeSchema, splitNodeSchema]),
);

export const mlModelSchema = z.object({
  version: z.literal('ml-v1'),
  features: z.array(z.string()),
  trees: z.array(treeNodeSchema),
  quantile: z.object({
    lowTrees: z.array(treeNodeSchema),
    highTrees: z.array(treeNodeSchema),
  }),
  meta: z.object({
    validationMae: z.number().nullable(),
    baselineMae: z.number().nullable(),
    trainRows: z.number().int(),
    lightgbmVersion: z.string(),
    simulated: z.literal(true),
    quantileAlphas: z.object({ low: z.number(), high: z.number() }),
    quantileCoverage: z.number().nullable(),
    quantileAvgWidth: z.number().nullable(),
  }),
});

export type MlModel = z.infer<typeof mlModelSchema>;

// ---------------------------------------------------------------------------
// Tree walker
// ---------------------------------------------------------------------------

function isLeaf(node: TreeNode): node is { v: number } {
  return 'v' in node;
}

function walkTree(node: TreeNode, features: readonly number[]): number {
  if (isLeaf(node)) return node.v;
  const val = features[(node as { f: number; t: number; l: TreeNode; r: TreeNode }).f] ?? 0;
  const { t, l, r } = node as { f: number; t: number; l: TreeNode; r: TreeNode };
  return walkTree(val <= t ? l : r, features);
}

/**
 * Evaluate a booster on a feature vector.
 * Returns the clamped prediction (>= 0).
 */
export function predictLgbm(model: MlModel, features: readonly number[]): number {
  return Math.max(0, sumTrees(model.trees, features));
}

/** Sum the leaf outputs of one forest (raw, unclamped). */
function sumTrees(trees: readonly TreeNode[], features: readonly number[]): number {
  let raw = 0;
  for (const tree of trees) {
    raw += walkTree(tree, features);
  }
  return raw;
}

/** Predicted leftover range from the 10th and 90th percentile boosters. */
export type PredictionRange = { low: number; high: number };

/**
 * Evaluate the two quantile boosters and post-process so the interval is always
 * valid: low >= 0 and low <= point <= high. The point forecast is unchanged.
 * Throws if the quantile forests are missing, so callers can fall back to null.
 */
export function predictLgbmRange(model: MlModel, features: readonly number[]): PredictionRange {
  const point = predictLgbm(model, features);
  const rawLow = sumTrees(model.quantile.lowTrees, features);
  const rawHigh = sumTrees(model.quantile.highTrees, features);
  return {
    low: Math.max(0, Math.min(rawLow, point)),
    high: Math.max(rawHigh, point),
  };
}

/**
 * Validate and return the model object, throwing a descriptive error on
 * schema mismatch. Call once at module load, store the result.
 */
export function loadModel(raw: unknown): MlModel {
  const result = mlModelSchema.safeParse(raw);
  if (!result.success) {
    throw new Error(`ml-v1 model schema invalid: ${result.error.message}`);
  }
  return result.data;
}
