const assert = require("assert");
const fs = require("fs");
require("../support/run/require-skulpt").requireSkulpt(false);

const sources = {};
const load = (name) => Sk.misceval.asyncToPromise(() => Sk.importModule(name, false, true));
const suspend = Sk.misceval.promiseToSuspension;
Sk.configure({
    __future__: Sk.python3,
    read(filename) {
        const source = sources[filename];
        if (source === undefined) {
            throw "File not found: " + filename;
        }
        return typeof source === "function" ? source() : source;
    },
});

async function testOverlappingReads() {
    // Both callers miss the cache before the same source arrives.
    const response = Promise.resolve("on_load()\nclass Settings: pass\n");
    sources["./settings.py"] = () => suspend(response);
    let runs = 0;
    Sk.builtins.on_load = new Sk.builtin.func(() => {
        runs++;
        return Sk.builtin.none.none$;
    });
    const [first, second] = await Promise.all([load("settings"), load("settings")]);
    assert.strictEqual(runs, 1);
    assert.strictEqual(first.$d.Settings, second.$d.Settings);
}

async function run() {
    await testOverlappingReads();
    // Module __getattr__ may suspend and need not cache its result.
    Sk.builtins.resolve_export = new Sk.builtin.func((name) => suspend(Promise.resolve(name)));
    sources["./exports.py"] = `
__all__ = ["first", "second"]
def __getattr__(name):
    if name in __all__:
        return resolve_export(name)
    raise AttributeError(name)
`;
    sources["./named.py"] = "from exports import first as alias, second\n";
    sources["./wildcard.py"] = "from exports import *\n";
    const named = await load("named");
    assert.strictEqual(named.$d.alias.v, "first");
    assert.strictEqual(named.$d.second.v, "second");
    const wildcard = await load("wildcard");
    assert.strictEqual(wildcard.$d.first.v, "first");
    assert.strictEqual(wildcard.$d.second.v, "second");

    // A cold _strptime import must drive the suspended time import to completion.
    for (const name of ["_strptime", "datetime", "_locale"]) {
        const path = "src/lib/" + name + ".js";
        sources[path] = fs.readFileSync(path, "utf8");
    }
    let timeReads = 0;
    sources["src/lib/time.js"] = () => {
        timeReads++;
        return suspend(Promise.resolve(fs.readFileSync("src/lib/time.js", "utf8")));
    };
    await load("_strptime");
    assert((await load("time")).$d.strftime);
    assert.strictEqual(timeReads, 1);

    // Looking up the parent package's search path can itself suspend.
    sources["./dynamic.py"] = `
def __getattr__(name):
    if name == "__path__":
        return resolve_export(["generated"])
    raise AttributeError(name)
`;
    sources["generated/child.py"] = "value = 42\n";
    sources["./reader.py"] = "from dynamic import child\nvalue = child.value\n";
    assert.strictEqual((await load("reader")).$d.value.v, 42);
}

const timeout = setTimeout(() => assert.fail("Imports did not finish"), 5000);
run().finally(() => clearTimeout(timeout)).catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
