import test from "node:test";
import assert from "node:assert/strict";

import {
  encodeArguments,
  encodeCalldata,
  findFunction,
  functionSelector,
  parseAbi,
} from "../src/abi.ts";

const RECIPIENT = "0x" + "0".repeat(38) + "ff";

const ERC20 = JSON.stringify([
  {
    type: "function",
    name: "transfer",
    inputs: [
      { name: "to", type: "address" },
      { name: "amount", type: "uint256" },
    ],
    outputs: [{ name: "", type: "bool" }],
  },
]);

test("selector matches the published erc20 vectors", () => {
  assert.equal(functionSelector("transfer(address,uint256)"), "0xa9059cbb");
  assert.equal(functionSelector("balanceOf(address)"), "0x70a08231");
});

test("static values are left padded to 32 bytes", () => {
  const encoded = encodeArguments([{ name: "amount", type: "uint256" }], ["100"]);
  assert.equal(encoded.length, 64);
  assert.equal(encoded, "0".repeat(62) + "64");
});

test("addresses and booleans encode without padding surprises", () => {
  const encoded = encodeArguments(
    [{ name: "to", type: "address" }, { name: "flag", type: "bool" }],
    [RECIPIENT, "true"],
  );
  assert.equal(encoded.slice(0, 64), "0".repeat(62) + "ff");
  assert.equal(encoded.slice(64), "0".repeat(63) + "1");
});

test("dynamic strings carry an offset and a length word", () => {
  const encoded = encodeArguments([{ name: "note", type: "string" }], ["hi"]);
  assert.equal(encoded.slice(0, 64), "0".repeat(62) + "20");
  assert.equal(encoded.slice(64, 128), "0".repeat(63) + "2");
  assert.equal(encoded.slice(128, 192), "6869".padEnd(64, "0"));
});

test("negative integers use two's complement", () => {
  const encoded = encodeArguments([{ name: "delta", type: "int256" }], ["-1"]);
  assert.equal(encoded, "f".repeat(64));
});

test("argument count mismatches are rejected", () => {
  assert.throws(() => encodeArguments([{ name: "to", type: "address" }], []), /expected 1 arguments/);
});

test("calldata combines selector and encoded arguments", () => {
  const fn = findFunction(parseAbi(ERC20), "transfer");
  const calldata = encodeCalldata(fn, [RECIPIENT, "100"]);
  assert.equal(calldata.slice(0, 10), "0xa9059cbb");
  assert.equal(calldata.length, 10 + 128);
});
