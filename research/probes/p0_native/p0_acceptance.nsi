; Candidate template only. Requires reviewed existing MakeNSIS compiler and
; owner-authorized fixed project-local install root. Do not execute now.
; No registry entries, shortcuts, runtime downloads or application launch.
Unicode true
Name "AcademIQ P0 Synthetic Acceptance"
RequestExecutionLevel user
SilentInstall silent
SilentUnInstall silent
!ifndef P0_INSTALL_ROOT
  !error "P0_INSTALL_ROOT must be fixed to an exclusive project-local path"
!endif
!ifndef P0_PAYLOAD
  !error "P0_PAYLOAD must be the verified exact package executable"
!endif
!ifndef P0_OUTPUT
  !error "P0_OUTPUT must be a fresh project-local output path"
!endif
InstallDir "${P0_INSTALL_ROOT}"
OutFile "${P0_OUTPUT}"
Function .onInit
  ; Ignore any /D directory supplied externally. Only fixed compiled root.
  StrCpy $INSTDIR "${P0_INSTALL_ROOT}"
  IfFileExists "$INSTDIR\academiq-p0-m09.exe" reject 0
  IfFileExists "$INSTDIR\uninstall.exe" reject 0
  Return
  reject:
    SetErrorLevel 10
    Abort
FunctionEnd
Section
  SetOutPath "$INSTDIR"
  SetOverwrite off
  File /oname=academiq-p0-m09.exe "${P0_PAYLOAD}"
  IfErrors fail 0
  WriteUninstaller "$INSTDIR\uninstall.exe"
  IfErrors fail 0
  Goto done
  fail:
    SetErrorLevel 11
    Abort
  done:
SectionEnd
Function un.onInit
  StrCmp $INSTDIR "${P0_INSTALL_ROOT}" correct wrong
  wrong:
    SetErrorLevel 12
    Abort
  correct:
FunctionEnd
Section "Uninstall"
  ; A future guarded owner runner must validate exact binary and uninstaller
  ; identities first. Never recursively remove the root or fixture data.
  Delete "$INSTDIR\academiq-p0-m09.exe"
  IfErrors fail 0
  Delete "$INSTDIR\uninstall.exe"
  IfErrors fail 0
  RMDir "$INSTDIR"
  ; A nonempty directory is retained, never recursively deleted.
  ClearErrors
  Goto done
  fail:
    SetErrorLevel 13
    Abort
  done:
SectionEnd
