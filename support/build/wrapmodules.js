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
    const { minifyjs = false, syntax = "es2018", swc, excludes = [], recursive = false } = options;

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
                                if (minifyjs && ext === ".js") {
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

async function buildJsonFile(name, dirs, exts, outfile, options) {
    options = options || {};
    const ret = { files: {} };

    await processDirectories(dirs, exts, ret, options);

    const sortedFiles = {};
    for (const filename of Object.keys(ret.files).sort()) {
        sortedFiles[filename] = ret.files[filename];
    }
    fs.writeFileSync(outfile, "Sk." + name + "=" + JSON.stringify({ files: sortedFiles }), "utf8");
    console.log("Updated " + outfile + ".");
}

async function packageStdlib({ distDir = "dist", syntax = "es2018", swc } = {}) {
    if (!swc) {
        throw new Error("An SWC compiler instance is required for stdlib packaging");
    }
    const excludes = fs.existsSync(excludeFileName) ? JSON.parse(fs.readFileSync(excludeFileName, "utf8")) : [];
    await buildJsonFile("builtinFiles", ["src/builtin", "src/lib"], [".js", ".py"], path.join(distDir, "skulpt-stdlib.js"), {
        recursive: true,
        minifyjs: true,
        excludes,
        swc,
        syntax,
    });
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
    main().catch((err) => {
        console.error(err);
        process.exit(1);
    });
}

module.exports = { packageStdlib };
