const fs = require("fs");
const vm = require("vm");

const osFailure = /^NotImplementedImportError: os is not yet implemented in Skulpt/;
const documentFailure = /^ExternalError: ReferenceError: document is not defined/;
const syntaxFailure = /^SyntaxError:/;

// Known import failures in headless Node, per Python mode. Any other failure
// aborts the build so a broken module cannot silently emit an incomplete group.
const knownFailures = {
    python3: {
        "pythonds.graphs": osFailure,
        "pythonds.graphs.adjGraph": osFailure,
        "pythonds.graphs.priorityQueue": osFailure,
        "test.test_support": syntaxFailure,
        turtle: documentFailure,
    },
    python2: {
        "pythonds.graphs": osFailure,
        "pythonds.graphs.adjGraph": osFailure,
        "pythonds.graphs.priorityQueue": osFailure,
        "test.ann_module": syntaxFailure,
        "test.ann_module2": syntaxFailure,
        "test.ann_module3": syntaxFailure,
        "test.good_getattr": syntaxFailure,
        traceback: syntaxFailure,
        turtle: documentFailure,
    },
};

function moduleNameFromPath(filePath) {
    return filePath.replace(/^src\/(lib|builtin)\//, "").replace(/(\/__init__)?\.(py|js)$/, "").replace(/\//g, ".");
}

async function traceImport(coreScript, mode, name, files, allFiles, reads) {
    const context = vm.createContext({ console, TextEncoder, TextDecoder, setTimeout, clearTimeout });
    coreScript.runInContext(context);
    const Sk = context.Sk;
    Sk.builtinFiles = { files: { ...allFiles } };
    Sk.configure({
        __future__: Sk[mode],
        output() {},
        read(filename) {
            if (Object.prototype.hasOwnProperty.call(files, filename)) {
                reads.add(filename);
            }
            if (Object.prototype.hasOwnProperty.call(allFiles, filename)) {
                return allFiles[filename];
            }
            return undefined;
        },
    });
    await importForTrace(Sk, mode, name);
}

async function importForTrace(Sk, mode, name) {
    try {
        await Sk.misceval.asyncToPromise(() =>
            Sk.importMainWithBody("main", false, "import " + name, true)
        );
    } catch (error) {
        const expected = Object.prototype.hasOwnProperty.call(knownFailures[mode], name) ? knownFailures[mode][name] : null;
        const message = String(error);
        if (!expected || !expected.test(message)) {
            throw new Error(`Tracing ${mode} import ${name} failed: ${message}`);
        }
    }
}

// Trace each module's startup imports in an isolated Skulpt runtime to find
// all non-core stdlib files it reads, even when they come from different chunks.
async function stdlibGroups(files, coreFiles) {
    const coreFile = "dist/skulpt.min.js";
    const paths = new Map();
    for (const [filePath, source] of Object.entries(files)) {
        if (source.startsWith("import _sk_fail")) {
            continue; // Stub for an unimplemented module.
        }
        paths.set(moduleNameFromPath(filePath), filePath);
    }

    const coreScript = new vm.Script(fs.readFileSync(coreFile, "utf8"), { filename: coreFile });
    const allFiles = { ...coreFiles, ...files };
    const groups = {};
    for (const [name, filePath] of paths) {
        // Always include the module's own file, even if an earlier package
        // failure prevents Skulpt from reaching it during import.
        const reads = new Set([filePath]);
        await traceImport(coreScript, "python3", name, files, allFiles, reads);
        await traceImport(coreScript, "python2", name, files, allFiles, reads);
        groups[name] = [...reads].sort();
    }
    return { groups, paths };
}

module.exports = { stdlibGroups, importForTrace };
