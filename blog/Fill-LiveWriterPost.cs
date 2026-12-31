#:property TargetFramework=net11.0-windows
#:property UseWindowsForms=true
#:property PublishAot=false

using System.ComponentModel;
using System.Diagnostics;
using System.Globalization;
using System.Net;
using System.Runtime.CompilerServices;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.RegularExpressions;
using Accessibility;

if (args.Contains("--help"))
{
    Console.WriteLine("""
        dotnet run --file .\blog\Fill-LiveWriterPost.cs -- --post-date 2027-02-11 --post-path .\blog\blog_post_090_phrases.md --categories .NET QuietWaiter

        --post-date yyyy-MM-dd       Required local calendar date; existing time is preserved.
        --post-path path            Markdown file; defaults to blog_post_110_tag_filters.md.
        --categories name ...       Existing categories to check; defaults to .NET.
        --category name             Check one category; may be repeated.
        --writer-path path          Optional Writer executable or Start Menu shortcut.
        --window-handle number      Target an existing draft instead of launching Writer.
        --startup-timeout seconds   Wait for a new empty window; defaults to 30.

        Starts Writer automatically. Existing content is not overwritten.
        Only fills the draft; does not save, upload, or publish it.
        """);
    return 0;
}

int exitCode = 0;
var worker = new Thread(() =>
{
    try
    {
        Run(Options.Parse(args));
    }
    catch (Exception exception)
    {
        Console.Error.WriteLine($"Error: {exception.Message}");
        exitCode = 1;
    }
});
worker.SetApartmentState(ApartmentState.STA);
worker.Start();
worker.Join();
return exitCode;

static void Run(Options options)
{
    var post = Post.Read(options.PostPath);
    nint window = options.WindowHandle;
    if (window == 0)
    {
        string launcher = FindLauncher(options.WriterPath);
        var existingWindows = WriterWindows().ToHashSet();
        Console.WriteLine($"Starting Writer: {launcher}");
        using var launched = Process.Start(new ProcessStartInfo(launcher) { UseShellExecute = true });
        var timer = Stopwatch.StartNew();
        string? lastError = null;
        do
        {
            foreach (nint candidate in WriterWindows().Where(handle => !existingWindows.Contains(handle)))
            {
                try
                {
                    if (Native.FindControls(candidate, "SysDateTimePick32", false).Length == 1 &&
                        Native.FindControls(candidate, "COMBOBOX", false).Length == 1 &&
                        Editor.Open(Control(candidate, "Internet Explorer_Server")).IsEmpty)
                    {
                        window = candidate;
                        break;
                    }
                }
                catch (Exception exception)
                {
                    lastError = exception.Message;
                }
            }
            if (window != 0) break;
            Thread.Sleep(200);
        } while (timer.Elapsed.TotalSeconds < options.StartupTimeout);

        if (window == 0)
            throw new InvalidOperationException(
                $"Writer did not open a new empty draft within {options.StartupTimeout} seconds. " +
                $"Existing drafts were not changed. {lastError}");
    }

    Native.GetWindowThreadProcessId(window, out uint pid);
    using var process = Process.GetProcessById(checked((int)pid));
    if (process.ProcessName is not ("OpenLiveWriter" or "WindowsLiveWriter"))
        throw new InvalidOperationException("The target window is not Live Writer. No fields were changed.");
    Console.WriteLine($"Target: {Native.Text(window)}");

    var editor = Editor.Open(Control(window, "Internet Explorer_Server"));
    nint dateControl = Control(window, "SysDateTimePick32");
    nint categoryControl = Control(window, "COMBOBOX");
    editor.Fill(post);
    Native.SetPostDate(dateControl, options.PostDate.ToDateTime(TimeOnly.MinValue));
    DateTime actualDate = Native.GetPostDate(dateControl);
    if (DateOnly.FromDateTime(actualDate) != options.PostDate)
        throw new InvalidOperationException($"Post-date verification failed: {actualDate:yyyy-MM-dd}.");

    if (Native.FindControls(window, "SysTreeView32").Length == 0)
        Native.ClickCenter(categoryControl);
    try
    {
        nint tree = 0;
        for (int attempt = 0; attempt < 20; attempt++)
        {
            nint[] trees = Native.FindControls(window, "SysTreeView32");
            if (trees.Length == 1) { tree = trees[0]; break; }
            Thread.Sleep(100);
        }
        if (tree == 0)
            throw new InvalidOperationException("The category selector did not expose a category tree.");
        foreach (string category in options.Categories)
            Native.SelectCategory(tree, category);
        foreach (string category in options.Categories)
            if (!Native.CategorySelected(tree, category))
                throw new InvalidOperationException($"The category checkbox could not be verified: {category}");
    }
    finally
    {
        if (Native.FindControls(window, "SysTreeView32").Length > 0)
            Native.ClickCenter(categoryControl);
        editor.FocusTitle();
    }

    Console.WriteLine($"Title: {editor.TitleText}");
    Console.WriteLine($"Post date: {actualDate:yyyy-MM-dd HH:mm:ss}");
    Console.WriteLine($"Categories: {string.Join(", ", options.Categories)}");
    Console.WriteLine($"Window handle: {window}");
    Console.WriteLine("Filled and verified. The draft is unsaved and unpublished.");
}

