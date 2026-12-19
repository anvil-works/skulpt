const assert = require("assert");
require("../support/run/require-skulpt").requireSkulpt(false);
require("../dist/skulpt-stdlib.js");
const { groups } = require("../dist/skulpt-stdlib-groups.json");
const files = Object.assign({}, ...[1, 2, 3, 4].map((i) => require("../dist/skulpt-stdlib-" + i + ".json")));

// Check actual reads against the predicted group and the always-present files.
// Reset sys.modules between imports so an earlier test cannot supply a dependency.
async function run() {
    for (const name of ["fractions", "dataclasses", "unittest.gui", "pythonds.trees.balance"]) {
        const available = new Set(groups[name]);
        const missing = new Set();
        Sk.configure({
            __future__: Sk.python3,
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
