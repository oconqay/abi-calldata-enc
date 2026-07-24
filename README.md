# abi-calldata-enc

Encode Ethereum calldata from a JSON ABI fragment and a comma separated argument list.

node --experimental-strip-types src/cli.ts fixtures/erc20.json transfer --args 0x00000000000000000000000000000000000000ff,100
