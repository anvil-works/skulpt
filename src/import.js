/**
 * @namespace Sk
 *
 */

// this is stored into sys specially, rather than created by sys
Sk.sysmodules = new Sk.builtin.dict([]);
Sk.realsyspath = undefined;

/**
 * @param {string} name to look for
 * @param {string} ext extension to use (.py or .js)
 * @param {Object=} searchPath an iterable set of path strings
 */
Sk.importSearchPathForName = function (name, ext, searchPath) {
    var fn;
    var j;
    var fns = [];
    var nameAsPath = name.replace(/\./g, "/");
    var it, i;

    var tryPathAndBreakOnSuccess = function(filename, packagePath) {
        return Sk.misceval.chain(
            Sk.misceval.tryCatch(function() {
                return Sk.read(filename);
            }, function(e) { /* Exceptions signal "not found" */ }),
            function(code) {
                if (code !== undefined) {
                    // This will cause the iterFor() to return the specified value
                    return new Sk.misceval.Break({filename: filename, code: code, packagePath: packagePath});
                }
            }
        );
    };

    if (searchPath === undefined) {
        searchPath = Sk.realsyspath;
    }

    return Sk.misceval.iterFor(searchPath.tp$iter(), function(pathStr) {
        // For each element of path, try loading the module, and if that
        // doesn't work, try the corresponding package.
        return Sk.misceval.chain(
            tryPathAndBreakOnSuccess(pathStr.v + "/" + nameAsPath + ext, false), // module
            function(r) {
                return r ? r : tryPathAndBreakOnSuccess(pathStr.v + "/" + nameAsPath + "/__init__" + ext,
                                                        pathStr.v + "/" + nameAsPath); // package
            }
        );
    });
};



/**
 * currently only pull once from Sk.syspath. User might want to change
 * from js or from py.
 */
Sk.importSetUpPath = function (canSuspend) {
    var i;
    var paths;
    if (!Sk.realsyspath) {
        paths = [
            new Sk.builtin.str("src/builtin"),
            new Sk.builtin.str("src/lib"),
            new Sk.builtin.str(".")
        ];
        for (i = 0; i < Sk.syspath.length; ++i) {
            paths.push(new Sk.builtin.str(Sk.syspath[i]));
        }
        Sk.realsyspath = new Sk.builtin.list(paths);
    }
};

// Each Python importer appends its own frames while unwinding. Snapshot
// the dependency's traceback before the first caller can extend it.
function copyImportError(error) {
    if (!(error instanceof Sk.builtin.BaseException)) {
        return error;
    }
    const copy = Object.assign(Object.create(Object.getPrototypeOf(error)), error);
    copy.traceback = error.traceback.slice();
    return copy;
}

// Each executing module can be blocked on one other import. A cycle
// closes only when that chain reaches the module making this request.
// A host promise can hide a dependency outside the importer.
function wouldCycle(caller, target) {
    for (let dep = target; dep; dep = dep.waitingFor) {
        if (dep === caller) {
            return true;
        }
    }
    return false;
}

// Register before reading or running the body. Even a synchronous module
// can start a callback that imports it before its exports are ready.
class PendingImport {
    static get(modules, name) {
        return modules.$pendingImports && modules.$pendingImports.get(name);
    }

    constructor(modules, name, module) {
        this.waitingFor = null;
        // Starting a new program replaces sys.modules. Only clean up
        // the dictionary that this import started in.
        this.modules = modules;
        this.name = name;
        this.module = module;
        if (!modules.$pendingImports) {
            modules.$pendingImports = new Map();
        }
        modules.$pendingImports.set(name, this);
    }

    wait() {
        const caller = Sk.misceval.$currentImport;
        if (wouldCycle(caller, this)) {
            // Recursive imports may see the partial module in sys.modules.
            const partial = this.modules.quick$lookup(new Sk.builtin.str(this.name));
            if (partial === undefined) {
                throw new Sk.builtin.ImportError("Circular import before loading " + this.name);
            }
            return partial;
        }
        if (!this.completion) {
            this.completion = new Promise((resolve, reject) => {
                this.resolve = resolve;
                this.reject = reject;
            });
        }
        const waiter = Sk.misceval.promiseToSuspension(this.completion);
        // The caller may be suspended on a chain of nested imports. Suspension
        // wrappers forward data to run(), so each sees the same actual wait.
        waiter.data.$waitingFor = this;
        const resume = waiter.resume;
        waiter.resume = () => {
            try {
                return resume();
            } catch (error) {
                throw copyImportError(error);
            }
        };
        return waiter;
    }

