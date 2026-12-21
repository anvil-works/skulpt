import fs from "fs";
import path from "path";
import { describe, expect, test } from "@rstest/core";
import { loadSkulpt, rootDir } from "./helpers.js";

const Sk = loadSkulpt();
const runDir = path.resolve(rootDir, "test/run");

// Match numbered fixtures (t00.py..t999.py) while skipping helper modules like t221_sub.py.
const fixtures = fs
    .readdirSync(runDir)
    .filter((file) => /^t\d{2,}\.py$/.test(file))
    .map((file) => file.slice(0, -3))
    .sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)));

describe("Python 2 run fixtures", () => {
    for (const stem of fixtures) {
        test(stem, async () => {
            const base = path.join(runDir, stem);
            const expected = fs.readFileSync(`${base}.py.real`, "utf8");
            const altPath = `${base}.py.real.alt`;
            const expectedAlt = fs.existsSync(altPath) ? fs.readFileSync(altPath, "utf8") : undefined;

            let got = "";
            Sk.configure({
                output: (str) => {
                    got += str;
                },
                sysargv: [`test/run/${stem}.py`],
                read: (fname) => fs.readFileSync(path.resolve(rootDir, fname), "utf8"),
                debugging: false,
                __future__: Sk.python2,
                syspath: ["test/run"],
            });

            try {
                await Sk.misceval.asyncToPromise(() => Sk.importMain(stem, false, true));
            } catch (e) {
                if (e instanceof Sk.builtin.SystemExit) {
                    got += `${e.toString()}\n`;
                } else if (e && e.name !== undefined) {
                    got = `EXCEPTION: ${e.name}\n`;
                } else {
                    got = `EXCEPTION: ${e.toString()}\n`;
                }
            }

            if (expectedAlt === undefined || got !== expectedAlt) {
                expect(got).toBe(expected);
            }
        });
    }
});
