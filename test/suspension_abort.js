const assert = require("assert");
require("../support/run/require-skulpt").requireSkulpt(false);

const sources = {
    "./two_pauses.py": "pause()\nrequest()\n",
    "./recovered.py": "try:\n    request()\nexcept ValueError:\n    recovered = True\n",
    "./broken.py": "import dependency\nraise ValueError('after import')\n",
    "./dependency.py": "pause()\nready = True\n",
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

async function testCompletedDependencySurvivesImporterFailure() {
    // Both modules resume on the same turn. Only the importer fails.
    const load = () => Sk.importModule("broken", false, true);
    await assert.rejects(Sk.misceval.asyncToPromise(load), Sk.builtin.ValueError);
    assert.strictEqual(lookup("broken"), undefined);
    assert(lookup("dependency"), "The completed dependency should still be cached");
    assert.strictEqual(lookup("dependency").$d.ready, Sk.builtin.bool.true$);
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
    Sk.builtins.request = new Sk.builtin.func(() => {
        // The host stops waiting before the request fails. Skulpt must
        // still handle the rejection.
        const pending = new Promise((resolve, reject) => setImmediate(() => reject(new Error("Late failure"))));
        return Sk.misceval.promiseToSuspension(pending);
    });

    // The import has already resumed once. Its new frame needs its own hook.
    let pauses = 0;
    const load = () => Sk.importModule("two_pauses", false, true);
    await assert.rejects(Sk.misceval.asyncToPromise(load, {
        "Sk.promise"() {
            if (++pauses === 2) {
                return Promise.reject(stop);
            }
        },
    }), (error) => error === stop);
    assert.strictEqual(lookup("two_pauses"), undefined);
}

async function testPythonCanCatchRejection() {
    // A failed request resumes Python, so the module can finish importing.
    Sk.builtins.request = new Sk.builtin.func(() =>
        Sk.misceval.promiseToSuspension(Promise.reject(new Sk.builtin.ValueError("Operation failed")))
    );
    const load = () => Sk.importModule("recovered", false, true);
    const mod = await Sk.misceval.asyncToPromise(load);
    assert.strictEqual(mod.$d.recovered, Sk.builtin.bool.true$);
    assert.strictEqual(lookup("recovered"), mod);
}

async function run() {
    await testInterruptedImport();
    await testCompletedDependencySurvivesImporterFailure();
    await testReplacedModule();
    await testHostRejection();
    await testPythonCanCatchRejection();
}

run().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
