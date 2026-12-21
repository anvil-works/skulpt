// The native-only core must not download the compatibility dependencies.
const assert = require("assert");
const fs = require("fs");
const acorn = require("acorn");
const path = require("path");
const vm = require("vm");
const dist = process.argv[2] || "dist";
const compatTarget = Number(process.argv[3] || 2015);
const checkCompatSyntax = require("./compat-syntax");

for (const [file, includesFallbacks] of [[path.join(dist, "skulpt.min.js"), true], [path.join(dist, "modern/skulpt.modern.min.js"), false]]) {
    const core = fs.readFileSync(file, "utf8");
    if (includesFallbacks) {
        checkCompatSyntax(core, compatTarget);
    } else {
        acorn.parse(core, { ecmaVersion: 2020 });
    }
    const sources = JSON.parse(fs.readFileSync(file + ".map", "utf8")).sources;
    for (const dependency of [/node_modules\/jsbi\//, /support\/polyfills\/UnicodeData\.js$/]) {
        assert.strictEqual(sources.some((source) => dependency.test(source)), includesFallbacks,
            file + ": unexpected dependency inclusion: " + dependency);
    }
}
console.log("Build variants contain only their intended compatibility dependencies");

// Verify all packaged stdlib JS modules parse as ES2018 and re keeps optional regex
// features in runtime constructors.
const context = { Sk: {} };
vm.runInNewContext(fs.readFileSync(path.join(dist, "skulpt-stdlib.js"), "utf8"), context);
const loadedChunks = new Map();
const stdlibEntries = {};
for (const [moduleFile, value] of Object.entries(context.Sk.builtinFiles.files)) {
    if (typeof value === "number") {
        // Anvil's fork packages the shared stdlib in numbered JSON files.
        if (!loadedChunks.has(value)) {
            loadedChunks.set(
                value,
                JSON.parse(fs.readFileSync(path.join(dist, "skulpt-stdlib-" + value + ".json"), "utf8"))
            );
        }
        stdlibEntries[moduleFile] = loadedChunks.get(value)[moduleFile];
    } else {
        stdlibEntries[moduleFile] = value;
    }
}
let checkedStdlibJs = 0;
for (const [moduleFile, source] of Object.entries(stdlibEntries)) {
    if (!moduleFile.endsWith(".js")) {
        continue;
    }
    assert.strictEqual(typeof source, "string", "Packaged stdlib source is missing: " + moduleFile);
    acorn.parse(source, { ecmaVersion: 2018 });
    checkedStdlibJs++;
}
assert.ok(checkedStdlibJs > 0, "No packaged stdlib JS files found");
checkCompatSyntax(stdlibEntries["src/lib/re.js"], 2018);
console.log(`All ${checkedStdlibJs} packaged stdlib JS files parse as ES2018 and re keeps optional regex syntax in runtime constructors`);

// Verify the ES2015 compatibility core starts and runs with post-ES2015 runtime APIs removed.
const polyfillCtx = vm.createContext({ console, setTimeout, clearTimeout });
vm.runInContext(
    `
    delete Object.entries;
    delete Object.values;
    delete Object.fromEntries;
    delete Array.prototype.includes;
    delete Object.getPrototypeOf(Uint8Array.prototype).includes;
    delete Array.prototype.flat;
    delete String.prototype.padStart;
    delete String.prototype.matchAll;
    `,
    polyfillCtx
);
vm.runInContext(fs.readFileSync(path.join(dist, "skulpt.min.js"), "utf8"), polyfillCtx);
polyfillCtx.Sk.configure({
    __future__: polyfillCtx.Sk.python3,
    read: (filename) => {
        if (Object.prototype.hasOwnProperty.call(stdlibEntries, filename)) {
            return stdlibEntries[filename];
        }
        throw new Error("File not found: " + filename);
    },
    output: () => {},
});
polyfillCtx.Sk.importMainWithBody(
    "compat_polyfills",
    false,
    `
import re, json
from decimal import Decimal
d = {'a': 1, 'b': 2}
assert list(d.items()) == [('a', 1), ('b', 2)]
assert list(d.values()) == [1, 2]
assert b'abc'.hex() == '616263'
assert b'  abc  '.strip(b' ') == b'abc'
assert json.loads('{"x": 1}') == {'x': 1}
assert str(Decimal('1.25') + Decimal('2.75')) == '4.00'
it = re.finditer('a', 'a')
assert next(it, None).group(0) == 'a'
assert next(it, None) is None
assert next(it, None) is None
`,
    false
);
console.log("Compatibility polyfills passed in stripped ES2015 VM");
