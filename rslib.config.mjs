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
// here too to keep SWC minimizer `ecma` and stdlib downleveling in sync.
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

function resolveSyntax(syntax) {
    const lower = String(syntax).trim().toLowerCase();
    const match = /^es(5|201[5-9]|202[0-2])$/.exec(lower);
    if (!match) {
        throw new Error(`Unsupported syntax target: ${syntax}`);
    }
    const ecma = match[1] === "5" ? 5 : Number(match[1]);
    // Stdlib uses ES2018 named regex groups (decimal.js, fractions.js), so floor stdlib target at es2018.
    const stdlibSyntax = ecma < 2018 ? "es2018" : lower;
    return { syntax: lower, ecma, stdlibSyntax };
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
                // Only package stdlib for default `dist/` builds; skip `dist/modern` and temporary `--dist-path` builds.
                if (stdlib && path.resolve(environment.distPath) === defaultDistDir) {
                    await wrapmodules.packageStdlib({
                        distDir: environment.distPath,
                        syntax: stdlib.stdlibSyntax,
                        swc,
                    });
                }
            });
        },
    };
}

function buildLibConfig({ id, isDev, syntax, ecma, nativeOnly, distDir = "dist" }) {
    const filename = isDev
        ? (nativeOnly ? "skulpt.modern.js" : "skulpt.js")
        : (nativeOnly ? "skulpt.modern.min.js" : "skulpt.min.js");

    return {
        id,
        format: "iife",
        syntax,
        source: {
            define: {
                ...commonDefine,
                SKULPT_NATIVE_ONLY: JSON.stringify(nativeOnly),
            },
        },
        resolve: {
            alias: {
                assert: path.resolve(__dirname, isDev ? "src/assert-dev.js" : "src/assert-prod.js"),
            },
        },
        output: {
            target: "web",
            distPath: { root: path.resolve(__dirname, distDir) },
            cleanDistPath: true,
            filename: { js: filename },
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

const cliSyntax = readCliSyntax(process.argv);

const libSpecs = [
    { id: "prod", isDev: false, syntax: "es2015", nativeOnly: false, packageStdlib: true },
    { id: "dev", isDev: true, syntax: "es2015", nativeOnly: false, packageStdlib: true },
    { id: "modern", isDev: false, syntax: "es2020", nativeOnly: true, distDir: "dist/modern", packageStdlib: false },
    { id: "modern-dev", isDev: true, syntax: "es2020", nativeOnly: true, distDir: "dist/modern", packageStdlib: false },
].map((spec) => ({ ...spec, ...resolveSyntax(cliSyntax || spec.syntax) }));

const stdlibByLib = new Map(libSpecs.filter((s) => s.packageStdlib).map((s) => [s.id, s]));

export default defineConfig({
    source: {
        entry: { index: path.resolve(__dirname, "src/main.js") },
        // Downlevel bundled runtime dependencies (Rsbuild skips node_modules by default).
        include: [/[\\/]node_modules[\\/](jsbi|strftime|setimmediate|fastestsmallesttextencoderdecoder)[\\/]/],
    },
    lib: libSpecs.map(buildLibConfig),
    plugins: [skulptOutputsPlugin(stdlibByLib)],
});
