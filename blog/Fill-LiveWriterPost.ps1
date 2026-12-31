<#
.SYNOPSIS
Starts Live Writer and fills a new draft without publishing it.
.EXAMPLE
powershell.exe -NoProfile -STA -File .\blog\Fill-LiveWriterPost.ps1 -PostDate 2027-01-01
.EXAMPLE
powershell.exe -NoProfile -STA -Command "& { .\blog\Fill-LiveWriterPost.ps1 -PostDate '2027-01-01' -Categories '.NET','projects' }"
.DESCRIPTION
Starts the installed Writer app and waits for a new empty draft window.
Use WindowHandle to target an existing draft instead. No manual focus is needed.
The Markdown file must contain one title followed by paragraphs, HTTP(S) links,
and optional bold text.
Existing nonempty posts are not overwritten. The date uses local time.
Calendar selection preserves the draft's existing time of day.
Requested categories are checked without clearing other selected categories.
#>
[CmdletBinding()]
param(
    [string]$PostPath,
    [Parameter(Mandatory = $true)]
    [datetime]$PostDate,
    [Alias('Category')]
    [ValidateNotNullOrEmpty()]
    [string[]]$Categories = @('.NET'),
    [ValidateRange(0, 300)]
    [int]$DelaySeconds = 0,
    [long]$WindowHandle = 0,
    [string]$WriterPath,
    [ValidateRange(1, 120)]
    [int]$StartupTimeoutSeconds = 30
)

$ErrorActionPreference = 'Stop'
if ($PSVersionTable.PSEdition -eq 'Core' -or
    [Threading.Thread]::CurrentThread.ApartmentState -ne 'STA') {
    throw 'Run this script with Windows PowerShell: powershell.exe -NoProfile -STA -File ...'
}

if (-not $PostPath) {
    $PostPath = Join-Path $PSScriptRoot 'blog_post_110_tag_filters.md'
}
$markdown = Get-Content -LiteralPath $PostPath -Raw -Encoding UTF8
if ($markdown -notmatch '\A# ([^\r\n]+)\r?\n+([\s\S]+)\z') {
    throw 'The post must start with a Markdown title followed by a body.'
}
$title = $Matches[1].Trim()
$bodyMarkdown = $Matches[2].Trim()
if ($bodyMarkdown -match '(?m)^(#{1,6}\s|[-*]\s|\d+\.\s|```|>|[ \t]{4})') {
    throw 'Only paragraphs, HTTP(S) links, and bold text are supported in the post body.'
}
$paragraphs = foreach ($paragraph in ($bodyMarkdown -split '\r?\n\s*\r?\n')) {
    $html = [Net.WebUtility]::HtmlEncode(($paragraph.Trim() -replace '\r?\n', ' '))
    $html = $html -replace '\[([^\]]+)\]\((https?://[^\s)]+)\)', '<a href="$2">$1</a>'
    $html = $html -replace '\*\*([^*]+)\*\*', '<strong>$1</strong>'
    "<p>$html</p>"
}
$bodyHtml = $paragraphs -join "`r`n"
$expectedText = $bodyMarkdown -replace '\[([^\]]+)\]\((https?://[^\s)]+)\)', '$1'
$expectedText = ($expectedText -replace '\*\*([^*]+)\*\*', '$1' -replace '\s+', ' ').Trim()