static nint Control(nint window, string classFragment)
{
    nint[] controls = Native.FindControls(window, classFragment, false);
    return controls.Length == 1 ? controls[0] :
        throw new InvalidOperationException(
            $"Expected one '{classFragment}' control; found {controls.Length}. Select Edit mode and close dialogs.");
}

static IEnumerable<nint> WriterWindows()
{
    foreach (string name in new[] { "OpenLiveWriter", "WindowsLiveWriter" })
        foreach (var process in Process.GetProcessesByName(name))
            using (process)
                foreach (nint window in Native.TopLevelWindows((uint)process.Id))
                    yield return window;
}

static string FindLauncher(string? writerPath)
{
    if (writerPath is not null)
        return File.Exists(writerPath) ? Path.GetFullPath(writerPath) :
            throw new FileNotFoundException("The Writer executable or shortcut was not found.", writerPath);

    foreach (string name in new[] { "OpenLiveWriter", "WindowsLiveWriter" })
        foreach (var process in Process.GetProcessesByName(name))
            using (process)
            {
                try
                {
                    if (process.MainModule?.FileName is string path) return path;
                }
                catch (Exception exception) when (exception is Win32Exception or InvalidOperationException)
                {
                    // Fall back to the installation paths if the process has exited.
                }
            }

    string[] candidates =
    [
        Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), @"OpenLiveWriter\OpenLiveWriter.exe"),
        Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86), @"Windows Live\Writer\WindowsLiveWriter.exe"),
        Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), @"Windows Live\Writer\WindowsLiveWriter.exe")
    ];
    foreach (string candidate in candidates)
        if (File.Exists(candidate)) return candidate;
    foreach (var folder in new[] { Environment.SpecialFolder.Programs, Environment.SpecialFolder.CommonPrograms })
    {
        string startMenu = Environment.GetFolderPath(folder);
        if (!Directory.Exists(startMenu)) continue;
        foreach (string shortcut in Directory.EnumerateFiles(startMenu, "*Writer.lnk", SearchOption.AllDirectories))
            if (Path.GetFileNameWithoutExtension(shortcut) is "Open Live Writer" or "Windows Live Writer")
                return shortcut;
    }
    throw new FileNotFoundException("Writer was not found. Supply --writer-path with its executable or Start Menu shortcut.");
}