    release() {
        this.modules.$pendingImports.delete(this.name);
        // The import is complete even if its waiters have yet to resume.
        this.waitingFor = null;
    }

    fail(error) {
        this.release();
        const name = new Sk.builtin.str(this.name);
        if (this.module.$initializing && this.modules.quick$lookup(name) === this.module) {
            this.modules.pop$item(name);
        }
        this.module.$initializing = false;
        if (this.reject) {
            this.reject(copyImportError(error));
        }
    }

    run(step) {
        // While a child import runs, its parent is waiting for it. When
        // control returns, keep only waits on other unfinished imports.
        const parent = Sk.misceval.$currentImport;
        if (parent) {
            parent.waitingFor = this;
        }
        Sk.misceval.$currentImport = this;
        this.waitingFor = null;
        try {
            const result = step();
            if (result instanceof Sk.misceval.Suspension) {
                this.waitingFor = result.data && result.data.$waitingFor;
                const frame = new Sk.misceval.Suspension(undefined, result);
                frame.$onDiscard = (error) => this.fail(error);
                frame.resume = () => {
                    // run() now owns cleanup, even if a handler rejects
                    // because resume() threw.
                    frame.$onDiscard = undefined;
                    return this.run(() => result.resume());
                };
                return frame;
            }
            this.release();
            if (this.resolve) {
                this.resolve(result);
            }
            return result;
        } catch (error) {
            this.fail(error);
            throw error;
        } finally {
            Sk.misceval.$currentImport = parent;
            if (parent) {
                // On suspension the parent reads the actual wait from
                // result.data.$waitingFor as its own run() unwinds.
                parent.waitingFor = null;
            }
        }
    }
}

/**
 * @param {string} name name of module to import
 * @param {boolean=} dumpJS whether to output the generated js code
 * @param {string=} modname what to call the module after it's imported if
 * it's to be renamed (i.e. __main__)
 * @param {string=} suppliedPyBody use as the body of the text for the module
 * rather than Sk.read'ing it.
 * @param {Object=} relativeToPackage perform import relative to this package
 * @param {boolean=} returnUndefinedOnTopLevelNotFound return 'undefined' rather than throwing ImportError if the *first* load failed
 * @param {boolean=} canSuspend whether we may return a Suspension object
 */
