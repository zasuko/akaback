; 赤ペンバック デスクトップ版のインストーラー（Inno Setup 6）。build.ps1 から ISCC で作る。
; 管理者権限なしで入る（ユーザーごとのインストール。入れ先は %LOCALAPPDATA%\Programs\RedPenReview）。
; アンインストールしても、書き込んだデータ（保存先フォルダ）と設定（%APPDATA%\RedPenReview）は消さない。

#ifndef AppVersion
  #define AppVersion "0.2.0"
#endif

[Setup]
AppId={{6B0E2A4C-7F3D-4C1B-9E5A-2D8F1C3B7A90}
AppName=赤ペンバック
AppVersion={#AppVersion}
AppVerName=赤ペンバック {#AppVersion}
AppPublisher=Akaback
DefaultDirName={autopf}\RedPenReview
DefaultGroupName=赤ペンバック
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
OutputDir=..\dist\installer
OutputBaseFilename=Akaback_Setup_{#AppVersion}
SetupIconFile=..\redpen.ico
UninstallDisplayIcon={app}\RedPenReview.exe
UninstallDisplayName=赤ペンバック
Compression=lzma2/max
SolidCompression=yes
WizardStyle=modern
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
MinVersion=10.0
; 更新（上書き）のしかた：AppId が同じなので、前の版と同じ場所へ入れ替わる。
;   起動中の赤ペンバックは閉じてから入れ替える（無音のときも force で閉じる）。古い部品は [InstallDelete] で先に消す。
UsePreviousAppDir=yes
UsePreviousGroup=no
UsePreviousTasks=yes
CloseApplications=force
CloseApplicationsFilter=RedPenReview.exe,redpen-cli.exe
RestartApplications=no

[Languages]
Name: "japanese"; MessagesFile: "compiler:Languages\Japanese.isl"

[Tasks]
Name: "desktopicon"; Description: "デスクトップにショートカットを作る"; GroupDescription: "ショートカット:"

[Files]
Source: "..\dist\RedPenReview\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[InstallDelete]
; 前の版の部品（exe と _internal）を消してから入れる。古い DLL や消えたファイルが残らないように。
; データ（保存先）と設定（%APPDATA%\RedPenReview）はここには無いので消えない
Type: filesandordirs; Name: "{app}\_internal"
Type: files; Name: "{app}\RedPenReview.exe"
Type: files; Name: "{app}\redpen-cli.exe"
; 前の名前のショートカットを片付ける
Type: files; Name: "{autodesktop}\赤ペンの窓.lnk"
Type: filesandordirs; Name: "{autoprograms}\赤ペンの窓"

[Icons]
Name: "{group}\赤ペンバック"; Filename: "{app}\RedPenReview.exe"
Name: "{group}\赤ペンバック 説明書"; Filename: "{app}\はじめにお読みください.txt"
Name: "{group}\赤ペンバックのアンインストール"; Filename: "{uninstallexe}"
Name: "{autodesktop}\赤ペンバック"; Filename: "{app}\RedPenReview.exe"; Tasks: desktopicon

[Run]
Filename: "{app}\はじめにお読みください.txt"; Description: "説明書（はじめにお読みください）を開く"; Flags: postinstall shellexec skipifsilent nowait
Filename: "{app}\RedPenReview.exe"; Description: "赤ペンバックを起動する（はじめての起動で、AIとの連携を設定できます）"; Flags: nowait postinstall skipifsilent

[UninstallRun]
; アプリを外すときは、AI のスキルに置いた案内も片付ける（このアプリが作ったファイルだけ）
Filename: "{app}\redpen-cli.exe"; Parameters: "disconnect claude"; Flags: runhidden; RunOnceId: "aiClaude"
Filename: "{app}\redpen-cli.exe"; Parameters: "disconnect codex"; Flags: runhidden; RunOnceId: "aiCodex"
Filename: "{app}\redpen-cli.exe"; Parameters: "disconnect antigravity"; Flags: runhidden; RunOnceId: "aiAntigravity"

[Code]
// すでに入っている PC でインストーラーを開いたら、「更新する／アンインストールする」を選べるようにする
// （無音インストール /VERYSILENT のときは聞かずに更新する）
const
  UninstKey = 'Software\Microsoft\Windows\CurrentVersion\Uninstall\{6B0E2A4C-7F3D-4C1B-9E5A-2D8F1C3B7A90}_is1';

function InstalledUninstaller(var Ver: String): String;
var
  S: String;
begin
  Result := '';
  Ver := '';
  if RegQueryStringValue(HKCU, UninstKey, 'UninstallString', S) then
  begin
    Result := RemoveQuotes(S);
    RegQueryStringValue(HKCU, UninstKey, 'DisplayVersion', Ver);
  end;
end;

// 版の比べっこ（"0.1.10" と "0.1.9" を数として比べる）。A が新しければ 1、同じなら 0、古ければ -1
function NextNum(var S: String): Integer;
var
  P: Integer;
begin
  P := Pos('.', S);
  if P = 0 then begin
    Result := StrToIntDef(S, 0); S := '';
  end else begin
    Result := StrToIntDef(Copy(S, 1, P - 1), 0); Delete(S, 1, P);
  end;
end;

function CompareVer(A, B: String): Integer;
var
  I, X, Y: Integer;
begin
  Result := 0;
  for I := 1 to 4 do begin
    X := NextNum(A); Y := NextNum(B);
    if X > Y then begin Result := 1; Exit; end;
    if X < Y then begin Result := -1; Exit; end;
  end;
end;

function InitializeSetup(): Boolean;
var
  Unins, Ver, Head: String;
  Answer, Code: Integer;
begin
  Result := True;
  if WizardSilent() then
    Exit;
  Unins := InstalledUninstaller(Ver);
  if (Unins = '') or (not FileExists(Unins)) then
    Exit;
  if CompareVer(Ver, '{#AppVersion}') > 0 then
    Head := '新しい版 ' + Ver + ' が入っています（このインストーラーは古い版 {#AppVersion} です）。どうしますか？'
  else if CompareVer(Ver, '{#AppVersion}') = 0 then
    Head := '赤ペンバック ' + Ver + ' がすでに入っています（同じ版です）。どうしますか？'
  else
    Head := '赤ペンバック ' + Ver + ' が入っています。新しい版 {#AppVersion} に更新できます。';
  Answer := TaskDialogMsgBox(Head,
    '「更新する」…この版 {#AppVersion} に入れ替えます（起動中なら自動で閉じます）。' + #13#10 +
    '「アンインストールする」…赤ペンバックをこのパソコンから外します。' + #13#10#13#10 +
    'どちらでも、保存したレビュー（保存先フォルダ）と設定は消えません。',
    mbConfirmation, MB_YESNOCANCEL, ['更新する', 'アンインストールする'], 0);
  if Answer = IDYES then
    Exit;
  Result := False;   // アンインストールかやめるなら、インストールはしない
  if Answer = IDNO then
    Exec(Unins, '', '', SW_SHOW, ewWaitUntilTerminated, Code);
end;