sealed record Options(string PostPath, DateOnly PostDate, string[] Categories,
    string? WriterPath, nint WindowHandle, int StartupTimeout)
{
    public static Options Parse(string[] arguments)
    {
        string postPath = Path.Combine(SourceDirectory(), "blog_post_110_tag_filters.md");
        DateOnly? postDate = null;
        List<string> categories = [];
        string? writerPath = null;
        nint windowHandle = 0;
        int timeout = 30;
        for (int index = 0; index < arguments.Length; index++)
        {
            string option = arguments[index];
            string Value()
            {
                if (++index >= arguments.Length || string.IsNullOrWhiteSpace(arguments[index]) ||
                    arguments[index].StartsWith("--", StringComparison.Ordinal))
                    throw new ArgumentException($"Missing value for {option}.");
                return arguments[index];
            }
            switch (option)
            {
                case "--post-path": postPath = Value(); break;
                case "--post-date":
                    if (!DateOnly.TryParseExact(Value(), "yyyy-MM-dd", CultureInfo.InvariantCulture,
                        DateTimeStyles.None, out var date))
                        throw new ArgumentException("Use yyyy-MM-dd for --post-date.");
                    postDate = date;
                    break;
                case "--category": categories.Add(Value()); break;
                case "--categories":
                    categories.Add(Value());
                    while (index + 1 < arguments.Length && !arguments[index + 1].StartsWith("--", StringComparison.Ordinal))
                        categories.Add(Value());
                    break;
                case "--writer-path": writerPath = Value(); break;
                case "--window-handle":
                    if (!long.TryParse(Value(), out long handle) || handle <= 0)
                        throw new ArgumentException("--window-handle must be a positive number.");
                    windowHandle = checked((nint)handle);
                    break;
                case "--startup-timeout":
                    if (!int.TryParse(Value(), out timeout) || timeout is < 1 or > 120)
                        throw new ArgumentException("--startup-timeout must be between 1 and 120 seconds.");
                    break;
                default: throw new ArgumentException($"Unknown option: {option}. Use --help for usage.");
            }
        }
        return new Options(postPath, postDate ?? throw new ArgumentException("--post-date is required."),
            categories.Count == 0 ? [".NET"] : categories.Distinct(StringComparer.Ordinal).ToArray(),
            writerPath, windowHandle, timeout);
    }

    static string SourceDirectory([CallerFilePath] string sourceFile = "") => Path.GetDirectoryName(sourceFile)!;
}

sealed record Post(string Title, string Html, string Text)
{
    const string Links = @"\[([^\]]+)\]\((https?://[^\s)]+)\)";
    const string Bold = @"\*\*([^*]+)\*\*";

    public static Post Read(string path)
    {
        string markdown = File.ReadAllText(path, Encoding.UTF8);
        Match match = Regex.Match(markdown, @"\A# ([^\r\n]+)\r?\n+([\s\S]+)\z");
        if (!match.Success || string.IsNullOrWhiteSpace(match.Groups[1].Value))
            throw new ArgumentException("The post must start with a Markdown title followed by a body.");
        string body = match.Groups[2].Value.Trim();
        if (Regex.IsMatch(body, @"(?m)^(#{1,6}\s|[-*]\s|\d+\.\s|```|>|[ \t]{4})"))
            throw new ArgumentException("Only paragraphs, HTTP(S) links, and bold text are supported in the post body.");
        var paragraphs = Regex.Split(body, @"\r?\n\s*\r?\n").Select(paragraph =>
        {
            string html = WebUtility.HtmlEncode(Regex.Replace(paragraph.Trim(), @"\r?\n", " "));
            html = Regex.Replace(html, Links, """<a href="$2">$1</a>""");
            return $"<p>{Regex.Replace(html, Bold, "<strong>$1</strong>")}</p>";
        });
        string text = Regex.Replace(Regex.Replace(body, Links, "$1"), Bold, "$1");
        return new Post(match.Groups[1].Value.Trim(), string.Join("\r\n", paragraphs), Normalize(text));
    }

    public static string Normalize(string value) => Regex.Replace(value, @"\s+", " ").Trim();
}

sealed class Editor
{
    readonly dynamic document;
    readonly dynamic title;
    readonly dynamic body;

    Editor(dynamic document, dynamic title, dynamic body)
    {
        this.document = document;
        this.title = title;
        this.body = body;
    }

