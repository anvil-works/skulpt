import { describe, test } from "@rstest/core";
import { loadSkulpt, runUnitModule } from "./helpers.js";

// Disable native BigInt before loading Skulpt so JSBI is selected for this worker.
globalThis.BigInt = undefined;
const Sk = loadSkulpt();

describe("Numeric tests with JSBI fallback", () => {
    for (const mod of ["test_int", "test_pow", "test_fractions", "test_decimal"]) {
        test(mod, async () => {
            await runUnitModule(Sk, "test/unit3", mod, true);
        });
    }
});
