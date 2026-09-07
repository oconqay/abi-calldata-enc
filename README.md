# abi-calldata-enc

Encode Ethereum calldata from a JSON ABI fragment and a comma separated argument list. Keccak-256, selectors, and head/tail argument encoding are implemented with Node built-ins, no npm dependencies.

```sh
node --experimental-strip-types src/cli.ts fixtures/erc20.json transfer --args 0x00000000000000000000000000000000000000ff,100
0xa9059cbb00000000000000000000000000000000000000000000000000000000000000ff0000000000000000000000000000000000000000000000000000000000000064
```

Exit code 0 prints the calldata, 2 reports a usage error, 1 reports a missing file or unknown function.

Run the tests with `npm test`.
