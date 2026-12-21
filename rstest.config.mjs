import { defineConfig } from "@rstest/core";

export default defineConfig({
    // Forked workers are required both to isolate process-wide global overrides
    // (BigInt in jsbi.test.js, RegExp in unicode-fallback.test.js) and to pass
    // `--allow-natives-syntax` for V8 %HasFastProperties checks.
    pool: {
        type: "forks",
        execArgv: ["--allow-natives-syntax"],
    },
    testTimeout: 30000,
    projects: [
        {
            name: "core",
            include: ["test/rstest/*.test.js"],
            exclude: ["test/rstest/modern-*.test.js"],
        },
        {
            name: "modern",
            include: ["test/rstest/modern-*.test.js"],
        },
    ],
});
