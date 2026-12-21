const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const acorn = require("acorn");
const { spawnSync } = require("child_process");
const checkCompatSyntax = require("./compat-syntax");

const COMPAT_LANGUAGE_OUT = "ECMASCRIPT_2018";
const COMPAT_ECMA_VERSION = 2018;

function run(...args) {
    const result = spawnSync(process.execPath, args, { stdio: "inherit" });
    if (result.error) {
        throw result.error;
    }
    if (result.status !== 0) {
        process.exit(result.status || 1);
    }
}

function readBuildInfo(coreFile) {
    const context = { console, TextEncoder, TextDecoder, setTimeout, clearTimeout };
    vm.runInNewContext(fs.readFileSync(coreFile, "utf8"), context);
    return context.Sk.build;
}

function builtCoreHasFallbacks() {
    const coreFile = fs.existsSync("dist/skulpt.min.js") ? "dist/skulpt.min.js" : "dist/skulpt.js";
    return !readBuildInfo(coreFile).nativeOnly;
}

function requireFallbackBuild() {
    if (!builtCoreHasFallbacks()) {
        console.error(
            "The built core omits compatibility fallbacks. Run 'npm run devbuild' or 'npm run build' first."
        );
        process.exit(1);
    }
}

function checkCompatPolyfills(coreFile, stdlibEntries) {
    const context = vm.createContext({ console, setTimeout, clearTimeout });
    // Strip post-ES2015 runtime APIs before loading the compat core so every polyfill path runs.
    vm.runInContext(
        `
        delete Object.entries;
        delete Object.values;
        delete Object.fromEntries;
        delete Array.prototype.includes;
        delete Object.getPrototypeOf(Uint8Array.prototype).includes;
        delete Array.prototype.flat;
        delete String.prototype.padStart;
        delete String.prototype.matchAll;
        `,
        context
    );
    vm.runInContext(fs.readFileSync(coreFile, "utf8"), context);
    const Sk = context.Sk;
    Sk.configure({
        __future__: Sk.python3,
        read: (filename) => {
            if (Object.prototype.hasOwnProperty.call(stdlibEntries, filename)) {
                return stdlibEntries[filename];
            }
            throw new Error("File not found: " + filename);
        },
        output: () => {},
    });
    Sk.importMainWithBody(
        "compat_polyfills",
        false,
        `
import re, json
from decimal import Decimal
d = {'a': 1, 'b': 2}
assert list(d.items()) == [('a', 1), ('b', 2)]
assert list(d.values()) == [1, 2]
assert b'abc'.hex() == '616263'
assert b'  abc  '.strip(b' ') == b'abc'
assert json.loads('{"x": 1}') == {'x': 1}
assert str(Decimal('1.25') + Decimal('2.75')) == '4.00'
it = re.finditer('a', 'a')
assert next(it, None).group(0) == 'a'
assert next(it, None) is None
assert next(it, None) is None
`,
        false
    );
}

