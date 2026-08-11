#!/usr/bin/env node
import { readFileSync } from "node:fs";

import { encodeCalldata, findFunction, parseAbi } from "./abi.ts";

const USAGE = [
  "usage: abienc <abi.json> <function> --args <value,...>",
  "",
  "example: abienc fixtures/erc20.json transfer --args 0xff...,100",
].join("\n");

type Options = {
  abiPath: string;
  functionName: string;
  values: string[];
};

function parseArgs(argv: string[]): Options {
  const positional: string[] = [];
  const values: string[] = [];
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--args") {
      const next = argv[i + 1];
      if (next === undefined) throw new Error("--args needs a comma separated value list");
      i += 1;
      if (next.length > 0) {
        for (const part of next.split(",")) values.push(part.trim());
      }
    } else if (arg.startsWith("-")) {
      throw new Error(`unknown option: ${arg}`);
    } else {
      positional.push(arg);
    }
  }
  if (positional.length !== 2) throw new Error("expected an ABI path and a function name");
  return { abiPath: positional[0], functionName: positional[1], values };
}

export function main(argv: string[]): number {
  if (argv.includes("--help") || argv.includes("-h")) {
    console.log(USAGE);
    return 0;
  }
  let options: Options;
  try {
    options = parseArgs(argv);
  } catch (error) {
    console.error(`abienc: ${(error as Error).message}`);
    console.error(USAGE);
    return 2;
  }
  try {
    const abi = parseAbi(readFileSync(options.abiPath, "utf8"));
    const fn = findFunction(abi, options.functionName);
    console.log(encodeCalldata(fn, options.values));
    return 0;
  } catch (error) {
    console.error(`abienc: ${(error as Error).message}`);
    return 1;
  }
}

process.exitCode = main(process.argv.slice(2));