Sk.importModuleInternal_ = function (name, dumpJS, modname, suppliedPyBody, relativeToPackage, returnUndefinedOnTopLevelNotFound, canSuspend) {
    //dumpJS = true;
    var filename;
    var parentModName;
    var parentModule = relativeToPackage;
    var modNameSplit;
    var ret;
    var module;
    var topLevelModuleToReturn = null;
    var relativePackageName = relativeToPackage !== undefined ? relativeToPackage.tp$getattr(Sk.builtin.str.$name) : undefined;
    var absolutePackagePrefix = relativePackageName !== undefined ? relativePackageName.v + "." : "";
    Sk.importSetUpPath(canSuspend);

    if (relativeToPackage && !relativePackageName) {
        if (returnUndefinedOnTopLevelNotFound) {
            return undefined;
        } else {
            throw new Sk.builtin.ValueError("Attempted to import relative to invalid package (no name)");
        }
    }

    // if no module name override, supplied, use default name
    if (modname === undefined) {
        modname = absolutePackagePrefix + name;
    }

    modNameSplit = name.split(".");

    if (modNameSplit.length > 1) {
        // if we're a module inside a package (i.e. a.b.c), then we'll need to return the
        // top-level package ('a'). recurse upwards on our parent, importing
        // all parent packages. so, here we're importing 'a.b', which will in
        // turn import 'a', and then return 'a' eventually.
        parentModName = modNameSplit.slice(0, modNameSplit.length - 1).join(".");
        topLevelModuleToReturn = Sk.importModuleInternal_(parentModName, dumpJS, undefined, undefined, relativeToPackage, returnUndefinedOnTopLevelNotFound, canSuspend);
    }

    ret = Sk.misceval.chain(topLevelModuleToReturn, function(topLevelModuleToReturn_) {
        topLevelModuleToReturn = topLevelModuleToReturn_;

        const modules = Sk.sysmodules;
        const pending = PendingImport.get(modules, modname);
        if (pending) {
            return pending.wait();
        }

        // if leaf is already in sys.modules, early out
        const prev = modules.quick$lookup(new Sk.builtin.str(modname));
        if (prev !== undefined) {
            return prev;
        }

        module = new Sk.builtin.module();
        const loading = new PendingImport(modules, modname, module);
        return loading.run(() => Sk.misceval.chain(undefined, function() {
            var codeAndPath, co, googClosure;
            var searchFileName = name;
            var result;

            // Search for the last component inside its parent package.
            if (modNameSplit.length > 1) {
                if (!topLevelModuleToReturn) {
                    return undefined;
                }
                parentModule = modules.mp$subscript(new Sk.builtin.str(absolutePackagePrefix + parentModName));
                searchFileName = modNameSplit[modNameSplit.length-1];
            }

            if (typeof suppliedPyBody === "string") {
                filename = name + ".py";
                co = Sk.compile(suppliedPyBody, filename, "exec", canSuspend);
            } else {
                const path = parentModule && parentModule.tp$getattr(Sk.builtin.str.$path, true);
                let searchPath;
                co = Sk.misceval.chain(path, function(resolvedPath) {
                    searchPath = resolvedPath;
                    // If an onBeforeImport method is supplied, call it and if
                    // the result is false or a string, prevent the import.
                    // This allows for a user to conditionally prevent the usage
                    // of certain libraries.
                    if (Sk.onBeforeImport && typeof Sk.onBeforeImport === "function") {
                        return Sk.onBeforeImport(name);
                    }

                    return;
                }, function(result) {
                    if (result === false) {
                        throw new Sk.builtin.ImportError("Importing " + name + " is not allowed");
                    } else if (typeof result === "string") {
                        throw new Sk.builtin.ImportError(result);
                    }

                    // Try loading as a builtin (i.e. already in JS) module, then try .py files
                    return Sk.importSearchPathForName(searchFileName, ".js", searchPath);
                }, function(codeAndPath) {
                    if (codeAndPath) {
                        return {
                            funcname: "$builtinmodule", code: codeAndPath.code,
                            filename: codeAndPath.filename, packagePath: codeAndPath.packagePath
                        };
                    } else {
                        return Sk.misceval.chain(Sk.importSearchPathForName(searchFileName, ".py", searchPath), function(codeAndPath_) {
                            codeAndPath = codeAndPath_; // We'll want it in a moment
                            if (codeAndPath) {
                                return Sk.compile(codeAndPath.code, codeAndPath.filename, "exec", canSuspend);
                            }
                        }, function(co) {
                            if (co) {
                                co.packagePath = codeAndPath.packagePath;
                                return co;
                            }
                        });
                    }
                });

            }
            return co;

        }, function(co) {

            var finalcode;
            var withLineNumbers;
            var modscope;

            if (!co) {
                return undefined;
            }


            module.$js = co.code; // todo; only in DEBUG?
            finalcode = co.code;

            if (filename == null) {
                filename = co.filename;
            }

            if (Sk.dateSet == null || !Sk.dateSet) {
                finalcode = "Sk.execStart = Sk.lastYield = new Date();\n" + co.code;
                Sk.dateSet = true;
            }

            // if (!COMPILED)
            // {
            if (dumpJS) {
                withLineNumbers = function (code) {
                    var j;
                    var pad;
                    var width;
                    var i;
                    var beaut = Sk.js_beautify(code);
                    var lines = beaut.split("\n");
                    for (i = 1; i <= lines.length; ++i) {
                        width = ("" + i).length;
                        pad = "";
                        for (j = width; j < 5; ++j) {
                            pad += " ";
                        }
                        lines[i - 1] = "/* " + pad + i + " */ " + lines[i - 1];
                    }
                    return lines.join("\n");
                };
                finalcode = withLineNumbers(finalcode);
                Sk.debugout(finalcode);
            }
            // }

            if (co.funcname !== "$compiledmod") {
                // make sure eval returns the function - already done in Sk.compile
                // so only necessary with $builtinmodule type modules
                finalcode += "\n" + co.funcname + ";";
            }

            const pyModName = new Sk.builtin.str(modname);

            modscope = Sk.global["eval"](finalcode);
            module.init$dict(pyModName, Sk.builtin.none.none$);

            module["$d"].__package__ = co.packagePath
                ? pyModName
                : parentModName
                    ? new Sk.builtin.str(absolutePackagePrefix + parentModName)
                    : relativePackageName
                        ? relativePackageName
                        : Sk.builtin.none.none$;

            if (co.packagePath) {
                module["$d"]["__path__"] = new Sk.builtin.tuple([new Sk.builtin.str(co.packagePath)]);
            }
            if (co.filename && co.funcname !== "$builtinmodule") {
                module["$d"]["__file__"] = new Sk.builtin.str(co.filename);
            }
            // As in importlib._load_unlocked, a cycle can find the module in
            // sys.modules while its body runs. The parent only sees a finished child.
            module.$initializing = true;
            modules.mp$ass_subscript(pyModName, module);
            return Sk.misceval.chain(modscope(module["$d"]), (rv) => {
                module.$initializing = false;
                return rv;
            });
        }, function (modlocs) {
            var i;
            if (modlocs === undefined) {
                return undefined;
            }

            // Some builtin modules replace their globals entirely.
            // For their benefit, we copy over any of the standard
            // dunder-values they didn't supply.
            if (modlocs !== module["$d"]) {
                for (i in module["$d"]) {
                    if (!modlocs[i]) {
                        modlocs[i] = module["$d"][i];
                    }
                }
                module["$d"] = modlocs;
            }

            // If an onAfterImport method is defined on the global Sk
            // then call it now after a library has been successfully imported
            // and compiled.
            if (Sk.onAfterImport && typeof Sk.onAfterImport === "function") {
                try {
                    Sk.onAfterImport(name);
                } catch (e) {
                }
            }

            if (parentModule) {
                // Publish relative and dotted imports at the same point.
                parentModule.tp$setattr(new Sk.builtin.str(modNameSplit[modNameSplit.length - 1]), module);
            }
            return module;
        }));
    }, function(leaf) {
        // Missing-module handling and the return value depend on this caller.
        if (leaf === undefined) {
            if (returnUndefinedOnTopLevelNotFound && !topLevelModuleToReturn) {
                return undefined;
            }
            throw new Sk.builtin.ModuleNotFoundError("No module named " + Sk.misceval.objectRepr(new Sk.builtin.str(name)));
        }
        return topLevelModuleToReturn || leaf;
    });

    return canSuspend ? ret : Sk.misceval.retryOptionalSuspensionOrThrow(ret);
};

