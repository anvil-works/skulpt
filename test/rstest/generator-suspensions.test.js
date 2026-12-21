import fs from "fs";
import path from "path";
import { describe, expect, test } from "@rstest/core";
import { loadSkulpt, rootDir } from "./helpers.js";

const Sk = loadSkulpt();

describe("Generator suspensions", () => {
    test("suspends across yield-from body, throw, and close while tracking gi_running", () => {
        const events = [];
        Sk.builtins.suspend_probe = new Sk.builtin.func(function (phase) {
            events.push(`start ${phase.v}`);
            const suspension = new Sk.misceval.Suspension();
            suspension.data = { type: "generator test" };
            suspension.resume = () => {
                expect(Sk.globals.g.gi$running).toBe(true);
                expect(Sk.globals.child.gi$running).toBe(true);
                events.push(`finish ${phase.v}`);
                return Sk.builtin.none.none$;
            };
            return suspension;
        });

        Sk.configure({ read: (file) => fs.readFileSync(path.resolve(rootDir, file), "utf8"), __future__: Sk.python3 });
        const source = `
def inner():
    try:
        suspend_probe('body')
        try:
            yield 1
        except ValueError:
            suspend_probe('throw')
            yield 2
    finally:
        suspend_probe('close')
child = inner()
def outer():
    yield from child
g = outer()
assert next(g) == 1
assert not g.gi_running and not child.gi_running
assert g.throw(ValueError) == 2
assert not g.gi_running and not child.gi_running
g.close()
assert not g.gi_running and not child.gi_running
assert list(g) == []
`;
        let result = Sk.importMainWithBody("<generator suspension test>", false, source, true);
        while (result instanceof Sk.misceval.Suspension) {
            expect(Sk.globals.g.gi$running).toBe(true);
            expect(() => Sk.globals.g.tp$iternext(true)).toThrow(Sk.builtin.ValueError);
            result = result.resume();
        }
        expect(events).toEqual([
            "start body",
            "finish body",
            "start throw",
            "finish throw",
            "start close",
            "finish close",
        ]);
    });

    test("preserves generator frame in synchronous compiled code", () => {
        Sk.configure({ read: (file) => fs.readFileSync(path.resolve(rootDir, file), "utf8"), __future__: Sk.python3 });
        Sk.importMainWithBody(
            "<synchronous generator test>",
            false,
            "def gen():\n    yield 42\nassert list(gen()) == [42]\n",
            false
        );
        Sk.importMainWithBody(
            "<synchronous yield-from test>",
            false,
            `
def left():
    return 10
def child():
    yield 1
    return 20
def gen():
    result = left() + (yield from child())
    yield result
assert list(gen()) == [1, 30]
`,
            false
        );
    });
});
