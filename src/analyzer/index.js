import { checkValidity } from "./validity.js";
import { context } from "./report.js";
import { editorial } from "./editorial.js";
import { graph } from "./graph.js";
import { compareProducts } from "./products.js";
import { compareMetadata } from "./metadata.js";

/**
 * Analyze a sealed Collector 1.1.2 transport object once. Consumers should
 * index the immutable result by section, never re-run it after filtering.
 * See ANALYZER-1.0.md for the request/response contract and version policy.
 */
export function analyze(request) {
  const ctx = context(request);
  if (!ctx.raw) return ctx.report;
  editorial(ctx);
  const entities = graph(ctx);
  for (const { id, kind, fields, evidenceIds, relations, uncertain } of entities) {
    ctx.report.entities.push({ id, kind, fields, evidenceIds, uncertain });
    for (const { property, to, evidenceId, evidenceIds: refs } of relations) {
      ctx.report.relations.push({
        from: id,
        relation: property,
        to,
        evidenceIds: refs ?? [evidenceId],
        resolution: "explicit",
      });
    }
  }
  const cards = compareProducts(ctx, entities);
  compareMetadata(ctx, cards);
  checkValidity(ctx, entities);
  return ctx.report;
}
