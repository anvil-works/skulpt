// The stdlib mixes Python and JavaScript modules, so scanning Python import
// statements would miss dependencies. List only imports made during module
// initialisation. For example, typing.NamedTuple can fetch collections later.
const importsAtStartup = {
    antigravity: ["webbrowser"],
    calendar: ["itertools"],
    collections: ["keyword", "itertools", "operator"],
    contextlib: ["functools"],
    copy: ["types"],
    dataclasses: ["copy", "keyword", "re", "collections", "types"],
    decimal: ["math", "collections"],
    fractions: ["math", "decimal"],
    functools: ["collections"],
    linecache: ["_linecache", "functools"],
    logging: ["re"],
    "pythonds.trees.balance": ["pythonds.trees.bst"],
    random: ["_random", "math", "itertools", "bisect"],
    textwrap: ["re", "string"],
    traceback: ["collections", "itertools", "linecache"],
    unittest: ["re", "types", "collections", "contextlib", "unittest.suite", "unittest.loader", "unittest.runner"],
    "unittest.gui": ["document"],
    "unittest.loader": ["functools", "unittest.suite"],
};

function moduleNameFromPath(path) {
    return path.replace(/^src\/(lib|builtin)\//, "").replace(/(\/__init__)?\.(py|js)$/, "").replace(/\//g, ".");
}

function filesForImport(name, paths, imports) {
    // Iterating a Set also visits entries added in the loop. A shared dependency
    // or a cycle adds each module only once.
    const required = new Set([name]);
    for (const moduleName of required) {
        for (const child of imports[moduleName] || []) {
            required.add(child);
        }
    }
    return [...required].map(moduleName => paths.get(moduleName)).sort();
}

// The Anvil IDE follows direct imports to explain why a module is needed.
// For each module, the runtime server needs its own file and the files it
// imports, even when they come from different chunks. The core is already loaded.
module.exports = function stdlibGroups(files) {
    const paths = new Map();
    for (const [path, source] of Object.entries(files)) {
        if (source.startsWith("import _sk_fail")) {
            continue; // Stub for an unimplemented module.
        }
        paths.set(moduleNameFromPath(path), path);
    }

    const imports = {};
    for (const name of paths.keys()) {
        const children = new Set(importsAtStartup[name] || []);
        // Importing a submodule also executes its parent package.
        if (name.includes(".")) {
            children.add(name.slice(0, name.lastIndexOf(".")));
        }
        const available = [...children].filter(child => paths.has(child));
        if (available.length) {
            imports[name] = available;
        }
    }

    const groups = {};
    for (const name of paths.keys()) {
        groups[name] = filesForImport(name, paths, imports);
    }
    return { groups, imports, paths };
};