/**
 * @param {string} name the module name
 * @param {boolean=} dumpJS print out the js code after compilation for debugging
 * @param {boolean=} canSuspend can this function suspend and return a Suspension object?
 */
Sk.importModule = function (name, dumpJS, canSuspend) {
    return Sk.importModuleInternal_(name, dumpJS, undefined, undefined, undefined, false, canSuspend);
};

Sk.importMain = function (name, dumpJS, canSuspend) {
    Sk.dateSet = false;
    Sk.filesLoaded = false;
    // Added to reset imports
    Sk.sysmodules = new Sk.builtin.dict([]);
    Sk.realsyspath = undefined;

    Sk.resetCompiler();

    return Sk.importModuleInternal_(name, dumpJS, "__main__", undefined, undefined, false, canSuspend);
};

/**
 * **Run Python Code in Skulpt**
 *
 * When you want to hand Skulpt a string corresponding to a Python program this is the function.
 *
 * @param name {string}  File name to use for messages related to this run
 * @param dumpJS {boolean} print out the compiled javascript
 * @param body {string} Python Code
 * @param canSuspend {boolean}  Use Suspensions for async execution
 *
 */
Sk.importMainWithBody = function (name, dumpJS, body, canSuspend) {
    Sk.dateSet = false;
    Sk.filesLoaded = false;
    // Added to reset imports
    Sk.sysmodules = new Sk.builtin.dict([]);
    Sk.realsyspath = undefined;

    Sk.resetCompiler();

    return Sk.importModuleInternal_(name, dumpJS, "__main__", body, undefined, false, canSuspend);
};

