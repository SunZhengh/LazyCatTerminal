using System;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading.Tasks;

namespace BenchTerm {
internal sealed class PowerShellDirectory : IDisposable {
    readonly string record;

    internal PowerShellDirectory(string sessionId) {
        record = Path.Combine(Path.GetTempPath(), "LazyCatTerminal-" + sessionId + ".cwd");
    }

    internal static string EncodeCommand(string script) {
        return Convert.ToBase64String(Encoding.Unicode.GetBytes(script));
    }

    internal string ReporterScript() {
        string literal = "'" + record.Replace("'", "''") + "'";
        return @"
$global:__LazyCatLastDirectory = $null
function global:__LazyCatReportDirectory {
    try {
        $location = $ExecutionContext.SessionState.Path.CurrentLocation
        $directory = if ($location.Provider.Name -eq 'FileSystem') { $location.ProviderPath } else { '' }
        if ($directory -ceq $global:__LazyCatLastDirectory) { return }
        $record = " + literal + @"
        $temporary = $record + '.new'
        [IO.File]::WriteAllText($temporary, $directory, [Text.Encoding]::UTF8)
        if ([IO.File]::Exists($record)) {
            [IO.File]::Replace($temporary, $record, [System.Management.Automation.Language.NullString]::Value)
        } else {
            [IO.File]::Move($temporary, $record)
        }
        $global:__LazyCatLastDirectory = $directory
    } catch {}
}
";
    }

    internal string PtyArguments() {
        string script = ReporterScript() + @"
__LazyCatReportDirectory
try {
    $global:__LazyCatOriginalPrompt = $function:prompt
    function global:prompt {
        & $global:__LazyCatOriginalPrompt
        __LazyCatReportDirectory
    }
} catch {}
";
        return "-NoLogo -NoExit -EncodedCommand " + EncodeCommand(script);
    }

    internal string Read() {
        try {
            string value;
            using (var file = new FileStream(record, FileMode.Open, FileAccess.Read, FileShare.Read | FileShare.Delete)) {
                if (file.Length > 131072) return null;
                using (var reader = new StreamReader(file, Encoding.UTF8)) value = reader.ReadToEnd();
            }
            return !value.Any(char.IsControl) && Regex.IsMatch(value, @"^(?:[A-Za-z]:[\\/]|\\\\)") ? value : null;
        } catch (IOException) { return null; }
        catch (UnauthorizedAccessException) { return null; }
    }

    public void Dispose() {
        DeleteRecord(record);
        DeleteRecord(record + ".new");
    }

    static void DeleteRecord(string path) {
        try { File.Delete(path); }
        catch (IOException) {}
        catch (UnauthorizedAccessException) {}
    }
}

internal sealed partial class Session {
    readonly PowerShellDirectory shellDirectory;

    internal bool HasLivePowerShell {
        get { return shellDirectory != null && online && !stopping; }
    }

    internal string CurrentPowerShellDirectory() {
        return HasLivePowerShell ? shellDirectory.Read() : null;
    }
}

internal partial class MainWindow {
    internal Action<string> OpenDirectory = path => {
        using (var process = Process.Start(new ProcessStartInfo(path) { UseShellExecute = true, Verb = "open" })) {}
    };

    async void BrowsePowerShellDirectory(string id, Session session) {
        if (session == null || !session.HasLivePowerShell) return;
        try {
            string path = await Task.Run(() => {
                string directory = session.CurrentPowerShellDirectory();
                if (directory == null)
                    throw new IOException(UiLang.T("当前 PowerShell 位置没有可打开的文件夹。", "The current PowerShell location has no folder to open."));
                if (!Directory.Exists(directory))
                    throw new DirectoryNotFoundException(UiLang.T("当前目录不存在或无法访问。", "The current folder does not exist or is inaccessible."));
                return directory;
            });
            Session current;
            if (!quitting && sessions.TryGetValue(id, out current) && current == session && session.HasLivePowerShell)
                OpenDirectory(path);
        } catch (Exception ex) {
            Diagnostics.Error("powershell.directory.open.failed", ex);
            Send(new { type = "toast", text = ex.Message });
        }
    }
}
}
