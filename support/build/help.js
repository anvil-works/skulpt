const chalk = require('chalk');

var commands = {
    "run help": "Help on all " + chalk.green("npm") + " commands.",
    "run build": "Production, optimized build. (Output language: ES2015)\n\n\tSelect an output syntax with " + chalk.green("npm run build -- --syntax <es5|es2015..es2022>") + "\n\tor build the ES2020 native-only variant with " + chalk.green("npm run build:modern"),
    "run build-es5": "Production, optimized build. (Output language: ES5)",
    "run build-es19": "Production, optimized build. (Output language: ES2019)",
    "run build:modern": "Production, optimized ES2020 native-only build (omits JSBI and Unicode fallback tables)",
    "run devbuild": "Development, unoptimized build",
    "run watch": "Development, unoptimized build, which will automatically be rebuilt when there are any source changes.",
    "run dist": "Prepare the distribution: build the optimized Skulpt, run all tests, build docs.",
    "run brun <pyfile>": "Run Python <pyfile> in the browser.  This will automatically rebuild the unoptimized Skulpt first.",
    "run btest": "Run all unit tests in the browser.",
    "run repl <py2|py3>": "Open the REPL. You need to build Skulpt (either " + chalk.green("npm run build") + " or " + chalk.green("npm run devbuild") + ") first.",
    "test": "Run all tests. You need to build Skulpt (either " + chalk.green("npm run build") + " or " + chalk.green("npm run devbuild") + ") first.",
    "start <py2|py3> <pyfile>": "Run pyfile using either Python 2 (py2) or Python 3 (py3). You need to build Skulpt (either " + chalk.green("npm run build") + " or " + chalk.green("npm run devbuild") + ") first.",
    "run profile <py2|py3> <pyfile>": "Run pyfile using either Python 2 (py2) or Python 3 (py3) with the profiler on.  Will report the profiling results to the console. You need to build the optimized Skulpt (" + chalk.green("npm run build") + ") first."
};

for (const command in commands) {
    console.log(chalk.green("npm " + command));
    console.log("\t" + commands[command]);
    console.log("");
}



