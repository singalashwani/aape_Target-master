import { defineConfig } from "vitest/config";

// .mjs, not .js -- this repo's package.json has no "type": "module", so a
// plain vitest.config.js is loaded as CommonJS and Vitest's own config chain
// then throws ERR_REQUIRE_ESM on an ESM-only transitive dependency. Vite
// always treats .mjs as ESM regardless of package.json.
export default defineConfig( {
	test: {
		// jsdom, not "node" -- src/ reads window/document/location/navigator
		// directly (cookies, path checks, userAgent sniffing).
		environment: "jsdom",
		globals: true,
		setupFiles: [ "jest-extended/all", "test/helpers/setup.js" ],
		include: [ "test/**/*.test.js" ],
		reporters: [
			"default",
			"junit",
			[ "vitest-sonar-reporter", { outputFile: "coverage/test-report.xml" } ],
		],
		outputFile: { junit: "test-results/junit.xml" },
		coverage: {
			provider: "istanbul",
			reportsDirectory: "coverage",
			reporter: [ "text", "lcov", "clover" ],
			// utilities.js is the module with real, independently-testable logic.
			// app.js/target.js/tdo.js are Adobe Target integration glue --
			// they export only init()/sendTargetData() and drive the Target SDK plus
			// DOM script injection, so covering them means standing up the vendor
			// SDK rather than testing logic this repo owns. Kept in sync with
			// sonar.coverage.exclusions in sonar-project.properties so both tools
			// report the same thing.
			include: [ "src/utilities.js" ],
			// Real measured coverage over utilities.js is 95.71% stmts /
			// 91.11% branches / 100% funcs / 97.01% lines. Thresholds sit a few
			// points under each so the gate catches regressions without being
			// flaky, and well clear of THD Secure Flow's 50% branch floor.
			thresholds: { statements: 90, branches: 85, functions: 95, lines: 92 },
		},
	},
} );
