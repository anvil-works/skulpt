const assert = require("assert");
require("../support/run/require-skulpt").requireSkulpt(false);

const sources = {
    "./page.py": "import layout\nready = layout.ready\n",
    "./pkg/__init__.py": "def load():\n    from . import child\n",
    "./pkg/child.py": "pause()\n",
    "./layout.py": "pause()\nready = True\n",
};
Sk.configure({
    __future__: Sk.python3,
    read(path) {
        if (!(path in sources)) {
            throw "File not found: " + path;
        }
        return sources[path];
    },
});
Sk.builtins.pause = new Sk.builtin.func(() => Sk.misceval.promiseToSuspension(Promise.resolve(Sk.builtin.none.none$)));
const loadPage = () => Sk.importModule("page", false, true);
const lookup = (name) => Sk.sysmodules.quick$lookup(new Sk.builtin.str(name));

async function testInterruptedImport() {
    // Neither module can finish if the host stops before resuming layout.
    const stop = new Error("Stopped by host");
    await assert.rejects(Sk.misceval.asyncToPromise(loadPage, {
        "Sk.promise"() {
            assert(lookup("page").$initializing && lookup("layout").$initializing);
            throw stop;
        },
    }), (error) => error === stop);
    assert.strictEqual(lookup("page"), undefined);
    assert.strictEqual(lookup("layout"), undefined);

    // A synchronous caller also abandons the stack when it cannot wait.
    assert.throws(() => Sk.misceval.retryOptionalSuspensionOrThrow(loadPage()), Sk.builtin.SuspensionError);
    assert.strictEqual(lookup("page"), undefined);
    assert.strictEqual(lookup("layout"), undefined);
    const page = await Sk.misceval.asyncToPromise(loadPage);
    assert.strictEqual(page.$d.ready, Sk.builtin.bool.true$);
}

async function testReplacedModule() {
    const name = new Sk.builtin.str("pkg.child");
    const pkg = await Sk.misceval.asyncToPromise(() => Sk.importModule("pkg", false, true));
    const stop = new Error("Stopped before resume");
    const load = () => Sk.misceval.callsimOrSuspendArray(pkg.$d.load, []);
    await assert.rejects(Sk.misceval.asyncToPromise(load, {
        "Sk.promise"(susp) {
            // The host stops in its outer wrapper. The child import's own
            // resume() never runs, so its abort hook must still fire.
            susp.resume = () => {
                assert.strictEqual(pkg.$initializing, true);
                assert.strictEqual(pkg.$d.child, lookup("pkg.child"));
                Sk.sysmodules.mp$ass_subscript(name, Sk.builtin.none.none$);
                throw stop;
            };
        },
    }), (error) => error === stop);
    assert.strictEqual(lookup("pkg.child"), Sk.builtin.none.none$);
    assert.strictEqual(pkg.$d.child, undefined);
    assert.strictEqual(lookup("pkg"), pkg);
    assert.strictEqual(pkg.$initializing, false);
}

async function testHostRejection() {
    const stop = new Error("Stopped on the second pause");
    const events = [];
    let rejectPending;
    const pending = new Promise((resolve, reject) => { rejectPending = reject; });
    const operation = () => Sk.misceval.tryCatch(
        () => Sk.misceval.chain(
            Sk.misceval.promiseToSuspension(Promise.resolve()),
            () => Sk.misceval.promiseToSuspension(pending)
        ),
        () => events.push("caught"),
        (error) => events.push(error)
    );
    let pauses = 0;
    await assert.rejects(Sk.misceval.asyncToPromise(operation, {
        "Sk.promise"() {
            if (++pauses === 2) {
                return Promise.reject(stop);
            }
        },
    }), (error) => error === stop);
    // The interrupted operation may still fail later. The host never
    // awaited its promise, so Skulpt must handle the rejection.
    rejectPending(new Error("Late failure"));
    assert.deepStrictEqual(events, [stop]);

    // Once resume has started, even an uncaught exception must not also
    // trigger the abort hook on the same frame.
    const failure = new Error("Operation failed");
    const failing = () => Sk.misceval.tryCatch(
        () => Sk.misceval.promiseToSuspension(Promise.reject(failure)),
        (error) => {
            events.push("caught");
            throw error;
        },
        () => events.push("aborted")
    );
    await assert.rejects(Sk.misceval.asyncToPromise(failing), (error) => error === failure);
    assert.deepStrictEqual(events, [stop, "caught"]);
}

async function run() {
    await testInterruptedImport();
    await testReplacedModule();
    await testHostRejection();
}

run().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
