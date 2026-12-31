// An installation-specific absolute require in tests/issue20/native.mjs.
// Resolve that package only. No replacements of test or product logic.
const { registerHooks } = require('node:module');
const { pathToFileURL } = require('node:url');
const real = pathToFileURL(require.resolve('playwright')).href;
registerHooks({
  resolve(specifier, context, next) {
    return next(specifier === '/opt/node-tools/node_modules/playwright' ? real : specifier, context);
  },
});
