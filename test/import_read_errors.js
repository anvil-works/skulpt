const assert = require("assert");
require("../support/run/require-skulpt").requireSkulpt(false);

const downloadError = new Sk.builtin.ModuleReadError("Reload the app");
Sk.configure({
    __future__: Sk.python3,
    read(path) {
        if (path === "./unreadable.py") {
            throw new Sk.builtin.ModuleReadError("Access denied");
        }
        if (path === "./broken.py") {
            return Sk.misceval.promiseToSuspension(Promise.reject(downloadError));
        }
        if (path === "./missing.py") {
            return Sk.misceval.promiseToSuspension(Promise.reject(new Error("File not found")));
        }
        // Some readers throw OSError for every missing candidate, including broken.js.
        throw new Sk.builtin.OSError("File not found: " + path);
    },
});

async function run() {
    const load = (name) => Sk.misceval.asyncToPromise(() => Sk.importModule(name, false, true));
    await assert.rejects(load("unreadable"), Sk.builtin.ModuleReadError);
    await assert.rejects(load("missing"), Sk.builtin.ModuleNotFoundError);

    const source = `try:
    import broken
except ImportError:
    result = "fallback"
except OSError as error:
    result = error
`;
    const main = await Sk.misceval.asyncToPromise(() => Sk.importMainWithBody("main", false, source, true));
    assert.strictEqual(main.$d.result, downloadError);
}

run().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
