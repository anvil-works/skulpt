const assert = require("assert");
require("../support/run/require-skulpt").requireSkulpt(false);

const downloadError = new Sk.builtin.RuntimeError("Reload the app");
Sk.configure({
    __future__: Sk.python3,
    read(path) {
        if (path === "./broken.py") {
            return Sk.misceval.promiseToSuspension(Promise.reject(downloadError));
        }
        if (path === "./missing.py") {
            return Sk.misceval.promiseToSuspension(Promise.reject(new Error("File not found")));
        }
    },
});

async function run() {
    const load = (name) => Sk.misceval.asyncToPromise(() => Sk.importModule(name, false, true));
    await assert.rejects(load("broken"), (error) => error === downloadError);
    await assert.rejects(load("missing"), Sk.builtin.ModuleNotFoundError);
}

run().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
