// Minimal runtime polyfills for ES2016-ES2020 methods used by core and stdlib
// in compatibility builds (replacing Closure Compiler's rewritePolyfills).
// Omitted from native-only (ES2020+) builds; can be removed once the compat
// baseline reaches ES2020.
if (!SKULPT_NATIVE_ONLY) {
    if (!Array.prototype.includes) {
        Object.defineProperty(Array.prototype, "includes", {
            configurable: true,
            writable: true,
            value: function includes(searchElement, fromIndex) {
                var target = Object(this);
                var len = target.length >>> 0;
                if (len === 0) {
                    return false;
                }
                var n = fromIndex | 0;
                var k = Math.max(n >= 0 ? n : len + n, 0);
                while (k < len) {
                    var el = target[k];
                    if (el === searchElement || (el !== el && searchElement !== searchElement)) {
                        return true;
                    }
                    k++;
                }
                return false;
            },
        });
    }

    if (typeof Uint8Array !== "undefined" && !Uint8Array.prototype.includes) {
        Object.defineProperty(Uint8Array.prototype, "includes", {
            configurable: true,
            writable: true,
            value: Array.prototype.includes,
        });
    }

    if (!Object.entries) {
        Object.defineProperty(Object, "entries", {
            configurable: true,
            writable: true,
            value: function entries(obj) {
                var keys = Object.keys(obj);
                var out = new Array(keys.length);
                for (var i = 0; i < keys.length; i++) {
                    out[i] = [keys[i], obj[keys[i]]];
                }
                return out;
            },
        });
    }

    if (!Object.values) {
        Object.defineProperty(Object, "values", {
            configurable: true,
            writable: true,
            value: function values(obj) {
                var keys = Object.keys(obj);
                var out = new Array(keys.length);
                for (var i = 0; i < keys.length; i++) {
                    out[i] = obj[keys[i]];
                }
                return out;
            },
        });
    }

    if (!String.prototype.padStart) {
        Object.defineProperty(String.prototype, "padStart", {
            configurable: true,
            writable: true,
            value: function padStart(targetLength, padString) {
                if (this == null) {
                    throw new TypeError("String.prototype.padStart called on null or undefined");
                }
                var str = String(this);
                var len = targetLength >> 0;
                if (str.length >= len) {
                    return str;
                }
                var pad = padString === undefined ? " " : String(padString);
                if (pad.length === 0) {
                    return str;
                }
                var needed = len - str.length;
                var filler = pad;
                while (filler.length < needed) {
                    filler += pad;
                }
                return filler.slice(0, needed) + str;
            },
        });
    }

    if (!Array.prototype.flat) {
        Object.defineProperty(Array.prototype, "flat", {
            configurable: true,
            writable: true,
            value: function flat(depth) {
                var target = Object(this);
                var len = target.length >>> 0;
                var maxDepth = depth === undefined ? 1 : Number(depth);
                if (isNaN(maxDepth)) {
                    maxDepth = 0;
                }
                var out = [];
                (function flatten(source, sourceLen, currentDepth) {
                    for (var i = 0; i < sourceLen; i++) {
                        if (!(i in source)) {
                            continue;
                        }
                        var el = source[i];
                        if (currentDepth > 0 && Array.isArray(el)) {
                            flatten(el, el.length >>> 0, currentDepth - 1);
                        } else {
                            out.push(el);
                        }
                    }
                })(target, len, maxDepth);
                return out;
            },
        });
    }

    if (!Object.fromEntries) {
        Object.defineProperty(Object, "fromEntries", {
            configurable: true,
            writable: true,
            value: function fromEntries(iterable) {
                var obj = {};
                var iter = iterable[Symbol.iterator]();
                var step;
                while (!(step = iter.next()).done) {
                    var entry = step.value;
                    if (Object(entry) !== entry) {
                        throw new TypeError("Iterator value " + entry + " is not an entry object");
                    }
                    obj[entry[0]] = entry[1];
                }
                return obj;
            },
        });
    }

    if (!String.prototype.matchAll) {
        Object.defineProperty(String.prototype, "matchAll", {
            configurable: true,
            writable: true,
            value: function matchAll(regexp) {
                if (this == null) {
                    throw new TypeError("String.prototype.matchAll called on null or undefined");
                }
                var str = String(this);
                var rx;
                if (regexp instanceof RegExp) {
                    if (regexp.flags.indexOf("g") === -1) {
                        throw new TypeError("String.prototype.matchAll called with a non-global RegExp argument");
                    }
                    rx = new RegExp(regexp.source, regexp.flags);
                    rx.lastIndex = regexp.lastIndex;
                } else {
                    rx = new RegExp(regexp, "g");
                }
                var done = false;
                var iterator = {
                    next: function () {
                        if (done) {
                            return { value: undefined, done: true };
                        }
                        var match = rx.exec(str);
                        if (match === null) {
                            done = true;
                            return { value: undefined, done: true };
                        }
                        if (match[0] === "") {
                            var cp = str.codePointAt(rx.lastIndex);
                            rx.lastIndex += rx.unicode && cp > 0xffff ? 2 : 1;
                        }
                        return { value: match, done: false };
                    },
                };
                iterator[Symbol.iterator] = function () {
                    return iterator;
                };
                return iterator;
            },
        });
    }
}
