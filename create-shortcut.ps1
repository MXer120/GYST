# Creates Desktop + Start Menu shortcuts for GetYourShitTogether
# Run with: powershell -ExecutionPolicy Bypass -File create-shortcut.ps1

$exePath = Join-Path $PSScriptRoot "release\win-unpacked\GetYourShitTogether.exe"
$shortcutName = "GetYourShitTogether"

# Desktop shortcut
$desktopPath = [System.IO.Path]::Combine([Environment]::GetFolderPath("Desktop"), "$shortcutName.lnk")
$WshShell = New-Object -ComObject WScript.Shell
$shortcut = $WshShell.CreateShortcut($desktopPath)
$shortcut.TargetPath = $exePath
$shortcut.WorkingDirectory = Split-Path $exePath
$shortcut.Description = "GetYourShitTogether - Project Idea Manager"
$shortcut.Save()
Write-Host "Desktop shortcut created: $desktopPath"

# Start Menu shortcut
$startMenuPath = [System.IO.Path]::Combine([Environment]::GetFolderPath("StartMenu"), "Programs", "$shortcutName.lnk")
$shortcut2 = $WshShell.CreateShortcut($startMenuPath)
$shortcut2.TargetPath = $exePath
$shortcut2.WorkingDirectory = Split-Path $exePath
$shortcut2.Description = "GetYourShitTogether - Project Idea Manager"
$shortcut2.Save()
Write-Host "Start Menu shortcut created: $startMenuPath"

Write-Host ""
Write-Host "Done!"
Write-Host "  1. Double-click Desktop shortcut to open"
Write-Host "  2. While running, right-click taskbar icon -> Pin to taskbar"
Write-Host "  3. Update button in-app rebuilds code and relaunches (exe stays same)"
