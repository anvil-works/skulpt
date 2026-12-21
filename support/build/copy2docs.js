const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..", "..");
fs.mkdirSync(path.join(root, "doc", "static", "debugger"), { recursive: true });
fs.copyFileSync(path.join(root, "dist", "skulpt.min.js"), path.join(root, "doc", "static", "skulpt.min.js"));
fs.copyFileSync(path.join(root, "dist", "skulpt-stdlib.js"), path.join(root, "doc", "static", "skulpt-stdlib.js"));
fs.copyFileSync(path.join(root, "dist", "debugger.js"), path.join(root, "doc", "static", "debugger", "debugger.js"));
