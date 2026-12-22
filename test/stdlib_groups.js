const assert = require("assert");
const fs = require("fs");
const vm = require("vm");
require("../support/run/require-skulpt").requireSkulpt(false);
require("../dist/skulpt-stdlib.js");
const catalogue = require("../dist/skulpt-stdlib-groups.json");
const { groups, scripts, filesByScript } = catalogue;
const files = Object.assign({}, ...[1, 2, 3, 4].map((i) => require("../dist/skulpt-stdlib-" + i + ".json")));

const { importForTrace } = require("../support/build/stdlib-groups");

// A group script installs the same sources as the numbered chunks, without
// executing the modules. Give each import a fresh copy of the core index.
const core = Sk.builtinFiles.files;
// importMainWithBody resets sys.modules between imports.
async function run() {
    assert.deepStrictEqual(Object.keys(catalogue).sort(), ["filesByScript", "groups", "scripts"]);
    for (const name of Object.keys(groups)) {
        const script = scripts[name];
        const groupFiles = new Set(groups[name]);
        assert(groupFiles.has(script.path), name);
        Sk.builtinFiles.files = { ...core };
        vm.runInThisContext(fs.readFileSync("dist/" + script.src, "utf8"));
        const expected = { ...core };
        const installed = Object.keys(core).filter((path) => Sk.builtinFiles.files[path] !== core[path]);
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

        for (const mode of ["python3", "python2"]) {
            const missing = new Set();
            const ungrouped = new Set();
            Sk.configure({
                __future__: Sk[mode],
                output() {},
                read(path) {
                    if (Object.prototype.hasOwnProperty.call(files, path) && !groupFiles.has(path)) {
                        ungrouped.add(path);
                    }
                    if (typeof Sk.builtinFiles.files[path] === "string") {
                        return Sk.builtinFiles.files[path];
                    }
                    if (Object.prototype.hasOwnProperty.call(files, path)) {
                        missing.add(path);
                        return files[path];
                    }
                    return undefined;
                },
            });
            await importForTrace(Sk, mode, name);
            assert.deepStrictEqual([...missing], [], `${mode} ${name} also read ${[...missing].join(", ")}`);
            assert.deepStrictEqual([...ungrouped], [], `${mode} ${name} read files outside its group: ${[...ungrouped].join(", ")}`);
        }
    }
}

run().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
