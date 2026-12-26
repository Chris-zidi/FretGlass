Option Explicit
' FretGlass background launcher (no console window).
' Started by Windows Task Scheduler at logon, independent of WorkBuddy.
Dim fso, sh, dir, node, cmd, alive

Function ServerAlive()
  Dim http
  ServerAlive = False
  On Error Resume Next
  Set http = CreateObject("MSXML2.XMLHTTP.3.0")
  http.SetTimeouts 1000, 1000, 1000, 1000
  http.Open "GET", "http://127.0.0.1:48631/", False
  http.Send
  If Err.Number = 0 Then
    If http.Status = 200 Then ServerAlive = True
  End If
  Err.Clear
  On Error GoTo 0
End Function

Set fso = CreateObject("Scripting.FileSystemObject")
Set sh = CreateObject("WScript.Shell")
dir = fso.GetParentFolderName(WScript.ScriptFullName)
sh.CurrentDirectory = dir

If ServerAlive() Then WScript.Quit 0

node = "C:\Program Files\nodejs\node.exe"
cmd = Chr(34) & node & Chr(34) & " " & Chr(34) & dir & "\server.cjs" & Chr(34)
' Window style 0 = hidden; True = wait so the task sees node's exit code
' and Task Scheduler can restart it after an unexpected crash.
WScript.Quit sh.Run(cmd, 0, True)
