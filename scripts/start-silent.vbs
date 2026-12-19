' QuC Silent Local Launcher (No console window, no hardcoded user paths)
' Usage: wscript.exe //B "scripts\start-silent.vbs" [lite.html | index.html]
Option Explicit

Dim sh, fso, scriptDir, rootDir, page, url, serverCmd, chromePath
Set sh = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")

scriptDir = fso.GetParentFolderName(WScript.ScriptFullName)
rootDir = fso.GetParentFolderName(scriptDir)

page = "lite.html"
If WScript.Arguments.Count > 0 Then
    page = WScript.Arguments(0)
End If
url = "http://localhost:8899/" & page

' 1. Start local static server silently (prefers Node, falls back to py / python)
serverCmd = ""
If CommandExists("node") Then
    serverCmd = "node """ & scriptDir & "\server.mjs"" --port 8899 --host 127.0.0.1"
ElseIf CommandExists("py") Then
    serverCmd = "py -3 """ & scriptDir & "\server.py"" --port 8899 --host 127.0.0.1"
ElseIf CommandExists("python") Then
    serverCmd = "python """ & scriptDir & "\server.py"" --port 8899 --host 127.0.0.1"
End If

If serverCmd <> "" Then
    sh.Run serverCmd, 0, False
    WScript.Sleep 600
Else
    url = "file:///" & Replace(rootDir & "\" & page, "\", "/")
End If

' 2. Launch directly in Google Chrome (fallback to default browser if Chrome not found)
chromePath = FindChrome()
If chromePath <> "" Then
    sh.Run """" & chromePath & """ """ & url & """", 1, False
Else
    sh.Run """" & url & """", 1, False
End If

Function CommandExists(cmd)
    Dim rc
    On Error Resume Next
    rc = sh.Run("cmd /c where " & cmd & " >nul 2>nul", 0, True)
    CommandExists = (Err.Number = 0 And rc = 0)
    On Error GoTo 0
End Function

Function FindChrome()
    Dim candidates, p
    candidates = Array( _
        sh.ExpandEnvironmentStrings("%ProgramFiles%\Google\Chrome\Application\chrome.exe"), _
        sh.ExpandEnvironmentStrings("%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"), _
        sh.ExpandEnvironmentStrings("%LocalAppData%\Google\Chrome\Application\chrome.exe") _
    )
    For Each p In candidates
        If fso.FileExists(p) Then
            FindChrome = p
            Exit Function
        End If
    Next
    FindChrome = ""
End Function
