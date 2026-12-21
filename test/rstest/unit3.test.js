import { describe, test } from "@rstest/core";
import { discoverUnitModules, loadSkulpt, runUnitModule } from "./helpers.js";

const Sk = loadSkulpt();
const modules = discoverUnitModules("test/unit3");

describe("Python 3 unit tests", () => {
    for (const mod of modules) {
        test(mod, async () => {
            await runUnitModule(Sk, "test/unit3", mod, true);
        });
    }
});
