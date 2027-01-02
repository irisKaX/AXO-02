import { prepareValidity, checkValidity } from "./validity.js";
import { evidenceIndex } from "./evidence.js";
import { context } from "./report.js";
import { editorial } from "./editorial.js";
import { graph } from "./graph.js";
import { compareProducts } from "./products.js";
import { comparePrices, observePrices } from "./visible.js";
import { compareMetadata } from "./metadata.js";
import { forgetText } from "./values.js";
import { forgetDates, nextMoment } from "./dates.js";

/**
 * Analyze a supported sealed Collector transport object once. Consumers should
 * index the immutable result by section, never re-run it after filtering.
 * See ANALYZER-1.0.md for the request/response contract and version policy.
 */
export function analyze(request) {
  try {
    return run(request);
  } finally {
    forgetText();
    forgetDates(null);
  }
}

function run(request) {
  const ctx = context(request);
  if (!ctx.raw) return ctx.report;
  forgetDates();
  ctx.proofs = evidenceIndex(ctx);
  observePrices(ctx);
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
  prepareValidity(ctx, entities);
  const cards = compareProducts(ctx, entities);
  compareMetadata(ctx, cards);
  checkValidity(ctx, entities);
  comparePrices(ctx, cards);
  ctx.report.scope.nextMoment = nextMoment(ctx.raw.time);
  return ctx.report;
}
