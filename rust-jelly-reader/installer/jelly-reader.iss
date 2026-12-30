#define MyAppName "Jelly Reader"
#define MyAppVersion "1.3.0"
#define MyAppPublisher "Jelly Reader"
#define MyAppExeName "jelly-reader.exe"

[Setup]
AppId={{8D6E4A2F-59B1-4F3C-9A2E-1B0D7C5F8801}
AppName={#MyAppName}
AppVersion={#MyAppVersion}
AppPublisher={#MyAppPublisher}
DefaultDirName={autopf}\{#MyAppName}
DefaultGroupName={#MyAppName}
AllowNoIcons=yes
OutputDir=..\dist
OutputBaseFilename=JellyReader-Setup-x64
SetupIconFile=..\assets\jelly_reader.ico
UninstallDisplayIcon={app}\{#MyAppExeName}
Compression=lzma2/ultra64
SolidCompression=yes
WizardStyle=modern
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
ChangesAssociations=yes
PrivilegesRequiredOverridesAllowed=dialog

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"
Name: "pdfassoc"; Description: "Register {#MyAppName} as default option for .pdf files (purple Jelly PDF icon)"; GroupDescription: "File associations:"

[Files]
Source: "..\target\release\{#MyAppExeName}"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\target\release\pdfium.dll"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\assets\jelly_reader.ico"; DestDir: "{app}\assets"; Flags: ignoreversion
Source: "..\assets\jelly_reader_logo.png"; DestDir: "{app}\assets"; Flags: ignoreversion
Source: "..\assets\jelly_reader_home.png"; DestDir: "{app}\assets"; Flags: ignoreversion
Source: "..\assets\jelly_reader_pdf.ico"; DestDir: "{app}\assets"; Flags: ignoreversion
Source: "..\assets\jelly_reader_pdf.png"; DestDir: "{app}\assets"; Flags: ignoreversion

[Icons]
Name: "{group}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"; IconFilename: "{app}\assets\jelly_reader.ico"
Name: "{group}\{cm:UninstallProgram,{#MyAppName}}"; Filename: "{uninstallexe}"
Name: "{autodesktop}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"; IconFilename: "{app}\assets\jelly_reader.ico"; Tasks: desktopicon

[Registry]
; Custom PDF document ProgID using the uploaded purple Jelly PDF icon
Root: HKA; Subkey: "Software\Classes\.pdf\OpenWithProgids"; ValueType: string; ValueName: "JellyReader.PDF"; ValueData: ""; Flags: uninsdeletevalue; Tasks: pdfassoc
Root: HKA; Subkey: "Software\Classes\JellyReader.PDF"; ValueType: string; ValueName: ""; ValueData: "PDF Document"; Flags: uninsdeletekey; Tasks: pdfassoc
Root: HKA; Subkey: "Software\Classes\JellyReader.PDF\FriendlyTypeName"; ValueType: string; ValueName: ""; ValueData: "Jelly Reader PDF Document"; Tasks: pdfassoc
Root: HKA; Subkey: "Software\Classes\JellyReader.PDF\DefaultIcon"; ValueType: string; ValueName: ""; ValueData: """{app}\assets\jelly_reader_pdf.ico"",0"; Tasks: pdfassoc
Root: HKA; Subkey: "Software\Classes\JellyReader.PDF\shell\open\command"; ValueType: string; ValueName: ""; ValueData: """{app}\{#MyAppExeName}"" ""%1"""; Tasks: pdfassoc

; Windows 11 Default Apps capability registration
Root: HKA; Subkey: "Software\JellyReader\Capabilities"; ValueType: string; ValueName: "ApplicationName"; ValueData: "{#MyAppName}"; Flags: uninsdeletekey; Tasks: pdfassoc
Root: HKA; Subkey: "Software\JellyReader\Capabilities"; ValueType: string; ValueName: "ApplicationDescription"; ValueData: "Fast multi-engine PDF reader built in Rust and Slint."; Tasks: pdfassoc
Root: HKA; Subkey: "Software\JellyReader\Capabilities"; ValueType: string; ValueName: "ApplicationIcon"; ValueData: """{app}\assets\jelly_reader.ico"",0"; Tasks: pdfassoc
Root: HKA; Subkey: "Software\JellyReader\Capabilities\FileAssociations"; ValueType: string; ValueName: ".pdf"; ValueData: "JellyReader.PDF"; Tasks: pdfassoc
Root: HKA; Subkey: "Software\RegisteredApplications"; ValueType: string; ValueName: "JellyReader"; ValueData: "Software\JellyReader\Capabilities"; Flags: uninsdeletevalue; Tasks: pdfassoc

[Run]
Filename: "{app}\{#MyAppExeName}"; Description: "{cm:LaunchProgram,{#StringChange(MyAppName, '&', '&&')}}"; Flags: nowait postinstall skipifsilent
