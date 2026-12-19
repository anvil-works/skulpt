const assert = require("assert");
const fs = require("fs");
require("../support/run/require-skulpt").requireSkulpt(false);

const sources = {};
const load = (name, handlers) => Sk.misceval.asyncToPromise(() => Sk.importModule(name, false, true), handlers);
const suspend = Sk.misceval.promiseToSuspension;
Sk.configure({
    __future__: Sk.python3,
    shouldWaitForImport: (suspension) => suspension.data.isFileRead === true,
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

function download(source) {
    const suspension = suspend(Promise.resolve(source));
    suspension.data.isFileRead = true;
    return suspension;
}

async function testDependencyDownloads() {
    // panel pauses twice before defining Panel. Both the direct importer
    // (click) and the indirect importer (other) must follow both downloads.
    sources["./panel/__init__.py"] = "from . import layout\nimport theme\nclass Panel: pass\n";
    sources["./panel/layout.py"] = () => download("import panel\n");
    sources["./theme.py"] = () => download("colour = 'green'\n");
    sources["./click.py"] = "from panel import Panel\n";
    sources["./other.py"] = "from click import Panel\n";
    const [panel, click, other] = await Promise.all([load("panel"), load("click"), load("other")]);
    assert.strictEqual(click.$d.Panel, panel.$d.Panel);
    assert.strictEqual(other.$d.Panel, panel.$d.Panel);
}

async function testSharedDependencyIsNotACycle() {
    // toolbar and preferences both wait for config. When toolbar resumes first,
    // it must wait for preferences to define Settings.
    sources["./config.py"] = "import defaults\n";
    sources["./defaults.py"] = () => download("value = 42\n");
    sources["./toolbar.py"] = "import config\nfrom preferences import Settings\n";
    sources["./preferences.py"] = "import config\nclass Settings: pass\n";

    const [, toolbar, preferences] = await Promise.all([load("config"), load("toolbar"), load("preferences")]);
    assert.strictEqual(toolbar.$d.Settings, preferences.$d.Settings);
}

async function testConcurrentCycle() {
    sources["./left.py"] = "import helper\nimport right\n";
    sources["./helper.py"] = () => download("value = 42\n");
    sources["./right.py"] = "import left\n";

    // A loop of already fulfilled promises would starve the timeout below.
    let waits = 0;
    const handlers = {
        "Sk.promise"() {
            assert(++waits < 10, "imports kept waiting after helper arrived");
        },
    };
    const [left, right] = await Promise.all([load("left", handlers), load("right", handlers)]);
    assert.strictEqual(left.$d.right, right);
    assert.strictEqual(right.$d.left, left);
}

async function testFailedDependency() {
    sources["./report.py"] = "import missing_data\n";
    sources["./missing_data.py"] = () => download(Promise.reject(new Error("offline")));
    await Promise.all([
        assert.rejects(load("report"), Sk.builtin.ImportError),
        assert.rejects(load("report"), Sk.builtin.ImportError),
    ]);
    sources["./missing_data.py"] = "count = 42\n";
    assert.strictEqual((await load("report")).$d.missing_data.$d.count.v, 42);
}

async function testCallbackAfterDownload() {
    // After importing prices, catalog needs the other caller to signal it.
    // Waiting for catalog to finish here would strand both callers.
    let signal;
    const ready = new Promise((resolve) => {
        signal = resolve;
    });
    Sk.builtins.wait_for_reader = new Sk.builtin.func(() => suspend(ready));
    Sk.builtins.reader_finished = new Sk.builtin.func(() => {
        signal(Sk.builtin.none.none$);
        return Sk.builtin.none.none$;
    });
    sources["./catalog.py"] = "import prices\nregion = 'GB'\nwait_for_reader()\n";
    sources["./prices.py"] = () => download("currency = 'GBP'\n");
    sources["./read_region.py"] = "from catalog import region\nreader_finished()\n";
    const [, reader] = await Promise.all([load("catalog"), load("read_region")]);
    assert.strictEqual(reader.$d.region.v, "GB");
}

async function run() {
    await testOverlappingReads();
    await testDependencyDownloads();
    await testCallbackAfterDownload();
    await testFailedDependency();
    await testSharedDependencyIsNotACycle();
    await testConcurrentCycle();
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

    // A subsequent configuration may use the same reader without opting in.
    // An ordinary import then returns the partial module immediately.
    Sk.configure({ __future__: Sk.python3 });
    sources["./partial.py"] = "import final_dependency\n";
    sources["./final_dependency.py"] = () => download("value = 42\n");
    const loading = load("partial");
    const partial = Sk.importModule("partial", false, true);
    assert.strictEqual(partial, await loading);
}

const timeout = setTimeout(() => assert.fail("Imports did not finish"), 5000);
run().finally(() => clearTimeout(timeout)).catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
