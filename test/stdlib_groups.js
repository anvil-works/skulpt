const assert = require("assert");
const fs = require("fs");
const vm = require("vm");
require("../support/run/require-skulpt").requireSkulpt(false);
require("../dist/skulpt-stdlib.js");
const { groups, scripts, filesByScript } = require("../dist/skulpt-stdlib-groups.json");
const files = Object.assign({}, ...[1, 2, 3, 4].map((i) => require("../dist/skulpt-stdlib-" + i + ".json")));

// A group script installs the same sources as the numbered chunks, without
// executing the modules. Give each import a fresh copy of the core index.
const core = Sk.builtinFiles.files;
// importMainWithBody resets sys.modules between imports.
async function run() {
    for (const name of Object.keys(groups)) {
        const script = scripts[name];
        assert(groups[name].includes(script.path), name);
        Sk.builtinFiles.files = { ...core };
        vm.runInThisContext(fs.readFileSync("dist/" + script.src, "utf8"));
        const expected = { ...core };
        const installed = Object.keys(core).filter(path => Sk.builtinFiles.files[path] !== core[path]);
        assert.deepStrictEqual(filesByScript[script.src], installed.sort(), name);
        const root = name.split(".")[0];
        assert.strictEqual(script.src, scripts[root].src);
        for (const [member, group] of Object.entries(groups)) {
            if (member === root || member.startsWith(root + ".")) {
                for (const path of group) {
                    expected[path] = files[path];
                }
            }
        }
        assert.deepStrictEqual(Sk.builtinFiles.files, expected, name);

        // The graph package requires os, turtle needs a browser document,
        // and test.test_support contains Python 2 syntax.
        if (name.startsWith("pythonds.graphs") || name === "turtle" || name === "test.test_support") {
            continue;
        }
        const missing = new Set();
        Sk.configure({
            __future__: Sk.python3,
            output() {},
            read(path) {
                if (typeof Sk.builtinFiles.files[path] === "string") {
                    return Sk.builtinFiles.files[path];
                }
                if (files[path] !== undefined) {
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
