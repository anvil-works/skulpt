import { describe, test } from "@rstest/core";
import { loadSkulpt, runUnitModule } from "./helpers.js";

// Reject Unicode property escapes before loading Skulpt so the UnicodeData fallback runs.
const NativeRegExp = globalThis.RegExp;
function rejectPropertyEscapes(args) {
    if (/u/.test(args[1] || "") && /\\[pP]\{/.test(args[0])) {
        throw new SyntaxError("Unicode property escapes are not supported");
    }
}
globalThis.RegExp = new Proxy(NativeRegExp, {
    construct(target, args) {
        rejectPropertyEscapes(args);
        return Reflect.construct(target, args);
    },
    apply(target, receiver, args) {
        rejectPropertyEscapes(args);
        return Reflect.apply(target, receiver, args);
    },
});

const Sk = loadSkulpt();

describe("Unicode property-escape fallback", () => {
    for (const mod of ["test_re", "test_skulpt_re", "test_string_functions"]) {
        test(mod, async () => {
            await runUnitModule(Sk, "test/unit3", mod, true);
        });
    }
});
