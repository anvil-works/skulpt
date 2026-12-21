const fs = require("fs");
const path = require("path");

/**
 * If this optional file exists in the top level directory, it will be
 * used to exclude libraries from the standard library file.
 *
 * It should consist of a JSON array of filenames and/or directory
 * names (relative to the top level directory).
 *
 * Example:
 * [
 *   "src/lib/webgl",
 *   "src/lib/sqlite3",
 *   "src/lib/__phello__.foo.py"
 * ]
 *
 * This can be used to reduce the standard library file size by
 * excluding libraries that are not relevant to a particular
 * distribution.
 */
const excludeFileName = "libexcludes.json";

async function transformStdlibJs(contents, filename, syntax, swc) {
    const ecma = syntax === "es5" ? 5 : Number(syntax.slice(2));
    const result = await swc.transform(contents, {
        filename,
        isModule: false,
        sourceMaps: false,
        minify: true,
        jsc: {
            parser: { syntax: "ecmascript" },
            target: syntax,
            minify: {
                compress: {
                    ecma,
                    keep_classnames: true,
                    keep_fnames: true,
                    drop_debugger: false,
                    typeofs: false,
                },
                mangle: {
                    topLevel: false,
                    keep_classnames: true,
                    keep_fnames: true,
                    safari10: true,
                },
                format: { ecma },
            },
        },
    });
    return result.code;
}

async function processDirectories(dirs, exts, ret, options) {
    const { production = false, syntax = "es2018", swc, excludes = [], recursive = false } = options;

    await Promise.all(
        dirs.map(async (dir) => {
            const files = fs.readdirSync(dir);

            await Promise.all(
                files.map(async (file) => {
                    const fullname = dir + "/" + file;
                    if (!excludes.includes(fullname)) {
                        const stat = fs.statSync(fullname);

                        if (recursive && stat.isDirectory()) {
                            await processDirectories([fullname], exts, ret, options);
                        } else if (stat.isFile()) {
                            const ext = path.extname(file);
                            if (exts.includes(ext)) {
                                let contents = fs.readFileSync(fullname, "utf8");
                                if (production && ext === ".js") {
                                    contents = await transformStdlibJs(contents, fullname, syntax, swc);
                                }
                                ret.files[fullname] = contents;
                            }
                        }
                    }
                })
            );
        })
    );
}

// DatePicker's synchronous property setters and DOM callbacks use locale-aware strptime.
const group0Paths = new Set([
    "src/builtin/sys.js",
    "src/lib/time.js",
    "src/lib/datetime.js",
    "src/lib/json.js",
    "src/lib/_locale.js",
    "src/lib/_strptime.js",
]);
const group1Paths = new Set([
    "src/lib/math.js",
    "src/lib/itertools.js",
    "src/lib/functools.js",
    "src/lib/contextlib.js",
    "src/lib/_random.js",
    "src/lib/collections.js",
    "src/lib/operator.js",
    "src/lib/keyword.js",
    "src/lib/string.js",
    "src/lib/re.js",
    "src/lib/locale.py",
    "src/lib/uuid.js",
    "src/lib/bisect.py",
    "src/lib/random.py",
]);
const group2Paths = new Set(["src/lib/calendar.js", "src/lib/decimal.js", "src/lib/fractions.js"]);
// Keep typing and dataclasses (with its dependencies) out of the general fallback chunk.
const group3Paths = new Set(["src/lib/dataclasses.py", "src/lib/copy.py", "src/lib/types.py", "src/lib/typing.js"]);

function writeSortedJsonFile(outfile, name, files) {
    const sortedFiles = {};
    for (const filename of Object.keys(files).sort()) {
        sortedFiles[filename] = files[filename];
    }
    fs.writeFileSync(outfile, "Sk." + name + "=" + JSON.stringify({ files: sortedFiles }, null, 2), "utf8");
}

function writeChunkedStdlib(ret, name, distDir) {
    const retFiles = ret.files;
    const fastFiles = {};
    const group1 = {};
    const group2 = {};
    const group3 = {};
    const slowFiles = {};
    for (const filename of Object.keys(retFiles).sort()) {
        if (group0Paths.has(filename)) {
            fastFiles[filename] = retFiles[filename];
        } else if (group1Paths.has(filename)) {
            group1[filename] = retFiles[filename];
            fastFiles[filename] = 1;
        } else if (group2Paths.has(filename)) {
            group2[filename] = retFiles[filename];
            fastFiles[filename] = 2;
        } else if (group3Paths.has(filename)) {
            group3[filename] = retFiles[filename];
            fastFiles[filename] = 3;
        } else {
            slowFiles[filename] = retFiles[filename];
            fastFiles[filename] = 4;
        }
    }
    fs.writeFileSync(path.join(distDir, "skulpt-stdlib.js"), "Sk." + name + "={files: " + JSON.stringify(fastFiles, null, 2) + "}", "utf8");
    fs.writeFileSync(path.join(distDir, "skulpt-stdlib-1.json"), JSON.stringify(group1, null, 2), "utf8");
    fs.writeFileSync(path.join(distDir, "skulpt-stdlib-2.json"), JSON.stringify(group2, null, 2), "utf8");
    fs.writeFileSync(path.join(distDir, "skulpt-stdlib-3.json"), JSON.stringify(group3, null, 2), "utf8");
    fs.writeFileSync(path.join(distDir, "skulpt-stdlib-4.json"), JSON.stringify(slowFiles, null, 2), "utf8");
}

async function buildJsonFile(name, dirs, exts, outfile, options) {
    options = options || {};
    const ret = { files: {} };

    await processDirectories(dirs, exts, ret, options);
    writeSortedJsonFile(outfile, name, ret.files);
}

async function packageStdlib({ distDir = "dist", production = false, syntax = "es2018", swc } = {}) {
    if (production && !swc) {
        throw new Error("An SWC compiler instance is required for production stdlib packaging");
    }
    const excludes = fs.existsSync(excludeFileName) ? JSON.parse(fs.readFileSync(excludeFileName, "utf8")) : [];
    const ret = { files: {} };

    await processDirectories(["src/builtin", "src/lib"], [".js", ".py"], ret, {
        recursive: true,
        excludes,
        production,
        syntax,
        swc,
    });

    if (production) {
        writeChunkedStdlib(ret, "builtinFiles", distDir);
        const outputs = [
            ["std-lib", "skulpt-stdlib.js"],
            ["group-1", "skulpt-stdlib-1.json"],
            ["group-2", "skulpt-stdlib-2.json"],
            ["group-3", "skulpt-stdlib-3.json"],
            ["group-4", "skulpt-stdlib-4.json"],
        ];
        for (const [label, file] of outputs) {
            const stat = fs.statSync(path.join(distDir, file));
            console.log(`${label} size: ${Math.round(stat.size / 1000)} kb`);
        }
    } else {
        writeSortedJsonFile(path.join(distDir, "skulpt-stdlib.js"), "builtinFiles", ret.files);
    }
}

async function main() {
    if (process.argv.includes("unit2")) {
        fs.mkdirSync("support/tmp", { recursive: true });
        await buildJsonFile("unit2", ["test/unit"], [".py"], "support/tmp/unit2.js", { recursive: true });
    } else if (process.argv.includes("unit3")) {
        fs.mkdirSync("support/tmp", { recursive: true });
        await buildJsonFile("unit3", ["test/unit3"], [".py"], "support/tmp/unit3.js");
    }
}

if (require.main === module) {
    main().catch((e) => {
        console.error(e);
        process.exit(1);
    });
}

module.exports = { packageStdlib };
