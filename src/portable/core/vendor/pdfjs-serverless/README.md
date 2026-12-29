# PDF.js text-reader distribution

The parser worker uses the unmodified text-reader entry from `pdfjs-serverless@2.1.2` (embedded PDF.js 6.5.438) and its companion runtime. The package is MIT-licensed and PDF.js is Apache-2.0. The corresponding licence texts are reproduced here. Image-decoder entry points, WASM, reader UI, platform bindings and type declarations are outside this vendored file set. [Upstream project](https://github.com/johannschopplich/pdfjs-serverless)

Reproduce from npm tarball `pdfjs-serverless-2.1.2.tgz` with integrity `sha512-fvJQpnCxdzqN/t8jKUuogQOMMd7v3c3uAbDU/Lz1u6wkoP7lJWj2bEwNL4SccF8JSPG543UcXVuLBa4iLy1AlA==`. The archive paths are `package/dist/index.mjs`, `package/dist/pdfjs-rolldown-runtime.mjs`, `package/LICENSE` and `package/dist/licenses/LICENSE_PDFJS`. The files are copied without running package build or install scripts.

| Local file | SHA-256 |
| --- | --- |
| `index.mjs` | `f942755f2e67a2113f7fe64162e9f0b570fe92599a3f0e0a395141c0f329c5af` |
| `pdfjs-rolldown-runtime.mjs` | `8e71375d1edbaa32cd99f02e42e912893fe128fa59612354e80d0e526637b5e4` |
| `LICENSE.MIT` | `4a57080b8ecdb3a53ec678828121849ce5df877a99b1ad8d50e165d8a2aded1b` |
| `LICENSE.PDFJS` | `0d542e0c8804e39aa7f37eb00da5a762149dc682d7829451287e11b938e94594` |
