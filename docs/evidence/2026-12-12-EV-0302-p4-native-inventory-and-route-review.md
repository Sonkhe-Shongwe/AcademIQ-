# EV-0302 | Windows inventory and native route review

Parent/executed revision f78cf3b0a6a4c7818ea3a9c6a41db49e7051510c, tree a9c517fce6aa10b5108aa4d3e1018d6eb649f7dc. Owner supplied final terminal screenshot of pinned fetch/archive and Administrator Windows PowerShell invocation. Exact preflight blob e6874955c35fe18c8820f835d23afed7ea0fb2d9. Sanitized result transcription (no local paths, screenshot or private identifiers published):

```json
{
  "status": "INVENTORY_ONLY",
  "elevated": true,
  "windowsBuild": 26300,
  "powershell": "5.1.26100.9818",
  "rustcPresent": true,
  "cargoPresent": true,
  "nodePresent": true,
  "toastManagerType": true,
  "scheduledToastType": true,
  "toastNotifierType": true,
  "xmlType": true,
  "priorShellStartIdentityMatches": 0,
  "windowsAppRuntimePackages": 30,
  "actualCandidateIdentityVerified": false,
  "nativeEffects": 0,
  "targetExperimentExecuted": false
}
```

Owner-observed inventory completed, no independent Windows execution or raw logs. All four WinRT types resolved; command existence is not compiler version/cache/rights proof. Thirty Windows App Runtime package records are not thirty distinct compatible versions or a proof of a usable SDK. Zero matches applies only to the two queried historical IDs (org.academiq.p0integrated and org.academiq.p2overview, reconciled against pinned manifests), not all possible identities or an exhaustive installed-app inventory. Actual candidate identity is explicitly false. Inventory consumed; no repeat, actual OS notification effects, target experiment or settings/installation claim beyond reported operation. Owner-local dirty/unpublished custody remains unknown.

Reviewed current Microsoft guidance: desktop scheduling restriction in [CreateToastNotifier](https://learn.microsoft.com/en-us/uwp/api/windows.ui.notifications.toastnotificationmanager.createtoastnotifier), [desktop immediate toast identity](https://learn.microsoft.com/en-us/windows/win32/shell/enable-desktop-toast-with-appusermodelid), [App SDK elevation limitation](https://learn.microsoft.com/en-us/windows/apps/windows-app-sdk/notifications/app-notifications/app-notifications-quickstart). Existing tool/type inventory does not resolve these. A supported interactive-token scheduling mechanism and separate immediate toast helper may be feasible; [Task Scheduler security contexts](https://learn.microsoft.com/en-us/windows/win32/taskschd/security-contexts-for-running-tasks) describe run level limitations. No workaround or production selection adopted. Recommend explicit owner review of [bounded alternative probe](../implementation/P4_NATIVE_TARGET_PROBE_PROPOSAL.md): only temporary dedicated identity, up to two one-shot tasks, least-privilege helper via normal scheduler semantics, one harmless toast, exact cleanup, no installation or broad settings changes. The ordinary elevated owner command workflow is unchanged; proposed helper token is explicitly subject to new approval, not assumed. No actual native code or tests executed in EV-0302.

ADR-035 remains unchanged, actual effects held. Prior EV-0301 22/22 synthetic/affected tests and EV-0300 20/20 browser retained at their pins. P4 2/5 implemented and verified; 1/3 checks, 13/33 overall, 4/11 packages. FX-14/15 and all applicable gates open. No new product/acceptance credit; documentation only. Next: obtain exact bounded target-probe approval or preserve the block. R0. No rerun of inventory/browser or ordinary source transfer. State schema/digest/identity/phase/reference validated via connector equivalent; expected-head non-force publication/readback required.