/**
 * Imports internal python files into the `__builtin__` module. Used during startup
 * to compile and import all *.py files from the src/ directory.
 *
 * @param name {string}  File name to use for messages related to this run
 * @param dumpJS {boolean} print out the compiled javascript
 * @param body {string} Python Code
 * @param canSuspend {boolean}  Use Suspensions for async execution
 *
 */
Sk.importBuiltinWithBody = function (name, dumpJS, body, canSuspend) {
    return Sk.importModuleInternal_(name, dumpJS, "__builtin__."+name, body, undefined, false, canSuspend);
};

// Keep Python names intact until validation. Converting an arbitrary object
// to JS can produce undefined, which iterArray treats as the end of the list.
function forEachImportName(names, source, visit) {
    return Sk.misceval.iterFor(Sk.abstr.iter(names), (name) => {
        if (!Sk.builtin.checkString(name)) {
            throw new Sk.builtin.TypeError("Item in " + source + " must be str, not " + Sk.abstr.typeName(name));
        }
        return visit(name);
    });
}

// Like importlib._handle_fromlist, try to load missing package attributes
// as child modules, including the names listed in __all__ for a star import.
function loadFromList(pkg, fromlist) {
    function loadChild(name) {
        return Sk.misceval.chain(pkg.tp$getattr(name, true), (attr) => {
            if (attr === undefined) {
                return Sk.importModuleInternal_(name.v, undefined, undefined, undefined, pkg, true, true);
            }
        });
    }

    function loadName(name) {
        if (name.v !== "*") {
            return loadChild(name);
        }
        return Sk.misceval.chain(pkg.tp$getattr(new Sk.builtin.str("__all__"), true), (names) => {
            if (names) {
                return forEachImportName(names, "__all__", loadChild);
            }
        });
    }

    // Compiled imports pass a JS array of names. Direct calls to __import__
    // pass a Python iterable, including strings (one name per character).
    if (Array.isArray(fromlist)) {
        return Sk.misceval.iterArray(fromlist, (name) => loadName(new Sk.builtin.str(name)));
    }
    return forEachImportName(fromlist, "fromlist", loadName);
}

