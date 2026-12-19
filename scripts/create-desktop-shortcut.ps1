<#
.SYNOPSIS
Creates a Windows Desktop shortcut (.lnk) that silently launches QuC in Google Chrome without any console window.
#>
param(
  [string]$Page = "lite.html",
  [string]$ShortcutName = "QuC 本機轉檔工具"
)

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$vbsPath = Join-Path $scriptDir "start-silent.vbs"
$desktopDir = [Environment]::GetFolderPath("Desktop")
$lnkPath = Join-Path $desktopDir "$ShortcutName.lnk"

$chromeCandidates = @(
  "$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
  "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe",
  "$env:LocalAppData\Google\Chrome\Application\chrome.exe"
)
$chromeIcon = $chromeCandidates | Where-Object { Test-Path $_ } | Select-Object -First 1

$wsh = New-Object -ComObject WScript.Shell
$sc = $wsh.CreateShortcut($lnkPath)
$sc.TargetPath = "$env:SystemRoot\System32\wscript.exe"
$sc.Arguments = "//B `"$vbsPath`" $Page"
$sc.WorkingDirectory = Split-Path -Parent $scriptDir
$sc.Description = "啟動 QuC 本機離線轉檔工具並以 Chrome 開啟"
if ($chromeIcon) {
  $sc.IconLocation = "$chromeIcon,0"
}
$sc.Save()

Write-Host "已建立桌面捷徑: $lnkPath -> $Page"
