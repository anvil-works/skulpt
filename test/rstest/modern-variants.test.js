import fs from "fs";
import { createRequire } from "module";
import path from "path";
import vm from "vm";
import { describe, expect, test } from "@rstest/core";
import * as acorn from "acorn";
import { assertFastProperties, buildRslibLib, rootDir } from "./helpers.js";

const require = createRequire(import.meta.url);
const checkCompatSyntax = require("../compat-syntax.js");
const distDir = path.resolve(rootDir, "dist");

function loadStdlibEntries() {
    const context = { Sk: {} };
    vm.runInNewContext(fs.readFileSync(path.join(distDir, "skulpt-stdlib.js"), "utf8"), context);
    return context.Sk.builtinFiles.files;
}

describe("Build variants and stdlib packaging", () => {
    test("compat and modern cores include only their intended compatibility dependencies", () => {
        const variants = [
            [path.join(distDir, "skulpt.min.js"), true],
            [path.join(distDir, "modern/skulpt.modern.min.js"), false],
        ];
        for (const [file, includesFallbacks] of variants) {
            const core = fs.readFileSync(file, "utf8");
            if (includesFallbacks) {
                checkCompatSyntax(core, 2015);
            } else {
                acorn.parse(core, { ecmaVersion: 2020 });
            }
            const sources = JSON.parse(fs.readFileSync(`${file}.map`, "utf8")).sources.map((source) =>
                path.resolve(path.dirname(file), source).replace(/\\/g, "/")
            );
            for (const dependency of [/node_modules\/jsbi\//, /support\/polyfills\/UnicodeData\.js$/]) {
                expect(sources.some((source) => dependency.test(source))).toBe(includesFallbacks);
            }
        }
    });

    test("packaged stdlib JS modules parse as ES2018 and re keeps optional regex in runtime constructors", () => {
        const stdlibEntries = loadStdlibEntries();
        let checkedStdlibJs = 0;
        for (const [moduleFile, source] of Object.entries(stdlibEntries)) {
            if (!moduleFile.endsWith(".js")) {
                continue;
            }
            expect(typeof source).toBe("string");
            acorn.parse(source, { ecmaVersion: 2018 });
            checkedStdlibJs += 1;
        }
        expect(checkedStdlibJs).toBeGreaterThan(0);
        checkCompatSyntax(stdlibEntries["src/lib/re.js"], 2018);
    });

    test("compat core starts and runs in a stripped ES2015 VM using its polyfills", () => {
        const stdlibEntries = loadStdlibEntries();
        const context = vm.createContext({ console, setTimeout, clearTimeout });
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
            context
        );
        vm.runInContext(fs.readFileSync(path.join(distDir, "skulpt.min.js"), "utf8"), context);
        context.Sk.configure({
            __future__: context.Sk.python3,
            read: (filename) => {
                if (Object.prototype.hasOwnProperty.call(stdlibEntries, filename)) {
                    return stdlibEntries[filename];
                }
                throw new Error(`File not found: ${filename}`);
            },
            output: () => {},
        });
        context.Sk.importMainWithBody(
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
    });

    test("modern production and development cores retain V8 fast properties", async () => {
        const modernDevDir = "support/tmp/rstest-modern-v8";
        buildRslibLib("modern-dev", modernDevDir);
        await assertFastProperties("dist/modern/skulpt.modern.min.js");
        await assertFastProperties(`${modernDevDir}/skulpt.modern.js`);
    });
});
