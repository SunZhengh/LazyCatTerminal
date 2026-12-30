using System;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace BenchTerm {
public partial class Connection {
    public string wslDistro { get; set; }
    public string wslCwd { get; set; }

    internal void ValidateWsl() {
        wslDistro = (wslDistro ?? "").Trim();
        wslCwd = string.IsNullOrWhiteSpace(wslCwd) ? "" : wslCwd;
        if (wslDistro.Any(char.IsControl) || wslDistro.Length > 255)
            throw new ArgumentException(UiLang.T("WSL 发行版名称无效。", "Invalid WSL distribution name."));
        if (wslCwd.Any(char.IsControl) || wslCwd.Length > 4096 ||
            (wslCwd.Length > 0 && wslCwd != "~" && !wslCwd.StartsWith("/", StringComparison.Ordinal)))
            throw new ArgumentException(UiLang.T("请输入 Linux 绝对路径，例如 /home/user，或留空使用主目录。", "Enter an absolute Linux path such as /home/user, or leave it blank for the home directory."));
    }
}

internal static class Wsl {
    internal static string ExePath() {
        var exe = Path.Combine(Environment.SystemDirectory, "wsl.exe");
        if (!File.Exists(exe))
            throw new FileNotFoundException(UiLang.T("未找到 wsl.exe。请先安装 WSL 和 Linux 发行版。", "wsl.exe was not found. Install WSL and a Linux distribution first."));
        return exe;
    }

    internal static string Arguments(Connection config) {
        string directory = string.IsNullOrEmpty(config.wslCwd) ? "~" : config.wslCwd;
        string arguments = "--cd " + QuoteArgument(directory);
        return string.IsNullOrEmpty(config.wslDistro) ? arguments :
            "--distribution " + QuoteArgument(config.wslDistro) + " " + arguments;
    }

    // Quote only when needed. Some wsl.exe builds treat quotes around bare distro names as literal.
    static string QuoteArgument(string value) {
        if (value.Length > 0 && !value.Any(ch => char.IsWhiteSpace(ch) || ch == '"'))
            return value;
        var result = new StringBuilder().Append('"');
        int slashes = 0;
        foreach (char ch in value) {
            if (ch == '\\') {
                slashes++;
                continue;
            }
            if (ch == '"') result.Append('\\', slashes + 1);
            result.Append('\\', slashes).Append(ch);
            slashes = 0;
        }
        return result.Append('\\', slashes * 2).Append('"').ToString();
    }

    internal static string[] ListDistributions() {
        var start = new ProcessStartInfo(ExePath(), "--list --quiet") {
            UseShellExecute = false,
            CreateNoWindow = true,
            RedirectStandardOutput = true,
            RedirectStandardError = true
        };
        using (var stdout = new MemoryStream())
        using (var stderr = new MemoryStream())
        using (var process = Process.Start(start)) {
            var read = process.StandardOutput.BaseStream.CopyToAsync(stdout);
            var readError = process.StandardError.BaseStream.CopyToAsync(stderr);
            if (!process.WaitForExit(8000)) {
                try { process.Kill(); } catch (InvalidOperationException) {}
                throw new IOException(UiLang.T("读取 WSL 发行版超时。", "Listing WSL distributions timed out."));
            }
            if (!Task.WaitAll(new[] { read, readError }, 2000))
                throw new IOException(UiLang.T("读取 WSL 发行版超时。", "Listing WSL distributions timed out."));

            string output = DecodeOutput(stdout.ToArray());
            if (process.ExitCode != 0) {
                string error = DecodeOutput(stderr.ToArray()).Trim();
                if (error.Length == 0) error = output.Trim();
                if (error.Length > 600) error = error.Substring(0, 600);
                throw new IOException(UiLang.T("无法读取 WSL 发行版。", "Could not list WSL distributions.") +
                    (error.Length == 0 ? "" : "\n" + error));
            }
            return output.Split(new[] { '\r', '\n' }, StringSplitOptions.RemoveEmptyEntries)
                .Select(name => name.Trim()).Where(name => name.Length > 0)
                .Distinct(StringComparer.OrdinalIgnoreCase).ToArray();
        }
    }

    internal static string DecodeOutput(byte[] bytes) {
        // wsl.exe writes UTF-16LE to redirected handles on many Windows builds.
        bool utf16 = (bytes.Length >= 2 && bytes[0] == 255 && bytes[1] == 254) ||
            Array.IndexOf(bytes, (byte)0) >= 0;
        return (utf16 ? Encoding.Unicode : Encoding.UTF8).GetString(bytes).TrimStart('\uFEFF').TrimEnd('\0');
    }
}

internal partial class MainWindow {
    bool listingWsl;

    async void RefreshWslDistributions() {
        if (listingWsl) return;
        listingWsl = true;
        try {
            var items = await Task.Run(() => Wsl.ListDistributions());
            Send(new { type = "wslDistributions", items, warning = "" });
        } catch (Exception ex) {
            Diagnostics.Error("wsl.list.failed", ex);
            Send(new { type = "wslDistributions", items = new string[0], warning = ex.Message });
        } finally {
            listingWsl = false;
        }
    }
}
}
