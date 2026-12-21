import { execFileSync } from "child_process";
import fs from "fs";
import { createRequire } from "module";
import path from "path";
import { fileURLToPath } from "url";
import vm from "vm";

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const rootDir = path.resolve(__dirname, "../..");
const rslibBin = path.join(path.dirname(require.resolve("@rslib/core/package.json")), "bin/rslib.js");

export function resolveSkulptCore(corePath) {
    if (corePath) {
        return path.resolve(rootDir, corePath);
    }
    for (const candidate of ["dist/skulpt.min.js", "dist/skulpt.js"]) {
        const resolved = path.resolve(rootDir, candidate);
        if (fs.existsSync(resolved)) {
            return resolved;
        }
    }
    throw new Error("No Skulpt distribution found. Run `npm run build` or `npm run devbuild` first.");
}

export function loadSkulpt(corePath) {
    require(resolveSkulptCore(corePath));
    return globalThis.Sk;
}

export function discoverUnitModules(dir) {
    const absDir = path.resolve(rootDir, dir);
    const modules = [];

    for (const entry of fs.readdirSync(absDir).sort()) {
        const fullPath = path.join(absDir, entry);
        const stat = fs.statSync(fullPath);
        const basename = path.basename(entry, ".py");
        if (!basename.startsWith("test_")) {
            continue;
        }
        const isPyFile = stat.isFile() && path.extname(entry) === ".py";
        const isPyPkg = stat.isDirectory() && fs.existsSync(path.join(fullPath, "__init__.py"));
        if (isPyFile || isPyPkg) {
            modules.push(basename);
        }
    }
    return modules;
}

const unittestResultRe = /.*Ran.*passed:\s+(\d+)\s+failed:\s+(\d+)/g;
// Pre-existing Python 2 test module whose class does not inherit unittest.TestCase.
const allowEmptyModules = new Set(["test/unit/test_constructors"]);

export async function runUnitModule(Sk, dir, moduleName, python3) {
    let output = "";
    Sk.configure({
        syspath: [dir],
        read: (fname) => fs.readFileSync(path.resolve(rootDir, fname), "utf8"),
        output: (text) => {
            output += text;
        },
        __future__: python3 ? Sk.python3 : Sk.python2,
    });

    await Sk.misceval.asyncToPromise(() => Sk.importMain(moduleName, false, true));

    if (output.includes("Uncaught Error in")) {
        throw new Error(`Uncaught error in ${dir}/${moduleName}:\n${output}`);
    }

    let passed = 0;
    let failed = 0;
    for (const match of output.matchAll(unittestResultRe)) {
        passed += parseInt(match[1], 10);
        failed += parseInt(match[2], 10);
    }

    if (failed > 0) {
        throw new Error(`${dir}/${moduleName}: ${failed} failed (${passed} passed)\n${output}`);
    }
    if (passed === 0 && !allowEmptyModules.has(`${dir}/${moduleName}`)) {
        throw new Error(`${dir}/${moduleName}: no unittest results reported\n${output}`);
    }
    return { passed, failed, output };
}

export function buildRslibLib(lib, distPath) {
    execFileSync(process.execPath, [rslibBin, "build", "--lib", lib, "--dist-path", distPath], {
        cwd: rootDir,
        stdio: "pipe",
    });
}

export async function assertFastProperties(coreFile) {
    const hasFastProperties = new Function("object", "return %HasFastProperties(object);");
    const context = vm.createContext({ console, setTimeout, clearTimeout });
    vm.runInContext(fs.readFileSync(path.resolve(rootDir, coreFile), "utf8"), context);
    const Sk = context.Sk;

    const check = (stage) => {
        if (!hasFastProperties(Sk)) {
            throw new Error(`${coreFile}: Sk has dictionary properties ${stage}`);
        }
    };

    check("after core startup");
    vm.runInContext(fs.readFileSync(path.resolve(rootDir, "dist/skulpt-stdlib.js"), "utf8"), context);
    check("after stdlib loading");

    for (const future of [Sk.python3, Sk.python2]) {
        Sk.configure({
            __future__: future,
            read: (filename) => {
                const source = Sk.builtinFiles.files[filename];
                if (source === undefined) {
                    throw new Error(`File not found: ${filename}`);
                }
                return source;
            },
            output: () => {},
        });
        check("after Python configuration");
        await Sk.misceval.asyncToPromise(() =>
            Sk.importMainWithBody(
                "v8_smoke",
                false,
                "import re\nimport math\nfrom datetime import datetime\nvalues = [i * i for i in range(10)]\n",
                true
            )
        );
        check("after imports and execution");
    }
}
