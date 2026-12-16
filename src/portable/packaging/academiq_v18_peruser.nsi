; AcademIQ v18 Per-User Offline Installer / Upgrader / Clean Uninstaller (R0, non-elevated HKCU only)
Unicode true
!ifndef INSTALL_ROOT
  !error "INSTALL_ROOT must be provided"
!endif
!ifndef STAGE_DIR
  !error "STAGE_DIR must be provided"
!endif
!ifndef APP_VERSION
  !error "APP_VERSION must be provided"
!endif
!ifndef OUTPUT_EXE
  !error "OUTPUT_EXE must be provided"
!endif

Name "AcademIQ"
RequestExecutionLevel user
SilentInstall silent
SilentUnInstall silent
InstallDir "${INSTALL_ROOT}"
OutFile "${OUTPUT_EXE}"

Function .onInit
  StrCpy $INSTDIR "${INSTALL_ROOT}"
FunctionEnd

Section "InstallOrUpgrade"
  SetOutPath "$INSTDIR"
  SetOverwrite on
  File /r "${STAGE_DIR}\*.*"
  IfErrors fail 0

  WriteUninstaller "$INSTDIR\uninstall.exe"
  IfErrors fail 0

  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\AcademIQ-PerUser-EV0493" "DisplayName" "AcademIQ (Per-User Target)"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\AcademIQ-PerUser-EV0493" "DisplayVersion" "${APP_VERSION}"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\AcademIQ-PerUser-EV0493" "Publisher" "AcademIQ"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\AcademIQ-PerUser-EV0493" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\AcademIQ-PerUser-EV0493" "UninstallString" '"$INSTDIR\uninstall.exe" /S'
  WriteRegDWORD HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\AcademIQ-PerUser-EV0493" "NoModify" 1
  WriteRegDWORD HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\AcademIQ-PerUser-EV0493" "NoRepair" 1
  IfErrors fail 0
  Goto done

  fail:
    SetErrorLevel 11
    Abort
  done:
SectionEnd

Function un.onInit
  StrCmp $INSTDIR "${INSTALL_ROOT}" correct wrong
  wrong:
    SetErrorLevel 12
    Abort
  correct:
FunctionEnd

Section "Uninstall"
  ; Only remove installed application tree under $INSTDIR and HKCU Uninstall registration.
  ; External user data directory is strictly separate and never touched.
  Delete "$INSTDIR\native\v16_custody_worker.exe.manifest"
  RMDir /r "$INSTDIR\app"
  RMDir /r "$INSTDIR\runtime"
  RMDir /r "$INSTDIR\native"
  Delete "$INSTDIR\AcademIQ.exe"
  Delete "$INSTDIR\AcademIQ.exe.manifest"
  Delete "$INSTDIR\app-manifest.json"
  Delete "$INSTDIR\uninstall.exe"
  RMDir "$INSTDIR"
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\AcademIQ-PerUser-EV0493"
  ClearErrors
SectionEnd
