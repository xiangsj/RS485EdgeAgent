#define AppName "RS-485 Edge Agent"
#define AppVersion "0.0.1"
#define AppId "{{C4D0A386-5B48-40AF-B779-C50F6C19483B}"

[Setup]
AppId={#AppId}
AppName={#AppName}
AppVersion={#AppVersion}
DefaultDirName={autopf}\RS485EdgeAgent
DefaultGroupName={#AppName}
PrivilegesRequired=admin
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
OutputDir=_package\output
OutputBaseFilename=RS485EdgeAgent-Setup-x64
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
Uninstallable=yes

[Dirs]
Name: "{commonappdata}\RS485EdgeAgent\logs"

[Files]
Source: "_package\app\*"; DestDir: "{app}\app"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "_package\runtime\*"; DestDir: "{app}\runtime"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "Rs485EdgeAgent.exe"; DestDir: "{app}\service"; Flags: ignoreversion
Source: "Rs485EdgeAgent.xml"; DestDir: "{app}\service"; Flags: ignoreversion
Source: "install-service.ps1"; DestDir: "{app}\service"; Flags: ignoreversion
Source: "uninstall-service.ps1"; DestDir: "{app}\service"; Flags: ignoreversion

[Run]
Filename: "{sys}\WindowsPowerShell\v1.0\powershell.exe"; Parameters: "-NoProfile -ExecutionPolicy Bypass -File ""{app}\service\install-service.ps1"""; StatusMsg: "正在安装并启动 RS-485 Agent 服务..."; Flags: runhidden waituntilterminated postinstall

[UninstallRun]
Filename: "{sys}\WindowsPowerShell\v1.0\powershell.exe"; Parameters: "-NoProfile -ExecutionPolicy Bypass -File ""{app}\service\uninstall-service.ps1"""; Flags: runhidden waituntilterminated

[Code]
function PrepareToInstall(var NeedsRestart: Boolean): String;
var
  ResultCode: Integer;
  ExistingWrapper: String;
begin
  ExistingWrapper := ExpandConstant('{app}\service\Rs485EdgeAgent.exe');
  if FileExists(ExistingWrapper) then begin
    Exec(ExistingWrapper, 'stop', '', SW_HIDE, ewWaitUntilTerminated, ResultCode);
    Exec(ExistingWrapper, 'uninstall', '', SW_HIDE, ewWaitUntilTerminated, ResultCode);
  end;
  Result := '';
end;
