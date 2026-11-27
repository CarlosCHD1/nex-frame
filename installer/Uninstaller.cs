using System;
using System.Diagnostics;
using System.IO;
using System.Windows.Forms;
using Microsoft.Win32;

static class Program
{
    [STAThread]
    static void Main()
    {
        string dir = AppDomain.CurrentDomain.BaseDirectory.TrimEnd('\\');

        DialogResult answer = MessageBox.Show(
            "Desinstalar o Nex-Frame?\n\nAs exportações salvas na pasta do aplicativo serão apagadas.\nOs feedbacks salvos no navegador não são afetados.",
            "Desinstalar Nex-Frame",
            MessageBoxButtons.YesNo,
            MessageBoxIcon.Warning);
        if (answer != DialogResult.Yes) return;

        try
        {
            foreach (Process process in Process.GetProcessesByName("Nex-Frame"))
            {
                try { process.Kill(); process.WaitForExit(3000); }
                catch { }
            }
        }
        catch { }

        try
        {
            string nodePath = Path.Combine(dir, "runtime\\node.exe");
            foreach (Process process in Process.GetProcessesByName("node"))
            {
                try
                {
                    string path = process.MainModule.FileName;
                    if (string.Equals(path, nodePath, StringComparison.OrdinalIgnoreCase))
                    {
                        process.Kill();
                        process.WaitForExit(3000);
                    }
                }
                catch { }
            }
        }
        catch { }

        try
        {
            string stopScript = Path.Combine(dir, "stop.mjs");
            string nodePath = Path.Combine(dir, "runtime\\node.exe");
            if (File.Exists(stopScript) && File.Exists(nodePath))
            {
                ProcessStartInfo psi = new ProcessStartInfo();
                psi.FileName = nodePath;
                psi.Arguments = "\"" + stopScript + "\"";
                psi.WorkingDirectory = dir;
                psi.CreateNoWindow = true;
                psi.UseShellExecute = false;
                Process stop = Process.Start(psi);
                if (stop != null) stop.WaitForExit(4000);
            }
        }
        catch { }

        try
        {
            string desktop = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), "Nex-Frame.lnk");
            if (File.Exists(desktop)) File.Delete(desktop);
            string start = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs), "Nex-Frame.lnk");
            if (File.Exists(start)) File.Delete(start);
            string stopLink = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs), "Parar Nex-Frame.lnk");
            if (File.Exists(stopLink)) File.Delete(stopLink);
        }
        catch { }

        try
        {
            Registry.CurrentUser.DeleteSubKeyTree(@"Software\Microsoft\Windows\CurrentVersion\Uninstall\Nex-Frame", false);
        }
        catch { }

        try
        {
            ProcessStartInfo psi = new ProcessStartInfo("cmd.exe", "/c timeout /t 2 >nul & rmdir /s /q \"" + dir + "\"");
            psi.CreateNoWindow = true;
            psi.UseShellExecute = false;
            psi.WorkingDirectory = Path.GetTempPath();
            Process.Start(psi);
        }
        catch { }
    }
}