Add-Type -AssemblyName Accessibility
if (-not ('LiveWriterDraft.Native' -as [type])) {
    Add-Type -ReferencedAssemblies Accessibility -TypeDefinition @'
using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using Accessibility;

namespace LiveWriterDraft {
    public static class Native {
        delegate bool EnumProc(IntPtr hwnd, IntPtr parameter);
        [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hwnd, out uint pid);
        [DllImport("user32.dll")] static extern bool EnumChildWindows(IntPtr hwnd, EnumProc callback, IntPtr parameter);
        [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc callback, IntPtr parameter);
        [DllImport("user32.dll")] static extern IntPtr GetWindow(IntPtr hwnd, uint command);
        [DllImport("user32.dll")] static extern IntPtr GetAncestor(IntPtr hwnd, uint flags);
        [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr hwnd);
        [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr hwnd, StringBuilder value, int count);
        [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr hwnd, StringBuilder value, int count);
        [DllImport("user32.dll", SetLastError = true)] static extern IntPtr SendMessageTimeout(IntPtr hwnd, uint message, IntPtr wp, IntPtr lp, uint flags, uint timeout, out IntPtr result);
        [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern uint RegisterWindowMessage(string name);
        [DllImport("user32.dll")] static extern bool GetClientRect(IntPtr hwnd, out RECT rect);
        [DllImport("oleacc.dll", PreserveSig = false)]
        [return: MarshalAs(UnmanagedType.Interface)]
        static extern object ObjectFromLresult(IntPtr result, ref Guid iid, IntPtr wp);
        [DllImport("oleacc.dll")] static extern int AccessibleObjectFromWindow(IntPtr hwnd, uint id, ref Guid iid, out IAccessible result);
        [DllImport("oleacc.dll")] static extern int AccessibleChildren(IAccessible parent, int start, int count,
            [Out, MarshalAs(UnmanagedType.LPArray, SizeParamIndex = 2)] object[] children, out int obtained);
        [DllImport("kernel32.dll", SetLastError = true)] static extern IntPtr OpenProcess(uint access, bool inherit, uint pid);
        [DllImport("kernel32.dll", SetLastError = true)] static extern IntPtr VirtualAllocEx(IntPtr process, IntPtr address, UIntPtr size, uint allocation, uint protection);
        [DllImport("kernel32.dll", SetLastError = true)] static extern bool ReadProcessMemory(IntPtr process, IntPtr address, byte[] bytes, UIntPtr size, out UIntPtr read);
        [DllImport("kernel32.dll")] static extern bool VirtualFreeEx(IntPtr process, IntPtr address, UIntPtr size, uint kind);
        [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr handle);
        [StructLayout(LayoutKind.Sequential)] struct RECT { public int Left, Top, Right, Bottom; }

        static IntPtr Message(IntPtr hwnd, uint message, IntPtr wp, IntPtr lp) {
            IntPtr result;
            if (SendMessageTimeout(hwnd, message, wp, lp, 2, 3000, out result) == IntPtr.Zero)
                throw new InvalidOperationException("Live Writer did not respond to a control message.");
            return result;
        }

        public static string Text(IntPtr hwnd) {
            var value = new StringBuilder(1024);
            GetWindowText(hwnd, value, value.Capacity);
            return value.ToString();
        }

        public static IntPtr[] TopLevelWindows(uint processId) {
            var windows = new List<IntPtr>();
            EnumWindows(delegate(IntPtr hwnd, IntPtr unused) {
                uint pid;
                GetWindowThreadProcessId(hwnd, out pid);
                if (pid == processId && IsWindowVisible(hwnd)) windows.Add(hwnd);
                return true;
            }, IntPtr.Zero);
            return windows.ToArray();
        }

        public static IntPtr[] FindControls(IntPtr window, string classFragment, bool includeOwned = true) {
            var matches = new List<IntPtr>();
            EnumProc visit = delegate(IntPtr hwnd, IntPtr unused) {
                if (!includeOwned && GetAncestor(hwnd, 2) != window) return true;
                var name = new StringBuilder(256);
                GetClassName(hwnd, name, name.Capacity);
                if (IsWindowVisible(hwnd) && name.ToString().IndexOf(classFragment, StringComparison.OrdinalIgnoreCase) >= 0)
                    matches.Add(hwnd);
                return true;
            };
            EnumChildWindows(window, visit, IntPtr.Zero);
            if (!includeOwned) return matches.ToArray();
            EnumWindows(delegate(IntPtr hwnd, IntPtr unused) {
                IntPtr owner = GetWindow(hwnd, 4);
                for (int i = 0; owner != IntPtr.Zero && i < 16; i++, owner = GetWindow(owner, 4)) {
                    if (owner == window) {
                        EnumChildWindows(hwnd, visit, IntPtr.Zero);
                        break;
                    }
                }
                return true;
            }, IntPtr.Zero);
            return matches.ToArray();
        }

        public static void ClickCenter(IntPtr hwnd) {
            RECT rect;
            if (!GetClientRect(hwnd, out rect)) throw new Win32Exception();
            int point = ((rect.Bottom - rect.Top) / 2 << 16) | ((rect.Right - rect.Left) / 2);
            Message(hwnd, 0x201, new IntPtr(1), new IntPtr(point));
            Message(hwnd, 0x202, IntPtr.Zero, new IntPtr(point));
        }

        public static object EditorDocument(IntPtr hwnd) {
            IntPtr result = Message(hwnd, RegisterWindowMessage("WM_HTML_GETOBJECT"), IntPtr.Zero, IntPtr.Zero);
            if (result == IntPtr.Zero) throw new InvalidOperationException("The HTML editor is unavailable. Select Edit mode.");
            Guid iid = new Guid("332C4425-26CB-11D0-B483-00C04FD90119");
            return ObjectFromLresult(result, ref iid, IntPtr.Zero);
        }

        // Date controls return SYSTEMTIME through a buffer in the target process.
        static DateTime ReadDate(IntPtr hwnd, bool calendar) {
            uint pid;
            GetWindowThreadProcessId(hwnd, out pid);
            IntPtr process = OpenProcess(0x18, false, pid);
            if (process == IntPtr.Zero) throw new Win32Exception();
            IntPtr buffer = IntPtr.Zero;
            try {
                buffer = VirtualAllocEx(process, IntPtr.Zero, new UIntPtr(16), 0x3000, 4);
                if (buffer == IntPtr.Zero) throw new Win32Exception();
                var bytes = new byte[16];
                UIntPtr transferred;
                IntPtr result = Message(hwnd, 0x1001, IntPtr.Zero, buffer);
                if (calendar ? result == IntPtr.Zero : result != IntPtr.Zero)
                    throw new InvalidOperationException("The selected post date could not be read.");
                if (!ReadProcessMemory(process, buffer, bytes, new UIntPtr(16), out transferred) ||
                    transferred.ToUInt64() != 16) throw new Win32Exception();
                return new DateTime(BitConverter.ToUInt16(bytes, 0), BitConverter.ToUInt16(bytes, 2),
                    BitConverter.ToUInt16(bytes, 6), BitConverter.ToUInt16(bytes, 8),
                    BitConverter.ToUInt16(bytes, 10), BitConverter.ToUInt16(bytes, 12));
            } finally {
                if (buffer != IntPtr.Zero) VirtualFreeEx(process, buffer, UIntPtr.Zero, 0x8000);
                CloseHandle(process);
            }
        }

        static void Key(IntPtr hwnd, int key) {
            Message(hwnd, 0x100, new IntPtr(key), IntPtr.Zero);
            Message(hwnd, 0x101, new IntPtr(key), IntPtr.Zero);
        }

        public static void SetPostDate(IntPtr hwnd, DateTime value) {
            IntPtr calendar = Message(hwnd, 0x1008, IntPtr.Zero, IntPtr.Zero);
            if (calendar == IntPtr.Zero) {
                RECT rect;
                if (!GetClientRect(hwnd, out rect)) throw new Win32Exception();
                int height = rect.Bottom - rect.Top;
                int point = (height / 2 << 16) | (rect.Right - Math.Max(5, height / 2));
                Message(hwnd, 0x201, new IntPtr(1), new IntPtr(point));
                Message(hwnd, 0x202, IntPtr.Zero, new IntPtr(point));
                for (int attempt = 0; attempt < 20 && calendar == IntPtr.Zero; attempt++) {
                    Thread.Sleep(100);
                    calendar = Message(hwnd, 0x1008, IntPtr.Zero, IntPtr.Zero);
                }
            }
            if (calendar == IntPtr.Zero)
                throw new InvalidOperationException("The post-date dropdown calendar did not open.");
            try {
                DateTime current = ReadDate(calendar, true);
                Key(calendar, 0x24);
                int months = (value.Year - current.Year) * 12 + value.Month - current.Month;
                for (int month = 0; month < Math.Abs(months); month++)
                    Key(calendar, months > 0 ? 0x22 : 0x21);
                for (int day = 1; day < value.Day; day++) Key(calendar, 0x27);
                Key(calendar, 0x0d);
            } finally {
                if (Message(hwnd, 0x1008, IntPtr.Zero, IntPtr.Zero) != IntPtr.Zero)
                    Key(calendar, 0x1b);
            }
        }

        public static DateTime GetPostDate(IntPtr hwnd) { return ReadDate(hwnd, false); }

        static IAccessible Accessible(IntPtr hwnd) {
            Guid iid = new Guid("618736E0-3C3D-11CF-810C-00AA00389B71");
            IAccessible result;
            Marshal.ThrowExceptionForHR(AccessibleObjectFromWindow(hwnd, 0xfffffffc, ref iid, out result));
            return result;
        }

        static bool FindCategory(IAccessible node, string name, int depth, out IAccessible parent, out int childId) {
            parent = null; childId = 0;
            if (depth > 32) return false;
            int role = Convert.ToInt32(node.get_accRole(0));
            if (String.Equals(node.get_accName(0), name, StringComparison.Ordinal) &&
                (role == 36 || role == 44)) { parent = node; return true; }
            int count = node.accChildCount;
            var children = new object[count];
            int obtained;
            Marshal.ThrowExceptionForHR(AccessibleChildren(node, 0, count, children, out obtained));
            for (int i = 0; i < obtained; i++) {
                IAccessible nested = children[i] as IAccessible;
                if (nested != null) {
                    if (FindCategory(nested, name, depth + 1, out parent, out childId)) return true;
                } else if (children[i] is int) {
                    int id = (int)children[i];
                    role = Convert.ToInt32(node.get_accRole(id));
                    if (String.Equals(node.get_accName(id), name, StringComparison.Ordinal) &&
                        (role == 36 || role == 44)) { parent = node; childId = id; return true; }
                }
            }
            return false;
        }

        public static void SelectCategory(IntPtr tree, string name) {
            IAccessible parent; int id;
            if (!FindCategory(Accessible(tree), name, 0, out parent, out id))
                throw new InvalidOperationException("The existing category was not found: " + name);
            if ((Convert.ToInt32(parent.get_accState(id)) & 0x10) == 0) {
                parent.accSelect(2, id);
                Message(tree, 0x100, new IntPtr(0x20), IntPtr.Zero);
                Message(tree, 0x101, new IntPtr(0x20), IntPtr.Zero);
                Thread.Sleep(150);
            }
            if ((Convert.ToInt32(parent.get_accState(id)) & 0x10) == 0)
                throw new InvalidOperationException("The category checkbox could not be verified.");
        }
    }
}
'@
}

function Get-WriterWindows {
    foreach ($writer in (Get-Process -Name OpenLiveWriter,WindowsLiveWriter -ErrorAction SilentlyContinue)) {
        [LiveWriterDraft.Native]::TopLevelWindows($writer.Id)
    }
}

function Get-WriterLauncher {
    if ($WriterPath) {
        return (Get-Item -LiteralPath $WriterPath -ErrorAction Stop).FullName
    }
    $running = Get-Process -Name OpenLiveWriter,WindowsLiveWriter -ErrorAction SilentlyContinue |
        Where-Object { $_.Path } | Select-Object -First 1
    if ($running) { return $running.Path }

    $candidates = @(
        (Join-Path $env:LOCALAPPDATA 'OpenLiveWriter\OpenLiveWriter.exe'),
        (Join-Path ${env:ProgramFiles(x86)} 'Windows Live\Writer\WindowsLiveWriter.exe'),
        (Join-Path $env:ProgramFiles 'Windows Live\Writer\WindowsLiveWriter.exe')
    )
    foreach ($candidate in $candidates) {
        if (Test-Path -LiteralPath $candidate -PathType Leaf) { return $candidate }
    }
    $startMenus = @(
        (Join-Path $env:APPDATA 'Microsoft\Windows\Start Menu\Programs'),
        (Join-Path $env:ProgramData 'Microsoft\Windows\Start Menu\Programs')
    )
    foreach ($startMenu in $startMenus) {
        if (-not (Test-Path -LiteralPath $startMenu -PathType Container)) { continue }
        $shortcut = Get-ChildItem -LiteralPath $startMenu -Filter '*Writer.lnk' -Recurse -File |
            Where-Object { $_.BaseName -in @('Open Live Writer', 'Windows Live Writer') } |
            Select-Object -First 1
        if ($shortcut) { return $shortcut.FullName }
    }
    throw 'Writer was not found. Supply -WriterPath with its executable or Start Menu shortcut.'
}

function Test-EmptyWriterWindow([IntPtr]$Candidate) {
    try {
        $editors = @([LiveWriterDraft.Native]::FindControls($Candidate, 'Internet Explorer_Server', $false))
        if ($editors.Count -ne 1 -or
            @([LiveWriterDraft.Native]::FindControls($Candidate, 'SysDateTimePick32', $false)).Count -ne 1 -or
            @([LiveWriterDraft.Native]::FindControls($Candidate, 'COMBOBOX', $false)).Count -ne 1) {
            return $false
        }
        $doc = [LiveWriterDraft.Native]::EditorDocument($editors[0])
        $titles = @($doc.getElementsByTagName('*') | Where-Object { $_.className -eq 'postTitle' })
        $bodies = @($doc.getElementsByTagName('*') | Where-Object { $_.className -eq 'postBody' })
        return $titles.Count -eq 1 -and $bodies.Count -eq 1 -and
            ([string]$titles[0].innerText).Trim() -in @('', 'Enter a post title') -and
            [string]::IsNullOrWhiteSpace($bodies[0].innerText)
    } catch {
        return $false
    }
}

if ($DelaySeconds -gt 0) { Start-Sleep -Seconds $DelaySeconds }
$window = [IntPtr]$WindowHandle
if (-not $WindowHandle) {
    $launcher = Get-WriterLauncher
    $existingWindows = @(Get-WriterWindows | ForEach-Object { $_.ToInt64() })
    Write-Host "Starting Writer: $launcher"
    Start-Process -FilePath $launcher | Out-Null
    $startup = [Diagnostics.Stopwatch]::StartNew()
    do {
        foreach ($candidate in (Get-WriterWindows)) {
            if ($candidate.ToInt64() -notin $existingWindows -and (Test-EmptyWriterWindow $candidate)) {
                $window = $candidate
                break
            }
        }
        if ($window -ne [IntPtr]::Zero) { break }
        Start-Sleep -Milliseconds 200
    } while ($startup.Elapsed.TotalSeconds -lt $StartupTimeoutSeconds)
    if ($window -eq [IntPtr]::Zero) {
        throw "Writer did not open a new empty draft within $StartupTimeoutSeconds seconds. Existing drafts were not changed."
    }
}
[uint32]$writerProcessId = 0
[void][LiveWriterDraft.Native]::GetWindowThreadProcessId($window, [ref]$writerProcessId)
$process = Get-Process -Id $writerProcessId
if ($process.ProcessName -notin @('OpenLiveWriter', 'WindowsLiveWriter')) {
    throw 'The target window is not Windows Live Writer or Open Live Writer. No fields were changed.'
}
Write-Host "Target: $([LiveWriterDraft.Native]::Text($window))"

function Get-WriterControl([string]$ClassFragment) {
    $controls = @([LiveWriterDraft.Native]::FindControls($window, $ClassFragment, $false))
    if ($controls.Count -ne 1) {
        throw "Expected one '$ClassFragment' control; found $($controls.Count). Select Edit mode and close dialogs."
    }
    return $controls[0]
}

$editor = Get-WriterControl 'Internet Explorer_Server'
$dateControl = Get-WriterControl 'SysDateTimePick32'
$categoryControl = Get-WriterControl 'COMBOBOX'
$document = [LiveWriterDraft.Native]::EditorDocument($editor)
$titleFields = @($document.getElementsByTagName('*') | Where-Object { $_.className -eq 'postTitle' })
$bodyFields = @($document.getElementsByTagName('*') | Where-Object { $_.className -eq 'postBody' })
if ($titleFields.Count -ne 1 -or $bodyFields.Count -ne 1) {
    throw 'Could not identify the post title and body. No fields were changed.'
}
$titleField = $titleFields[0]
$bodyField = $bodyFields[0]
$isEmpty = ($titleField.innerText.Trim() -in @('', 'Enter a post title')) -and
    [string]::IsNullOrWhiteSpace($bodyField.innerText)
$isSamePost = $titleField.innerText.Trim() -eq $title -and
    ($bodyField.innerText -replace '\s+', ' ').Trim() -eq $expectedText
if (-not $isEmpty -and -not $isSamePost) {
    throw 'This draft already contains text. Open an empty draft to avoid overwriting it.'
}

# Text ranges keep edits inside Writer's editable regions and preserve the theme.
if ($isEmpty) {
    $titleField.focus()
    $range = $document.body.createTextRange()
    $range.moveToElementText($titleField)
    $range.select()
    $range.pasteHTML([Net.WebUtility]::HtmlEncode($title))
    $bodyField.focus()
    $range = $document.body.createTextRange()
    $range.moveToElementText($bodyField)
    $range.select()
    $range.pasteHTML($bodyHtml)
}
$titleField.focus()
Start-Sleep -Milliseconds 300
if ($titleField.innerText.Trim() -ne $title -or
    ($bodyField.innerText -replace '\s+', ' ').Trim() -ne $expectedText) {
    throw 'The editor content could not be verified. The draft was not published.'
}

[LiveWriterDraft.Native]::SetPostDate($dateControl, $PostDate)
$actualDate = [LiveWriterDraft.Native]::GetPostDate($dateControl)
if ($actualDate.Date -ne $PostDate.Date) { throw "Post-date verification failed: $actualDate" }

if (@([LiveWriterDraft.Native]::FindControls($window, 'SysTreeView32')).Count -eq 0) {
    [LiveWriterDraft.Native]::ClickCenter($categoryControl)
}
try {
    $tree = [IntPtr]::Zero
    for ($attempt = 0; $attempt -lt 20; $attempt++) {
        $trees = @([LiveWriterDraft.Native]::FindControls($window, 'SysTreeView32'))
        if ($trees.Count -eq 1) { $tree = $trees[0]; break }
        Start-Sleep -Milliseconds 100
    }
    if ($tree -eq [IntPtr]::Zero) { throw 'The category selector did not expose a category tree.' }
    foreach ($categoryName in $Categories) {
        [LiveWriterDraft.Native]::SelectCategory($tree, $categoryName)
    }
} finally {
    if (@([LiveWriterDraft.Native]::FindControls($window, 'SysTreeView32')).Count -gt 0) {
        [LiveWriterDraft.Native]::ClickCenter($categoryControl)
    }
    $titleField.focus()
}

[pscustomobject]@{
    Title = $titleField.innerText.Trim()
    PostDate = $actualDate.ToString('yyyy-MM-dd HH:mm:ss')
    Categories = $Categories
    Published = $false
    Note = 'Filled the draft only. Review it and save it in Live Writer.'
}