    public string TitleText => ((string?)title.innerText ?? "").Trim();
    string BodyText => (string?)body.innerText ?? "";
    public bool IsEmpty => TitleText is "" or "Enter a post title" && string.IsNullOrWhiteSpace(BodyText);

    public static Editor Open(nint hwnd)
    {
        dynamic doc = Native.EditorDocument(hwnd);
        dynamic elements = doc.getElementsByTagName("*");
        List<object> titles = [], bodies = [];
        for (int index = 0; index < (int)elements.length; index++)
        {
            dynamic element = elements.item(index);
            if (element.className is not string className) continue;
            if (className == "postTitle") titles.Add(element);
            if (className == "postBody") bodies.Add(element);
        }
        if (titles.Count != 1 || bodies.Count != 1)
            throw new InvalidOperationException("Could not identify the post title and body. No fields were changed.");
        return new Editor(doc, titles[0], bodies[0]);
    }

    public void Fill(Post post)
    {
        bool samePost = TitleText == post.Title && Post.Normalize(BodyText) == post.Text;
        if (!IsEmpty && !samePost)
            throw new InvalidOperationException("This draft already contains text. Open an empty draft to avoid overwriting it.");
        if (IsEmpty)
        {
            Insert(title, WebUtility.HtmlEncode(post.Title));
            Insert(body, post.Html);
        }
        FocusTitle();
        Thread.Sleep(300);
        if (TitleText != post.Title || Post.Normalize(BodyText) != post.Text)
            throw new InvalidOperationException("The editor content could not be verified. The draft was not published.");
    }

    void Insert(dynamic field, string html)
    {
        field.focus();
        dynamic range = document.body.createTextRange();
        range.moveToElementText(field);
        range.select();
        range.pasteHTML(html);
    }

    public void FocusTitle() => title.focus();
}

