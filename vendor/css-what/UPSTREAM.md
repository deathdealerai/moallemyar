# css-what 8.1.0 CommonJS compatibility package

This directory keeps the upstream `css-what@8.1.0` source and ESM distribution, and adds only a bundled CommonJS entry point (`dist/cjs/index.cjs`). The upstream release is ESM-only; `react-native-svg@15.15.4` still uses `css-select@5.2.2`, whose CommonJS entry calls `require('css-what')`. The `exports.require`/`main` fields route that call to the CJS bundle while ESM consumers continue to use the unmodified upstream files.

No downgrade or source change to Expo, React Native, or `react-native-svg` is made. The CJS bundle is generated directly from upstream `dist/index.js`; esbuild bundles the upstream `parse`, `stringify`, and `types` modules without changing their behavior.

## Upstream provenance

- Package: `css-what@8.1.0`, BSD-2-Clause
- Tarball: <https://registry.npmjs.org/css-what/-/css-what-8.1.0.tgz>
- Registry integrity: `sha512-P7VMq265N8+Qgb8o6dPpyGgq4oPa8kLaLKOadQva5Tk+JwPALXRh9TIqN3U4moxXJIUFrMFbgqg9D54FuWpGgQ==`
- Tarball SHA-256: `4875cfe1d74d81e3b1a0efeaa4407b099410ff7ffbabb1adc163d989bf71b33c`
- Upstream implementation source, ESM distribution, and `LICENSE` are retained in this folder; upstream test fixtures/specs are omitted because they are not part of the runtime package.

## Rebuild the CommonJS entry

From the repository root, with the project dependencies installed:

```sh
./vendor/css-what/build-cjs.sh
```

The script uses the repository's installed esbuild executable and emits a deterministic CJS bundle for the upstream ESM entry. After changing this vendor package, check the selector/CJS behavior, run `npm audit --omit=dev`, the full tests, typecheck, Expo install check, and both production exports.
