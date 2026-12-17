Unicode True
!include "x64.nsh"
!include "LogicLib.nsh"
!include "WordFunc.nsh"
!define REGKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\PrepForge"
!define RUNTIME "Software\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}"
Name "PrepForge"
OutFile "..\release\PrepForge-Setup-x64.exe"
RequestExecutionLevel user
InstallDir "$LOCALAPPDATA\Programs\PrepForge"
Icon "..\src-tauri\icons\icon.ico"
UninstallIcon "..\src-tauri\icons\icon.ico"
VIProductVersion "${APPVERSION}.0"
VIAddVersionKey "ProductName" "PrepForge"
VIAddVersionKey "ProductVersion" "${APPVERSION}"
VIAddVersionKey "FileDescription" "PrepForge setup for Windows x64"
VIAddVersionKey "FileVersion" "${APPVERSION}.0"
VIAddVersionKey "LegalCopyright" "Copyright 2026. All rights reserved."
Page license
LicenseData "..\LICENSE"
Page instfiles
UninstPage uninstConfirm
UninstPage instfiles
Function .onInit
  ${IfNot} ${RunningX64}
    MessageBox MB_OK|MB_ICONSTOP "PrepForge requires 64-bit Windows." /SD IDOK
    Abort
  ${EndIf}
  ReadRegStr $1 HKCU "${REGKEY}" "DisplayVersion"
  ${If} $1 != ""
    ${VersionCompare} "$1" "${APPVERSION}" $2
    ${If} $2 == 1
      MessageBox MB_OK|MB_ICONSTOP "A newer version of PrepForge is already installed." /SD IDOK
      Abort
    ${EndIf}
  ${ElseIf} ${FileExists} "$INSTDIR\prepforge.exe"
    MessageBox MB_OK|MB_ICONSTOP "A different installation exists in $INSTDIR. Check its location first." /SD IDOK
    Abort
  ${EndIf}
FunctionEnd
Function CheckRuntime
  ReadRegStr $0 HKLM "${RUNTIME}" "pv"
  ${If} $0 == ""
  ${OrIf} $0 == "0.0.0.0"
    ReadRegStr $0 HKCU "${RUNTIME}" "pv"
  ${EndIf}
FunctionEnd
Section "PrepForge"
  Call CheckRuntime
  ${If} $0 == ""
  ${OrIf} $0 == "0.0.0.0"
    DetailPrint "Installing Microsoft Edge WebView2 Runtime"
    InitPluginsDir
    SetOutPath "$PLUGINSDIR"
    SetCompress off
    File "..\.cache\MicrosoftEdgeWebView2RuntimeInstallerX64.exe"
    SetCompress auto
    ExecWait '"$PLUGINSDIR\MicrosoftEdgeWebView2RuntimeInstallerX64.exe" /silent /install' $1
    Call CheckRuntime
    ${If} $0 == ""
    ${OrIf} $0 == "0.0.0.0"
      MessageBox MB_OK|MB_ICONSTOP "Microsoft WebView2 could not be installed. Check the Windows installer log and retry." /SD IDOK
      SetErrorLevel 2
      Abort
    ${EndIf}
  ${EndIf}
  SetOutPath "$INSTDIR"
  SetOverwrite on
  File "..\src-tauri\target\x86_64-pc-windows-msvc\release\prepforge.exe"
  File "..\LICENSE"
  File "..\THIRD_PARTY_NOTICES.md"
  File "..\public\dictionary\WNDB_License.txt"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateShortcut "$SMPROGRAMS\PrepForge.lnk" "$INSTDIR\prepforge.exe"
  WriteRegStr HKCU "${REGKEY}" "DisplayName" "PrepForge"
  WriteRegStr HKCU "${REGKEY}" "DisplayVersion" "${APPVERSION}"
  WriteRegStr HKCU "${REGKEY}" "DisplayIcon" "$INSTDIR\prepforge.exe"
  WriteRegStr HKCU "${REGKEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${REGKEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegDWORD HKCU "${REGKEY}" "NoModify" 1
  WriteRegDWORD HKCU "${REGKEY}" "NoRepair" 1
SectionEnd
Section "Uninstall"
  Delete "$INSTDIR\prepforge.exe"
  IfErrors 0 +3
    MessageBox MB_OK|MB_ICONSTOP "Please close PrepForge and try again." /SD IDOK
    Abort
  Delete "$SMPROGRAMS\PrepForge.lnk"
  Delete "$INSTDIR\LICENSE"
  Delete "$INSTDIR\THIRD_PARTY_NOTICES.md"
  Delete "$INSTDIR\WNDB_License.txt"
  Delete "$INSTDIR\Uninstall.exe"
  DeleteRegKey HKCU "${REGKEY}"
  RMDir "$INSTDIR"
SectionEnd
