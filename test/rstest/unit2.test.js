import { describe, test } from "@rstest/core";
import { discoverUnitModules, loadSkulpt, runUnitModule } from "./helpers.js";

const Sk = loadSkulpt();
const modules = discoverUnitModules("test/unit");

describe("Python 2 unit tests", () => {
    for (const mod of modules) {
        test(mod, async () => {
            await runUnitModule(Sk, "test/unit", mod, false);
        });
    }
});
