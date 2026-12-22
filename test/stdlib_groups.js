const assert = require("assert");
require("../support/run/require-skulpt").requireSkulpt(false);
require("../dist/skulpt-stdlib.js");
const catalogue = require("../dist/skulpt-stdlib-groups.json");
const { groups } = catalogue;
const files = Object.assign({}, ...[1, 2, 3, 4].map((i) => require("../dist/skulpt-stdlib-" + i + ".json")));

const { importForTrace } = require("../support/build/stdlib-groups");

// Check the built catalogue with the real core index and numbered chunks.
// importMainWithBody resets sys.modules between imports.
async function run() {
    for (const [name, paths] of Object.entries(groups)) {
        const groupFiles = new Set(paths);
        for (const mode of ["python3", "python2"]) {
            const ungrouped = new Set();
            Sk.configure({
                __future__: Sk[mode],
                output() {},
                read(path) {
                    if (Object.prototype.hasOwnProperty.call(files, path) && !groupFiles.has(path)) {
                        ungrouped.add(path);
                    }
                    if (typeof Sk.builtinFiles.files[path] === "string") {
                        return Sk.builtinFiles.files[path];
                    }
                    if (Object.prototype.hasOwnProperty.call(files, path)) {
                        return files[path];
                    }
                    return undefined;
                },
            });
            await importForTrace(Sk, mode, name);
            assert.deepStrictEqual([...ungrouped], [], `${mode} ${name} read files outside its group: ${[...ungrouped].join(", ")}`);
        }
    }
}

run().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
