// Imports performed while initialising a module. Imports inside functions (e.g.
// collections in typing.NamedTuple) can still use the normal lazy loader.
const imports = {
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

// Resolve each import against the files actually shipped in this build.
// The synchronous core is already present on every page.
module.exports = function stdlibGroups(files) {
    const paths = new Map();
    for (const [path, source] of Object.entries(files)) {
        if (source.startsWith("import _sk_fail")) {
            continue;
        }
        const name = path.replace(/^src\/(lib|builtin)\//, "").replace(/(\/__init__)?\.(py|js)$/, "").replace(/\//g, ".");
        paths.set(name, path);
    }
    // Keep direct edges for explanations as well as the flattened download groups.
    const direct = {};
    for (const name of paths.keys()) {
        const children = new Set(imports[name] || []);
        if (name.includes(".")) {
            children.add(name.slice(0, name.lastIndexOf(".")));
        }
        const available = [...children].filter(child => paths.has(child));
        if (available.length) {
            direct[name] = available;
        }
    }
    const groups = {};
    for (const name of paths.keys()) {
        const required = new Set([name]);
        for (const dep of required) {
            for (const child of direct[dep] || []) {
                required.add(child);
            }
        }
        groups[name] = [...required].map(dep => paths.get(dep)).filter(Boolean).sort();
    }
    return { groups, imports: direct };
};
