// Runs before any test file's own imports (see vitest.config.mjs setupFiles).
//
// src/ references bare CODE_VERSION/LOG_PREFIX -- normally injected by
// webpack's DefinePlugin -- and src/app.js reads them inside a top-level IIFE
// that runs at import time, throwing ReferenceError before any per-test
// beforeEach could run. Defining them in a setupFiles entry is what actually
// runs early enough.
global.CODE_VERSION = "0.0.0-test";
global.LOG_PREFIX = "AAPE LOG [Target]";
