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
!ifndef UNINSTALL_KEY
  !define UNINSTALL_KEY "AcademIQ-PerUser-EV0493"
!endif
!ifndef DISPLAY_NAME
  !define DISPLAY_NAME "AcademIQ (Per-User Target)"
!endif
!ifndef ICON_PATH
  !define ICON_PATH "..\..\..\assets\brand\academiq.ico"
!endif

Name "AcademIQ"
Icon "${ICON_PATH}"
UninstallIcon "${ICON_PATH}"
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
  SetDateSave off
  File /r "${STAGE_DIR}\*.*"
  IfErrors fail 0

  WriteUninstaller "$INSTDIR\uninstall.exe"
  IfErrors fail 0

  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${UNINSTALL_KEY}" "DisplayName" "${DISPLAY_NAME}"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${UNINSTALL_KEY}" "DisplayVersion" "${APP_VERSION}"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${UNINSTALL_KEY}" "Publisher" "AcademIQ"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${UNINSTALL_KEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${UNINSTALL_KEY}" "DisplayIcon" "$INSTDIR\AcademIQ.exe,0"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${UNINSTALL_KEY}" "UninstallString" '"$INSTDIR\uninstall.exe" /S'
  WriteRegDWORD HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${UNINSTALL_KEY}" "NoModify" 1
  WriteRegDWORD HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${UNINSTALL_KEY}" "NoRepair" 1
  IfErrors fail 0
!ifdef CREATE_SHORTCUTS
  CreateShortCut "$SMPROGRAMS\AcademIQ.lnk" "$INSTDIR\AcademIQ.exe" "" "$INSTDIR\academiq.ico" 0
  CreateShortCut "$DESKTOP\AcademIQ.lnk" "$INSTDIR\AcademIQ.exe" "" "$INSTDIR\academiq.ico" 0
!endif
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
!ifdef CREATE_SHORTCUTS
  Delete "$SMPROGRAMS\AcademIQ.lnk"
  Delete "$DESKTOP\AcademIQ.lnk"
!endif
  Delete "$INSTDIR\native\v16_custody_worker.exe.manifest"
  RMDir /r "$INSTDIR\app"
  RMDir /r "$INSTDIR\runtime"
  RMDir /r "$INSTDIR\native"
  Delete "$INSTDIR\AcademIQ.exe"
  Delete "$INSTDIR\AcademIQ.exe.manifest"
  Delete "$INSTDIR\academiq.ico"
  Delete "$INSTDIR\academiq-icon-256.png"
  Delete "$INSTDIR\app-manifest.json"
  Delete "$INSTDIR\THIRD_PARTY_NOTICES.txt"
  Delete "$INSTDIR\uninstall.exe"
  RMDir "$INSTDIR"
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${UNINSTALL_KEY}"
  ClearErrors
SectionEnd
