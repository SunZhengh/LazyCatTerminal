using System;
using System.Diagnostics;
using System.Globalization;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Security.Cryptography;
using System.Windows.Forms;

namespace BenchTerm {
    internal static class PortableLauncher {
        const string PayloadName = "LazyCatTerminal.Payload.zip";

        [STAThread]
        static void Main() {
            try {
                string package = PreparePackage();
                using (var process = Process.Start(new ProcessStartInfo(Path.Combine(package, "LazyCatTerminal.exe")) {
                    UseShellExecute = false,
                    WorkingDirectory = Environment.CurrentDirectory
                })) { }
            } catch (Exception error) {
                MessageBox.Show("无法启动 LazyCatTerminal。\nCould not start LazyCatTerminal.\n\n" + error.Message,
                    "LazyCatTerminal", MessageBoxButtons.OK, MessageBoxIcon.Error);
            }
        }

        static string PreparePackage() {
            using (var payload = Assembly.GetExecutingAssembly().GetManifestResourceStream(PayloadName)) {
                if (payload == null) throw new InvalidDataException("Missing LazyCatTerminal package.");
                string key;
                using (var sha = SHA256.Create()) {
                    key = BitConverter.ToString(sha.ComputeHash(payload)).Replace("-", "").ToLowerInvariant();
                }
                payload.Position = 0;
                string root = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                    "BenchTerm", "Packages");
                using (var archive = new ZipArchive(payload, ZipArchiveMode.Read)) {
                    return Install(archive, root, key);
                }
            }
        }

        static string Install(ZipArchive archive, string root, string key) {
            Directory.CreateDirectory(root);
            string staging = null;
            try {
                // Publish a complete directory in one move. An alternate directory repairs an incomplete cache
                // while allowing any process that is still using the old directory to finish.
                for (int suffix = 0; ; suffix++) {
                    string name = suffix == 0 ? key : key + "-" + suffix.ToString(CultureInfo.InvariantCulture);
                    string package = Path.Combine(root, name);
                    if (Directory.Exists(package)) {
                        if (IsComplete(archive, package)) return package;
                        continue;
                    }

                    if (staging == null) {
                        staging = Path.Combine(root, "extract-" + Guid.NewGuid().ToString("N"));
                        archive.ExtractToDirectory(staging);
                    }
                    try {
                        Directory.Move(staging, package);
                        staging = null;
                        return package;
                    } catch (IOException) {
                        if (IsComplete(archive, package)) return package;
                        if (!Directory.Exists(package)) throw;
                    }
                }
            } finally {
                if (staging != null && Directory.Exists(staging)) {
                    try { Directory.Delete(staging, true); }
                    catch (IOException) { }
                    catch (UnauthorizedAccessException) { }
                }
            }
        }

        static bool IsComplete(ZipArchive archive, string directory) {
            if (!Directory.Exists(directory)) return false;
            foreach (var entry in archive.Entries) {
                if (entry.Name.Length == 0) continue;
                var file = new FileInfo(Path.Combine(directory, entry.FullName));
                if (!file.Exists || file.Length != entry.Length) return false;
            }
            return true;
        }
    }
}
