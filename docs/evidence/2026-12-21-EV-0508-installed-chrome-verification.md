# EV-0508 | Installed Chrome document workflow

Parent `cd267a4f45a23ebf8025a3b402ba07fea1016d8d`. This supplements the [EV-0507 review packet](2026-12-21-EV-0507-local-delivery-and-independent-review.md) with actual browser-rendered Windows evidence. The earlier Edge timeout and blocked WSL retry remain recorded at their original scope.

The verification uses the existing Windows Chrome installation in a disposable profile and drives it through a private DevTools pipe. Administrator PowerShell orchestrates the test. The installed launcher and Chrome runner verify their ordinary-user token. The test creates a synthetic programme, period, module and source in an isolated per-user installation. Chrome then exercises the React form and selects only generated test files. The method requires no added dependencies or paid services. [Chrome profile isolation](https://developer.chrome.com/blog/remote-debugging-port)

Chrome **159.0.8154.59** rendered the labelled file picker and submitted it by keyboard. The malformed PDF produced the expected error message and created no revision. The Markdown file created exactly one revision for the selected source. The source details view displayed extraction success, and the installed workspace reported that it reaped the worker. The browser journey made only loopback HTTP requests, had no unhandled page exceptions, and kept the selected filename out of the rendered document after import. Scoped uninstall removed the installation and preserved userdata.

The earlier Chrome trials clarified the keyboard event and the view that displays extraction status. The final trial passed on the unchanged EV-0507 product payload. The earlier receipts and final Chrome receipt remain in ignored workspace custody.

## Local delivery and review scope

The installer remains the EV-0507 v2.0.0 delivery. Independent checksum readback verified all 159 entries on both retained builds and matched 148 shipped source files. Installer SHA-256 remains `bff8be27bee8bb2d67dd26e9ede300f0e4cbfcacb3d96916e856d4831878deb3`. [Install and verify](../release/INSTALL_AND_VERIFY.md)

The [EV-0505 closure matrix](2026-12-20-EV-0505-v2-closure-matrix.md) and [EV-0507 review packet](2026-12-21-EV-0507-local-delivery-and-independent-review.md) remain the intake for ADR-074. The new browser evidence belongs with FX-28, FX-29 and FX-32. It covers the tested keyboard form journey and Chromium instance. Broader accessibility claims require their original supporting evidence.

The earlier notification and restart recovery receipt is intact. TG02-E05 physical sleep remains unverified and deferred for current execution. Public distribution remains held under A7. Formal acceptance stays **9/11 packages (81.8%)** and **25/33 checks (75.8%)** pending independent adjudication.
