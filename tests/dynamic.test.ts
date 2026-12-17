import test from "node:test";
import assert from "node:assert/strict";

import { encodeArguments } from "../src/abi.ts";

test("dynamic bytes carry an offset, a length and a padded payload", () => {
  const encoded = encodeArguments([{ name: "blob", type: "bytes" }], ["0xdeadbeef"]);
  assert.equal(encoded.slice(0, 64), "0".repeat(62) + "20");
  assert.equal(encoded.slice(64, 128), "0".repeat(63) + "4");
  assert.equal(encoded.slice(128), "deadbeef".padEnd(64, "0"));
});
