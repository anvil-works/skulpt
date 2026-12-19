const assert = require("assert");
require("../support/run/require-skulpt").requireSkulpt(false);
require("../dist/skulpt-stdlib.js");
const { groups } = require("../dist/skulpt-stdlib-groups.json");
const files = Object.assign({}, ...[1, 2, 3, 4].map((i) => require("../dist/skulpt-stdlib-" + i + ".json")));

// Check the actual reads of each import against its predicted group.
// importMainWithBody resets sys.modules between imports.
async function run() {
    for (const name of Object.keys(groups)) {
        // The graph package requires os, turtle needs a browser document,
        // and test.test_support contains Python 2 syntax.
        if (name.startsWith("pythonds.graphs") || name === "turtle" || name === "test.test_support") {
            continue;
        }
        const available = new Set(groups[name]);
        const missing = new Set();
        Sk.configure({
            __future__: Sk.python3,
            output() {},
            read(path) {
                if (typeof Sk.builtinFiles.files[path] === "string") {
                    return Sk.builtinFiles.files[path];
                }
                if (files[path] !== undefined && !available.has(path)) {
                    missing.add(path);
                }
                return files[path];
            },
        });
        await Sk.misceval.asyncToPromise(() => Sk.importMainWithBody("main", false, "import " + name, true));
        assert.deepStrictEqual([...missing], [], name + " also read " + [...missing].join(", "));
    }
}

run().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