Sk.builtin.__import__ = function (name, globals, locals, fromlist, level) {
    //print("Importing: ", JSON.stringify(name), JSON.stringify(fromlist), level);
    //if (name == "") { debugger; }
    name = name.toString();

    // Save the Sk.globals variable importModuleInternal_ may replace it when it compiles
    // a Python language module.
    var saveSk = Sk.globals;

    // This might be a relative import, so first we get hold of the module object
    // representing this module's package (so we can search its __path__).
    // module.__package__ contains its name, so we use that to look it up in sys.modules.

    var relativeToPackage;
    var relativeToPackageName;
    var relativeToPackageNames;

    if (level == null) {
        level = Sk.__future__.absolute_import ? 0 : -1;
    }

    if (level !== 0 && globals["__package__"] && globals["__package__"] !== Sk.builtin.none.none$) {
        relativeToPackageName = globals["__package__"].v;
        if (relativeToPackageName && level > 0) {
            // Trim <level> packages off the end
            relativeToPackageNames = relativeToPackageName.split(".");
            if (level-1 >= relativeToPackageNames.length) {
                throw new Sk.builtin.ImportError("Attempted relative import beyond toplevel package");
            }
            relativeToPackageNames.length -= level-1;
            relativeToPackageName = relativeToPackageNames.join(".");
        }

        relativeToPackage = Sk.sysmodules.quick$lookup(new Sk.builtin.str(relativeToPackageName));
    }

    if (level > 0 && relativeToPackage === undefined) {
        throw new Sk.builtin.ImportError("Attempted relative import in non-package");
    }

    return Sk.misceval.chain(undefined, function() {
        // Attempt local load first (and just fall through to global
        // case if level == -1 and we fail to load the top-level package)
        if (level !== 0 && relativeToPackage !== undefined) {
            if (name === "") {
                // "from .. import ..."
                const pending = PendingImport.get(Sk.sysmodules, relativeToPackageName);
                return pending ? pending.wait() : relativeToPackage;
            } else {
                return Sk.importModuleInternal_(name, undefined, relativeToPackageName + "." + name, undefined, relativeToPackage, level==-1, true);
            }
        }
    }, function(ret) {
        if (ret === undefined) {
            // Either it was always a global import, or it was an
            // either-way import that just fell through.
            relativeToPackage = undefined;
            relativeToPackageName = undefined;
            return Sk.importModuleInternal_(name, undefined, undefined, undefined, undefined, false, true);
        } else {
            return ret;
        }
    }, function(ret) {
        if (typeof fromlist === "string") {
            fromlist = new Sk.builtin.str(fromlist);
        }
        if (Array.isArray(fromlist) ? !fromlist.length : !Sk.misceval.isTrue(fromlist)) {
            return ret;
        }
        // With a fromlist the caller needs the leaf rather than the top-level package.
        const leafName = (relativeToPackageName || "") + ((relativeToPackageName && name) ? "." : "") + name;
        const leaf = Sk.sysmodules.mp$subscript(new Sk.builtin.str(leafName));
        // Like CPython, let module __getattr__ supply a package's __path__.
        return Sk.misceval.chain(leaf.tp$getattr(Sk.builtin.str.$path, true), (path) => {
            if (path === undefined) {
                return leaf;
            }
            return Sk.misceval.chain(loadFromList(leaf, fromlist), () => leaf);
        });
    }, function(ret) {
        if (saveSk !== Sk.globals) {
            Sk.globals = saveSk;
        }
        return ret;
    });
};

Sk.importFrom = function (module, name) {
    return Sk.misceval.chain(module.tp$getattr(name, true), (value) => {
        if (value !== undefined) {
            return value;
        }
        // Like CPython's _PyEval_ImportFrom, try sys.modules on any attribute
        // miss. A cycle can reach an unpublished child, and a package can
        // also delete the binding after the child finished loading.
        const moduleName = module.$d && module.$d.__name__;
        if (moduleName instanceof Sk.builtin.str) {
            const child = Sk.sysmodules.quick$lookup(new Sk.builtin.str(moduleName.v + "." + name.v));
            if (child !== undefined && child !== Sk.builtin.none.none$) {
                return child;
            }
        }
        throw new Sk.builtin.ImportError("cannot import name '" + name.v + "' from " + module.sk$attrError());
    });
};

Sk.importStar = function (module, loc, global) {
    return Sk.misceval.chain(module.tp$getattr(new Sk.builtin.str("__all__"), true), (names) => {
        if (names) {
            return forEachImportName(names, "__all__", (name) =>
                Sk.misceval.chain(Sk.abstr.gattr(module, name, true), (value) => {
                    loc[name.v] = value;
                })
            );
        }
        if (!module.$d) {
            throw new Sk.builtin.ImportError("from-import-* object has no __dict__ and no __all__");
        }
        for (const name of Object.getOwnPropertyNames(module["$d"])) {
            if (!name.startsWith("_")) {
                loc[name] = module["$d"][name];
            }
        }
    });
};

Sk.exportSymbol("Sk.importFrom", Sk.importFrom);
Sk.exportSymbol("Sk.importMain", Sk.importMain);
Sk.exportSymbol("Sk.importMainWithBody", Sk.importMainWithBody);
Sk.exportSymbol("Sk.importBuiltinWithBody", Sk.importBuiltinWithBody);
Sk.exportSymbol("Sk.builtin.__import__", Sk.builtin.__import__);
Sk.exportSymbol("Sk.importStar", Sk.importStar);
