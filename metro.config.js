// پیکربندی Metro — برای اجرای pdf.js در باندل بومی (Hermes)
// ماژول‌های داخلی Node که pdf.js فقط در محیط Node صدا می‌زند، با یک ماژول خالی جایگزین می‌شوند.
const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const config = getDefaultConfig(__dirname);
const empty = path.resolve(__dirname, 'lib/emptyModule.js');

const NODE_BUILTINS = [
  'fs', 'path', 'crypto', 'http', 'https', 'url', 'zlib', 'stream', 'util', 'os',
  'canvas', 'worker_threads', 'perf_hooks', 'assert', 'buffer', 'events', 'net', 'tls',
];

config.resolver.extraNodeModules = {
  ...(config.resolver.extraNodeModules || {}),
  ...Object.fromEntries(NODE_BUILTINS.map((m) => [m, empty])),
};

// پشتیبانی از importهای node:xxx
const baseResolve = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName.startsWith('node:')) {
    return { type: 'sourceFile', filePath: empty };
  }
  if (NODE_BUILTINS.includes(moduleName)) {
    return { type: 'sourceFile', filePath: empty };
  }
  if (baseResolve) return baseResolve(context, moduleName, platform);
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
