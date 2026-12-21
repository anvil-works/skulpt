const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const root = path.resolve(__dirname, "..", "..");
fs.mkdirSync(path.join(root, "gen"), { recursive: true });

execFileSync("python", ["main.py", path.join(root, "gen", "parse_tables.js")], {
    cwd: path.join(root, "src", "pgen", "parser"),
    stdio: "inherit",
});
execFileSync("python", ["asdl_js.py", "Python.asdl", path.join(root, "gen", "astnodes.js")], {
    cwd: path.join(root, "src", "pgen", "ast"),
    stdio: "inherit",
});
