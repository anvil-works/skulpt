import { execFileSync } from "child_process";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import zlib from "zlib";
import { defineConfig } from "@rslib/core";
import wrapmodules from "./support/build/wrapmodules.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const defaultDistDir = path.resolve(__dirname, "dist");
const pkg = JSON.parse(fs.readFileSync(path.resolve(__dirname, "package.json"), "utf8"));

function runGit(args, fallback) {
    try {
        return execFileSync("git", args, { cwd: __dirname, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
    } catch {
        return fallback;
    }
}

// rslib applies CLI `--syntax` to `lib.syntax` after loading this config, so read it
// here too to keep SWC minimizer `ecma`, `Sk.build`, and stdlib downleveling in sync.
function readCliSyntax(argv) {
    for (let i = 0; i < argv.length; i += 1) {
        if (argv[i] === "--syntax" && argv[i + 1]) {
            return argv[i + 1];
        }
        if (argv[i].startsWith("--syntax=")) {
            return argv[i].slice("--syntax=".length);
        }
    }
    return null;
}

// Single parser for legacy Closure-style SKULPT_LANGUAGE_OUT names (kept for Sk.build.languageOut
// compatibility with Anvil's build/runtime checks) as well as standard ES syntax tags.
function resolveTarget(input) {
    const raw = String(input || "ECMASCRIPT_2018").trim();
    const lower = raw.toLowerCase();
    let syntax;
    let canonicalLanguageOut;
    if (lower === "ecmascript_next" || lower === "stable" || lower === "esnext") {
        syntax = "es2022";
        canonicalLanguageOut = "ECMASCRIPT_NEXT";
    } else if (lower === "ecmascript6" || lower === "ecmascript_6") {
        syntax = "es2015";
        canonicalLanguageOut = "ECMASCRIPT_2015";
    } else {
        const match = /^(?:ecmascript_?|es)(5|201[5-9]|202[0-2])(?:_strict)?$/.exec(lower);
        if (!match) {
            throw new Error(`Unsupported languageOut target: ${input}`);
        }
        syntax = `es${match[1]}`;
        canonicalLanguageOut = match[1] === "5" ? "ECMASCRIPT5" : `ECMASCRIPT_${match[1]}`;
    }
    const ecma = syntax === "es5" ? 5 : Number(syntax.slice(2));
    // Stdlib uses ES2018 named regex groups (decimal.js, fractions.js), so floor stdlib at es2018.
    const stdlibSyntax = ecma < 2018 ? "es2018" : syntax;
    return {
        languageOut: canonicalLanguageOut,
        syntax,
        ecma,
        nativeOnly: ecma >= 2020,
        stdlibSyntax,
    };
}

const commonDefine = {
    SKULPT_VERSION: JSON.stringify(pkg.version),
    GITHASH: JSON.stringify(runGit(["rev-parse", "HEAD"], "")),
    BUILDDATE: JSON.stringify(new Date().toISOString()),
};

function skulptOutputsPlugin(stdlibByLib) {
    // Reuse Rspack's bundled SWC for stdlib minification instead of adding a duplicate @swc/core dependency.
    let swc;
    return {
        name: "skulpt-outputs",
        setup(api) {
            api.modifyRspackConfig((config, { rspack }) => {
                swc = rspack.experiments.swc;
                return config;
            });
            api.onAfterEnvironmentCompile(async ({ environment, stats }) => {
                const json = stats?.toJson({ assets: true });
                for (const asset of json?.assets || []) {
                    if (asset.name.endsWith(".min.js")) {
                        const filePath = path.join(environment.distPath, asset.name);
                        if (fs.existsSync(filePath)) {
                            fs.writeFileSync(`${filePath}.gz`, zlib.gzipSync(fs.readFileSync(filePath)));
                        }
                    }
                }
                const stdlib = stdlibByLib.get(environment.name);
                // Only package stdlib for default `dist/` builds; skip temporary `--dist-path` test builds.
                if (stdlib && path.resolve(environment.distPath) === defaultDistDir) {
                    await wrapmodules.packageStdlib({
                        distDir: environment.distPath,
                        production: !stdlib.isDev,
                        syntax: stdlib.stdlibSyntax,
                        swc,
                    });
                }
            });
        },
    };
}

function buildLibConfig({ id, isDev, syntax, ecma, languageOut, nativeOnly }) {
    return {
        id,
        format: "iife",
        syntax,
        source: {
            define: {
                ...commonDefine,
                SKULPT_LANGUAGE_OUT: JSON.stringify(isDev ? null : languageOut),
                SKULPT_NATIVE_ONLY: JSON.stringify(isDev ? false : nativeOnly),
            },
        },
        resolve: {
            alias: {
                assert: path.resolve(__dirname, isDev ? "src/assert-dev.js" : "src/assert-prod.js"),
            },
        },
        output: {
            target: "web",
            cleanDistPath: true,
            filename: { js: isDev ? "skulpt.js" : "skulpt.min.js" },
            sourceMap: { js: "source-map" },
            legalComments: "none",
            copy: [{ from: path.resolve(__dirname, "debugger/debugger.js"), to: "debugger.js" }],
            minify: isDev
                ? false
                : {
                      js: true,
                      jsOptions: {
                          minimizerOptions: {
                              compress: { ecma, keep_classnames: true, keep_fnames: true },
                              mangle: { keep_classnames: true, keep_fnames: true },
                              format: { ecma },
                          },
                      },
                  },
        },
        tools: {
            rspack: (config) => {
                config.mode = isDev ? "development" : "production";
                // Preserve Webpack 4's `global` shim so Sk.global works inside Node vm contexts and browsers.
                config.node = { ...config.node, global: true };
                return config;
            },
        },
    };
}

const prodLanguageOut = process.env.SKULPT_LANGUAGE_OUT || "ECMASCRIPT_2018";
const cliSyntax = readCliSyntax(process.argv);

const libSpecs = [
    { id: "prod", isDev: false, target: resolveTarget(cliSyntax || prodLanguageOut) },
    { id: "es2020", isDev: false, target: resolveTarget(cliSyntax || "ECMASCRIPT_2020") },
    { id: "dev", isDev: true, target: resolveTarget(cliSyntax || "ECMASCRIPT_2018") },
].map(({ id, isDev, target }) => ({ id, isDev, ...target }));

const stdlibByLib = new Map(libSpecs.map((spec) => [spec.id, spec]));

export default defineConfig({
    source: {
        entry: { index: path.resolve(__dirname, "src/main.js") },
        // Downlevel bundled runtime dependencies (Rsbuild skips node_modules by default).
        include: [/[\\/]node_modules[\\/](jsbi|strftime|setimmediate|fastestsmallesttextencoderdecoder)[\\/]/],
    },
    lib: libSpecs.map(buildLibConfig),
    plugins: [skulptOutputsPlugin(stdlibByLib)],
});