function checkFallbackBundling(es2020Core, compatCore, devCore, stdlibDir, distBuild) {
    for (const [file, expectedLanguageOut, includesFallbacks] of [
        [es2020Core, "ECMASCRIPT_2020", false],
        [compatCore, COMPAT_LANGUAGE_OUT, true],
    ]) {
        const core = fs.readFileSync(file, "utf8");
        const build = readBuildInfo(file);
        assert.strictEqual(build.languageOut, expectedLanguageOut, file + ": unexpected Sk.build.languageOut");
        assert.strictEqual(build.nativeOnly, !includesFallbacks, file + ": unexpected Sk.build.nativeOnly");
        if (includesFallbacks) {
            checkCompatSyntax(core, COMPAT_ECMA_VERSION);
        } else {
            acorn.parse(core, { ecmaVersion: 2020 });
        }
        const sources = JSON.parse(fs.readFileSync(file + ".map", "utf8")).sources.map((source) =>
            path.resolve(path.dirname(file), source).replace(/\\/g, "/")
        );
        for (const dependency of [/node_modules\/jsbi\//, /support\/polyfills\/UnicodeData\.js$/]) {
            assert.strictEqual(
                sources.some((source) => dependency.test(source)),
                includesFallbacks,
                file + ": unexpected dependency inclusion: " + dependency
            );
        }
    }

    const devBuild = readBuildInfo(devCore);
    assert.strictEqual(devBuild.languageOut, null, devCore + ": unexpected Sk.build.languageOut");
    assert.strictEqual(devBuild.nativeOnly, false, devCore + ": unexpected Sk.build.nativeOnly");
    console.log("Build targets contain only their intended compatibility dependencies");

    // Verify packaged stdlib JS modules parse at the distribution's actual target
    // (development builds leave stdlib JS untransformed; ES targets below 2018 floor at ES2018).
    let stdlibEcma = "latest";
    if (distBuild && distBuild.languageOut) {
        if (distBuild.languageOut === "ECMASCRIPT_NEXT" || distBuild.languageOut === "STABLE") {
            stdlibEcma = 2022;
        } else {
            const match = /^ECMASCRIPT_?(\d{4})$/.exec(distBuild.languageOut);
            stdlibEcma = match ? Math.max(COMPAT_ECMA_VERSION, Number(match[1])) : COMPAT_ECMA_VERSION;
        }
    }
    const context = { Sk: {} };
    vm.runInNewContext(fs.readFileSync(path.join(stdlibDir, "skulpt-stdlib.js"), "utf8"), context);
    const loadedChunks = new Map();
    const stdlibEntries = {};
    for (const [moduleFile, value] of Object.entries(context.Sk.builtinFiles.files)) {
        if (typeof value === "number") {
            if (!loadedChunks.has(value)) {
                loadedChunks.set(
                    value,
                    JSON.parse(fs.readFileSync(path.join(stdlibDir, "skulpt-stdlib-" + value + ".json"), "utf8"))
                );
            }
            stdlibEntries[moduleFile] = loadedChunks.get(value)[moduleFile];
        } else {
            stdlibEntries[moduleFile] = value;
        }
    }
    let checkedStdlibJs = 0;
    for (const [moduleFile, source] of Object.entries(stdlibEntries)) {
        if (!moduleFile.endsWith(".js")) {
            continue;
        }
        assert.strictEqual(typeof source, "string", "Packaged stdlib source is missing: " + moduleFile);
        acorn.parse(source, { ecmaVersion: stdlibEcma });
        checkedStdlibJs++;
    }
    assert.ok(checkedStdlibJs > 0, "No packaged stdlib JS files found");
    if (stdlibEcma !== "latest") {
        checkCompatSyntax(stdlibEntries["src/lib/re.js"], stdlibEcma);
    }
    console.log(`All ${checkedStdlibJs} packaged stdlib JS files parse as ${stdlibEcma === "latest" ? "dev JS" : "ES" + stdlibEcma}`);
    checkCompatPolyfills(compatCore, stdlibEntries);
    console.log("Compatibility polyfills passed in stripped ES2015 VM");
}

function printHeading(title) {
    console.log(`\n=== ${title} ===\n`);
}
function runJSBITests() {
    printHeading("Numeric tests with JSBI");
    for (const moduleName of ["test_int", "test_pow", "test_fractions", "test_decimal"]) {
        run(
            "--require",
            "./test/force-jsbi.js",
            "test/testunit.js",
            "--python3",
            "--module",
            moduleName
        );
    }
}

function runUnicodeFallbackTests() {
    printHeading("Unicode fallback tests");
    run(
        "--require",
        "./test/force-unicode-fallback.js",
        "test/testunit.js",
        "--python3",
        "--module", "test_re",
        "--module", "skulpt_re",
        "--module", "string_functions"
    );
}

function runRuntimeTests() {
    if (!fs.existsSync("dist/skulpt-stdlib.js")) {
        console.error("dist/skulpt-stdlib.js is missing. Run 'npm run build' or 'npm run devbuild' first.");
        process.exit(1);
    }

    printHeading("Build and runtime checks");
    const rslib = path.join(path.dirname(require.resolve("@rslib/core/package.json")), "bin/rslib.js");
    const outputDir = "support/tmp/runtime-test";
    const distProd = fs.existsSync("dist/skulpt.min.js") ? "dist/skulpt.min.js" : null;
    const distBuild = distProd ? readBuildInfo(distProd) : null;

    let es2020Core;
    if (distBuild && distBuild.languageOut === "ECMASCRIPT_2020") {
        es2020Core = distProd;
    } else {
        const es2020Dir = `${outputDir}/es2020`;
        run(rslib, "build", "--lib", "es2020", "--dist-path", es2020Dir);
        es2020Core = `${es2020Dir}/skulpt.min.js`;
    }

    let compatCore;
    if (distBuild && distBuild.languageOut === COMPAT_LANGUAGE_OUT) {
        compatCore = distProd;
    } else {
        const compatDir = `${outputDir}/compat`;
        run(rslib, "build", "--lib", "prod", "--syntax", "es2018", "--dist-path", compatDir);
        compatCore = `${compatDir}/skulpt.min.js`;
    }

    const devDir = `${outputDir}/development`;
    run(rslib, "build", "--lib", "dev", "--dist-path", devDir);
    const devCore = `${devDir}/skulpt.js`;

    checkFallbackBundling(es2020Core, compatCore, devCore, "dist", distBuild);
    for (const moduleName of ["test_int", "test_re", "skulpt_re", "string_functions"]) {
        run("test/testunit.js", "--python3", "--core", es2020Core, "--module", moduleName);
    }
    for (const coreFile of [es2020Core, compatCore, devCore]) {
        run("--allow-natives-syntax", "test/v8-properties.js", coreFile);
    }
    for (const coreFile of [es2020Core, compatCore]) {
        run("test/locale-browser.js", coreFile);
    }
}

switch (process.argv[2] || "all") {
    case "all": {
        const hasFallbacks = builtCoreHasFallbacks();
        if (hasFallbacks) {
            runJSBITests();
        } else {
            console.log("Skipping JSBI and Unicode fallback tests (built core omits fallbacks)");
        }
        printHeading("Suspension and script tests");
        run("test/generator_suspensions.js");
        run("test/testwrapper.js");
        printHeading("Python 2 unit tests");
        run("test/testunit.js");
        printHeading("Python 3 unit tests");
        run("test/testunit.js", "--python3");
        if (hasFallbacks) {
            runUnicodeFallbackTests();
        }
        break;
    }
    case "jsbi":
        requireFallbackBuild();
        runJSBITests();
        break;
    case "unicode-fallback":
        requireFallbackBuild();
        runUnicodeFallbackTests();
        break;
    case "runtime":
        runRuntimeTests();
        break;
    default:
        throw new Error("Unknown test suite: " + process.argv[2]);
}