static class Native
{
    delegate bool EnumProc(nint hwnd, nint parameter);
    [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(nint hwnd, out uint pid);
    [DllImport("user32.dll")] static extern bool EnumChildWindows(nint hwnd, EnumProc callback, nint parameter);
    [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc callback, nint parameter);
    [DllImport("user32.dll")] static extern nint GetWindow(nint hwnd, uint command);
    [DllImport("user32.dll")] static extern nint GetAncestor(nint hwnd, uint flags);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(nint hwnd);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(nint hwnd, StringBuilder value, int count);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(nint hwnd, StringBuilder value, int count);
    [DllImport("user32.dll", SetLastError = true)] static extern nint SendMessageTimeout(nint hwnd, uint message, nint wp, nint lp, uint flags, uint timeout, out nint result);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern uint RegisterWindowMessage(string name);
    [DllImport("user32.dll")] static extern bool GetClientRect(nint hwnd, out RECT rect);
    [DllImport("oleacc.dll", PreserveSig = false)]
    [return: MarshalAs(UnmanagedType.Interface)]
    static extern object ObjectFromLresult(nint result, ref Guid iid, nint wp);
    [DllImport("oleacc.dll")] static extern int AccessibleObjectFromWindow(nint hwnd, uint id, ref Guid iid, out IAccessible result);
    [DllImport("oleacc.dll")] static extern int AccessibleChildren(IAccessible parent, int start, int count,
        [Out, MarshalAs(UnmanagedType.LPArray, SizeParamIndex = 2)] object[] children, out int obtained);
    [DllImport("kernel32.dll", SetLastError = true)] static extern nint OpenProcess(uint access, bool inherit, uint pid);
    [DllImport("kernel32.dll", SetLastError = true)] static extern nint VirtualAllocEx(nint process, nint address, nuint size, uint allocation, uint protection);
    [DllImport("kernel32.dll", SetLastError = true)] static extern bool ReadProcessMemory(nint process, nint address, byte[] bytes, nuint size, out nuint read);
    [DllImport("kernel32.dll")] static extern bool VirtualFreeEx(nint process, nint address, nuint size, uint kind);
    [DllImport("kernel32.dll")] static extern bool CloseHandle(nint handle);
    [StructLayout(LayoutKind.Sequential)] struct RECT { public int Left, Top, Right, Bottom; }

    static nint Message(nint hwnd, uint message, nint wp, nint lp)
    {
        if (SendMessageTimeout(hwnd, message, wp, lp, 2, 3000, out nint result) == 0)
            throw new InvalidOperationException("Live Writer did not respond to a control message.");
        return result;
    }

    public static string Text(nint hwnd)
    {
        var value = new StringBuilder(1024);
        GetWindowText(hwnd, value, value.Capacity);
        return value.ToString();
    }

    public static nint[] TopLevelWindows(uint processId)
    {
        List<nint> windows = [];
        EnumWindows((hwnd, _) =>
        {
            GetWindowThreadProcessId(hwnd, out uint pid);
            if (pid == processId && IsWindowVisible(hwnd)) windows.Add(hwnd);
            return true;
        }, 0);
        return windows.ToArray();
    }

    public static nint[] FindControls(nint window, string classFragment, bool includeOwned = true)
    {
        List<nint> matches = [];
        bool Visit(nint hwnd, nint unused)
        {
            if (!includeOwned && GetAncestor(hwnd, 2) != window) return true;
            var name = new StringBuilder(256);
            GetClassName(hwnd, name, name.Capacity);
            if (IsWindowVisible(hwnd) && name.ToString().Contains(classFragment, StringComparison.OrdinalIgnoreCase))
                matches.Add(hwnd);
            return true;
        }
        EnumChildWindows(window, Visit, 0);
        if (!includeOwned) return matches.ToArray();
        EnumWindows((hwnd, _) =>
        {
            nint owner = GetWindow(hwnd, 4);
            for (int index = 0; owner != 0 && index < 16; index++, owner = GetWindow(owner, 4))
                if (owner == window)
                {
                    EnumChildWindows(hwnd, Visit, 0);
                    break;
                }
            return true;
        }, 0);
        return matches.Distinct().ToArray();
    }

    public static void ClickCenter(nint hwnd)
    {
        if (!GetClientRect(hwnd, out RECT rect)) throw new Win32Exception();
        int point = ((rect.Bottom - rect.Top) / 2 << 16) | ((rect.Right - rect.Left) / 2);
        Message(hwnd, 0x201, 1, point);
        Message(hwnd, 0x202, 0, point);
    }

    public static object EditorDocument(nint hwnd)
    {
        nint result = Message(hwnd, RegisterWindowMessage("WM_HTML_GETOBJECT"), 0, 0);
        if (result == 0) throw new InvalidOperationException("The HTML editor is unavailable. Select Edit mode.");
        Guid iid = new("332C4425-26CB-11D0-B483-00C04FD90119");
        return ObjectFromLresult(result, ref iid, 0);
    }

    // Date controls return SYSTEMTIME through a buffer in the target process.
    static DateTime ReadDate(nint hwnd, bool calendar)
    {
        GetWindowThreadProcessId(hwnd, out uint pid);
        nint process = OpenProcess(0x18, false, pid);
        if (process == 0) throw new Win32Exception();
        nint buffer = 0;
        try
        {
            buffer = VirtualAllocEx(process, 0, 16, 0x3000, 4);
            if (buffer == 0) throw new Win32Exception();
            byte[] bytes = new byte[16];
            nint result = Message(hwnd, 0x1001, 0, buffer);
            if (calendar ? result == 0 : result != 0)
                throw new InvalidOperationException("The selected post date could not be read.");
            if (!ReadProcessMemory(process, buffer, bytes, 16, out nuint transferred) || transferred != 16)
                throw new Win32Exception();
            return new DateTime(BitConverter.ToUInt16(bytes, 0), BitConverter.ToUInt16(bytes, 2),
                BitConverter.ToUInt16(bytes, 6), BitConverter.ToUInt16(bytes, 8),
                BitConverter.ToUInt16(bytes, 10), BitConverter.ToUInt16(bytes, 12));
        }
        finally
        {
            if (buffer != 0) VirtualFreeEx(process, buffer, 0, 0x8000);
            CloseHandle(process);
        }
    }

    static void Key(nint hwnd, int key)
    {
        Message(hwnd, 0x100, key, 0);
        Message(hwnd, 0x101, key, 0);
    }

    public static void SetPostDate(nint hwnd, DateTime value)
    {
        nint calendar = Message(hwnd, 0x1008, 0, 0);
        if (calendar == 0)
        {
            if (!GetClientRect(hwnd, out RECT rect)) throw new Win32Exception();
            int height = rect.Bottom - rect.Top;
            int point = (height / 2 << 16) | (rect.Right - Math.Max(5, height / 2));
            Message(hwnd, 0x201, 1, point);
            Message(hwnd, 0x202, 0, point);
            for (int attempt = 0; attempt < 20 && calendar == 0; attempt++)
            {
                Thread.Sleep(100);
                calendar = Message(hwnd, 0x1008, 0, 0);
            }
        }
        if (calendar == 0)
            throw new InvalidOperationException("The post-date dropdown calendar did not open.");
        try
        {
            DateTime current = ReadDate(calendar, true);
            Key(calendar, 0x24);
            int months = (value.Year - current.Year) * 12 + value.Month - current.Month;
            for (int month = 0; month < Math.Abs(months); month++)
                Key(calendar, months > 0 ? 0x22 : 0x21);
            for (int day = 1; day < value.Day; day++) Key(calendar, 0x27);
            Key(calendar, 0x0d);
        }
        finally
        {
            if (Message(hwnd, 0x1008, 0, 0) != 0) Key(calendar, 0x1b);
        }
    }

    public static DateTime GetPostDate(nint hwnd) => ReadDate(hwnd, false);

    static IAccessible Accessible(nint hwnd)
    {
        Guid iid = new("618736E0-3C3D-11CF-810C-00AA00389B71");
        Marshal.ThrowExceptionForHR(AccessibleObjectFromWindow(hwnd, 0xfffffffc, ref iid, out var result));
        return result;
    }

    static bool FindCategory(IAccessible node, string name, int depth, out IAccessible parent, out int childId)
    {
        parent = null!;
        childId = 0;
        if (depth > 32) return false;
        int role = Convert.ToInt32(node.get_accRole(0));
        if (string.Equals(node.get_accName(0), name, StringComparison.Ordinal) && role is 36 or 44)
        {
            parent = node;
            return true;
        }
        object[] children = new object[node.accChildCount];
        Marshal.ThrowExceptionForHR(AccessibleChildren(node, 0, children.Length, children, out int obtained));
        for (int index = 0; index < obtained; index++)
            if (children[index] is IAccessible nested)
            {
                if (FindCategory(nested, name, depth + 1, out parent, out childId)) return true;
            }
            else if (children[index] is int id)
            {
                role = Convert.ToInt32(node.get_accRole(id));
                if (string.Equals(node.get_accName(id), name, StringComparison.Ordinal) && role is 36 or 44)
                {
                    parent = node;
                    childId = id;
                    return true;
                }
            }
        return false;
    }

    static (IAccessible Parent, int Id) CategoryItem(nint tree, string name)
    {
        if (!FindCategory(Accessible(tree), name, 0, out var parent, out int id))
            throw new InvalidOperationException($"The existing category was not found: {name}");
        return (parent, id);
    }

    public static bool CategorySelected(nint tree, string name)
    {
        var (parent, id) = CategoryItem(tree, name);
        return (Convert.ToInt32(parent.get_accState(id)) & 0x10) != 0;
    }

    public static void SelectCategory(nint tree, string name)
    {
        var (parent, id) = CategoryItem(tree, name);
        if ((Convert.ToInt32(parent.get_accState(id)) & 0x10) == 0)
        {
            parent.accSelect(2, id);
            Key(tree, 0x20);
            Thread.Sleep(150);
        }
        if (!CategorySelected(tree, name))
            throw new InvalidOperationException($"The category checkbox could not be verified: {name}");
    }
}
