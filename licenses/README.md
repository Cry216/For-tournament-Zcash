# Third-party credits

The build reads the license text directly from the installed packages locked by `package-lock.json`. [The packaging script](../scripts/portable.mjs) copies it to the static distribution and embeds the same text in the portable HTML under `third-party-notices`.

| Component | Use | Source and license |
| --- | --- | --- |
| zcash-zip321 | Address validation and payment URI parsing | [MIT](https://github.com/lopeselio/zcash-zip321) |
| zxing-wasm | QR reader bindings | [MIT](https://github.com/Sec-ant/zxing-wasm/tree/v3.1.9) |
| ZXing-C++ and ZXingWasm.cpp | Decoding in the reader-only WebAssembly binary | [Pinned C++ source](https://github.com/zxing-cpp/zxing-cpp/tree/16f1d281f280700abb73ea14b16f6af197a98a09) and [binding license](https://github.com/Sec-ant/zxing-wasm/blob/v3.1.9/src/cpp/LICENSE), [Apache 2.0 text](ZXing-Apache-2.0.txt) |
| stb_image | Image loading in that reader | [Upstream](https://github.com/nothings/stb) and [license](stb.txt) |
| Emscripten | WebAssembly runtime | [Upstream](https://github.com/emscripten-core/emscripten) and [license](emscripten.txt) |
| React, React DOM, scheduler | Interface | [MIT](https://github.com/facebook/react) |
| Lucide | Interface icons | [ISC and MIT terms](https://lucide.dev/license) |
| Inter and JetBrains Mono | Local font files via Fontsource | [Inter](https://github.com/rsms/inter) and [JetBrains Mono](https://github.com/JetBrains/JetBrainsMono), SIL Open Font License 1.1 |
| ZecDev ZIP-321 examples | Public fixture data, testnet addresses | [Source and scope](../THIRD_PARTY_ZIP321.md) and [MIT license](../tests/vectors/LICENSE) |

The development dependencies include [node-qrcode](https://github.com/soldair/node-qrcode) for generating the public demo files, pngjs for tests, and the TypeScript, Biome, Vite and Playwright tools. The browser imports only the reader build of ZXing. The optional [Rust test crate](../interop/Cargo.toml) uses [zip321](https://crates.io/crates/zip321) and [serde_json](https://crates.io/crates/serde_json) under their upstream licenses. No Rust code or toolchain is included in the browser bundle.

The ZecGuard mark, scanner illustration and UI layout were created for this prototype. No affiliation with a wallet developer or Zcash organization is claimed.
