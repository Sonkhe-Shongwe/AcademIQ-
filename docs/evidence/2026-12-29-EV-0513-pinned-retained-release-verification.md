# EV-0513 | Pinned retained-release verification for FX-31

Parent `6aee30dc9d441b27363422e17b2e4c96fc8aefa3`. The documented checkout-based command stopped on the current source because the retained EV-0507 installer predates the PDF reader and accessibility changes. Reviewers can now use `--verify-at` with a full Git commit. The tool reads the regular source files and runtime pins from that revision and compares them with the retained files and recorded inventories. It preserves the existing strict current-checkout mode. [Verification command](../release/INSTALL_AND_VERIFY.md#2-checksum-verification)

## Automated read-only results

| Case | Result |
| --- | --- |
| EV-0507 pinned source, both retained builds | Both 159-entry inventories and all 148 shipped source inputs matched. The 37,024,338-byte installers matched the recorded SHA-256. |
| EV-0508 source with equivalent shipped inputs | Identical inventory and installer digest. |
| EV-0509 source with a changed frontend bundle | Rejected a staged byte mismatch. |
| EV-0512 source with an expanded payload | Rejected the file inventory mismatch. |
| Mutable `main` reference | Rejected and required a full source SHA. |

The matched installer SHA-256 is `bff8be27bee8bb2d67dd26e9ede300f0e4cbfcacb3d96916e856d4831878deb3`. Inventory SHA-256 is `27c3048aa399c6afbb7d8a975efdb75e6a4786f1f19df3c7be64820f851a6bd0`. The verified release uses `cd267a4f45a23ebf8025a3b402ba07fea1016d8d` as the EV-0507 source. Administrator PowerShell executed the verifier using existing Node and Git at R0. The checks read existing installer bytes and staged files without rebuilding or installing anything.

## ADR-074 intake

The retained artifact's integrity and its source relationship are ready for independent review under FX-31. Current-source rights and toolchain evidence can be reviewed separately while current-source final installer checks remain suspended. The earlier independent EV-0500 outcome remains conditional. No new independent review was available through the repository, its GitHub review records or the connected AcademIQ review surfaces at intake. Formal credit therefore remains **9/11 packages (81.8%)** and **25/33 checks (75.8%)**. Packaging remains suspended and distribution remains held. [Consolidated review packet](2026-12-21-EV-0507-local-delivery-and-independent-review.md)
