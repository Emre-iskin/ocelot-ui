// Shim for @opentelemetry/api - not needed in browser bundle
// The Supabase client bundles OTel instrumentation but we don't use it
const noop = () => {};
const noopObj = new Proxy({}, { get: () => noopObj });
const context = { active: () => noopObj, with: (_ctx: any, fn: Function) => fn() };
const propagation = { inject: noop, extract: () => undefined, fields: () => ({}) };
const trace = { getTracer: () => ({ startSpan: () => noopObj, withSpan: (_s: any, fn: Function) => fn(), bind: (_s: any, fn: Function) => fn }) };
const metrics = { getMeter: () => ({ createCounter: () => noopObj, createHistogram: () => noopObj }) };
const diag = { warn: noop, error: noop, info: noop, debug: noop, verbose: noop };

export default { context, propagation, trace, metrics, diag };
export { context, propagation, trace, metrics, diag };
