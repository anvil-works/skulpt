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

async function run() {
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

    // Both readers start before shared.py arrives. A third arrives mid-initialisation.
    let reads = 0;
    let finish;
    const paused = new Promise((started) => {
        Sk.builtins.pause_import = new Sk.builtin.func(() => suspend(new Promise((resolve) => {
            finish = () => resolve(Sk.builtin.none.none$);
            started();
        })));
    });
    sources["./pkg/__init__.py"] = "__all__ = ['shared']\n";
    sources["./pkg/shared.py"] = () => {
        reads++;
        return suspend(Promise.resolve("pause_import()\nclass Marker: pass\n"));
    };
    for (const caller of ["first", "second", "third"]) {
        sources["./pkg/" + caller + ".py"] = "from . import shared\nmarker = shared.Marker\n";
    }
    const first = load("pkg.first");
    const second = load("pkg.second");
    await paused;
    const third = load("pkg.third");
    // A wildcard reader must wait for the same relative import as a named one.
    sources["./pkg/star.py"] = "from . import *\nmarker = shared.Marker\n";
    const star = load("pkg.star");
    finish();
    const [pkg] = await Promise.all([first, second, third, star]);
    assert.strictEqual(reads, 1);
    for (const caller of [pkg.$d.first, pkg.$d.second, pkg.$d.third, pkg.$d.star]) {
        assert.strictEqual(caller.$d.shared, pkg.$d.shared);
        assert.strictEqual(caller.$d.marker, pkg.$d.shared.$d.Marker);
    }

    // In a circular import, b can read a.x before the package exposes a.
    sources["./cycle/__init__.py"] = "";
    sources["./cycle/a.py"] = () => suspend(Promise.resolve("x = 1\nfrom . import b\n"));
    sources["./cycle/b.py"] = () => suspend(Promise.resolve("from . import a\ny = a.x\n"));
    const cycle = await load("cycle.a");
    assert.strictEqual(cycle.$d.b.$d.y.v, 1);

    // A host can start an import, then pass the unfinished suspension to
    // another fiber. Its recursive import must see the same partial module.
    sources["./container.py"] = () => suspend(Promise.resolve("early = 42\nimport helper\n"));
    sources["./helper.py"] = "import container\nvalue = container.early\n";
    const started = Sk.importModule("container", false, true);
    const container = await Sk.misceval.asyncToPromise(() => started);
    assert.strictEqual(container.$d.helper.$d.value.v, 42);

    // Two suspended imports can form a cycle even when started independently.
    sources["./left.py"] = () => suspend(Promise.resolve("import right\n"));
    sources["./right.py"] = () => suspend(Promise.resolve("import left\n"));
    const [left, right] = await Promise.all([load("left"), load("right")]);
    assert.strictEqual(left.$d.right, right);
    assert.strictEqual(right.$d.left, left);

    // A callback starts a new fiber, even when JS invokes it immediately.
    // It needs the finished class, unlike a recursive import in Context.run.
    let callback;
    Sk.builtins.host = Sk.ffi.proxy({
        launch(reader) {
            callback = reader();
        },
    });
    sources["./launch/__init__.py"] = `
def reader():
    from . import Marker
    return Marker.value
host.launch(reader)
class Marker:
    value = 42
`;
    await load("launch");
    assert.strictEqual(await callback, 42);

    const context = new Sk.misceval.context.Context();
    Sk.builtins.in_context = new Sk.builtin.func(() =>
        context.run(() => Sk.misceval.chain(Sk.importModule("recursive", false, true), (mod) => mod.$d.x))
    );
    sources["./recursive.py"] = () => suspend(Promise.resolve("x = 42\ny = in_context()\n"));
    assert.strictEqual((await load("recursive")).$d.y.v, 42);

    // Both callers see an exception raised by the module body. A retry
    // must start a fresh import.
    sources["./broken.py"] = () => suspend(Promise.resolve("raise ValueError('broken module')\n"));
    const failure = (error) => error instanceof Sk.builtin.ValueError && /broken module/.test(String(error));
    await Promise.all([assert.rejects(load("broken"), failure), assert.rejects(load("broken"), failure)]);
    sources["./one.py"] = sources["./two.py"] = "import broken\n";
    const checkTraceback = (name) => assert.rejects(load(name), (error) => {
        const frames = error.traceback.map((frame) => frame.filename);
        assert.deepStrictEqual(frames, ["./broken.py", "./" + name + ".py"]);
        return failure(error);
    });
    await Promise.all([checkTraceback("one"), checkTraceback("two")]);

    // A synchronous reader cannot wait. Its abandoned suspension must not
    // cause an unhandled rejection when the original import fails.
    const broken = load("broken");
    assert.throws(() => Sk.importModule("broken", false, false), Sk.builtin.SuspensionError);
    await assert.rejects(broken, failure);
    sources["./broken.py"] = "value = 42\n";
    assert.strictEqual((await load("broken")).$d.value.v, 42);

    // A synchronous builtin can start a chain of suspendable imports.
    // Retrying must execute both partial modules and read the child again.
    sources["./outer.js"] = `
function $builtinmodule() {
    return Sk.misceval.chain(Sk.importModule("middle", false, true), (middle) => ({ value: middle.$d.value }));
}
`;
    sources["./middle.py"] = "from broken_child import value\n";
    sources["./broken_child.py"] = () => suspend(Promise.reject(new Error("Read abandoned")));
    assert.throws(() => Sk.importModule("outer", false, false), Sk.builtin.SuspensionError);
    sources["./broken_child.py"] = "value = 42\n";
    assert.strictEqual((await load("outer")).$d.value.v, 42);

    // A listener can stop the scheduler before it hands the module to JS.
    const flag = new Sk.misceval.context.ContextVar("loading", { default: false });
    const unsubscribe = flag.onChange((next) => {
        if (!next) {
            throw new Error("interrupted on exit");
        }
    });
    Sk.builtins.pause_on_exit = new Sk.builtin.func(() => {
        flag.set(true);
        return suspend(Promise.resolve(Sk.builtin.none.none$));
    });
    sources["./paused.py"] = "pause_on_exit()\n";
    await assert.rejects(load("paused"), /interrupted on exit/);
    unsubscribe();
    sources["./paused.py"] = "value = 42\n";
    assert.strictEqual((await load("paused")).$d.value.v, 42);

    // A host interrupt can abandon the owner before it resumes.
    sources["./interrupted.py"] = "interrupt_here()\n";
    Sk.builtins.interrupt_here = new Sk.builtin.func(() =>
        new Sk.misceval.Suspension(undefined, undefined, { type: "host.pause" })
    );
    const interrupted = new Error("Interrupted");
    const owner = Sk.misceval.asyncToPromise(() => Sk.importModule("interrupted", false, true), {
        "host.pause": () => Promise.reject(interrupted),
    });
    const wasInterrupted = (error) => error === interrupted;
    await Promise.all([assert.rejects(owner, wasInterrupted), assert.rejects(load("interrupted"), wasInterrupted)]);
    sources["./interrupted.py"] = "value = 42\n";
    assert.strictEqual((await load("interrupted")).$d.value.v, 42);
}

const timeout = setTimeout(() => assert.fail("Imports did not finish"), 5000);
run().finally(() => clearTimeout(timeout)).catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
