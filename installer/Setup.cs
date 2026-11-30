using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Reflection;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Win32;

static class Program
{
    const string AppVersion = "1.0.0";
    static string installDir = Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
        "Programs",
        "Nex-Frame");
    static string oldExports = Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments),
        "Nex-Curador",
        "framefix",
        "exports");

    [STAThread]
    static void Main()
    {
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);

        bool silent = false;
        foreach (string arg in Environment.GetCommandLineArgs())
        {
            if (string.Equals(arg, "/silent", StringComparison.OrdinalIgnoreCase)) silent = true;
            if (arg.StartsWith("/dir:", StringComparison.OrdinalIgnoreCase))
            {
                installDir = arg.Substring(5).Trim('"').TrimEnd('\\');
            }
        }

        if (silent)
        {
            try
            {
                InstallCore(true, false, true);
                Environment.Exit(0);
            }
            catch (Exception ex)
            {
                WriteError(ex);
                Environment.Exit(1);
            }
        }

        Application.Run(new SetupForm());
    }

    public static string InstallDir { get { return installDir; } }
    public static string OldExports { get { return oldExports; } }
    public static string Version { get { return AppVersion; } }
    public static string PayloadDir
    {
        get { return Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "payload"); }
    }

    public static void InstallCore(bool desktopShortcut, bool openAfter, bool importOld)
    {
        StopApp();

        if (!Directory.Exists(PayloadDir))
        {
            throw new Exception("A pasta payload não foi encontrada ao lado do Setup.exe.\n\nExtraia o pacote completo antes de instalar.");
        }

        Directory.CreateDirectory(installDir);
        Directory.CreateDirectory(Path.Combine(installDir, "exports"));
        CopyDirectory(PayloadDir, installDir);

        if (importOld && Directory.Exists(oldExports))
        {
            CopyDirectory(oldExports, Path.Combine(installDir, "exports"));
        }

        string exe = Path.Combine(installDir, "Nex-Frame.exe");
        string node = @"C:\Program Files\nodejs\node.exe";
        if (!File.Exists(node)) node = Path.Combine(installDir, "runtime\\node.exe");
        string startScript = Path.Combine(installDir, "start.mjs");
        string stopScript = Path.Combine(installDir, "stop.mjs");
        string iconFile = Path.Combine(installDir, "icon.ico");
        bool useNode = File.Exists(node) && File.Exists(startScript);
        string target = useNode ? node : exe;
        string arguments = useNode ? "\"" + startScript + "\"" : "";
        string iconLocation = useNode && File.Exists(iconFile) ? iconFile : exe + ",0";

        if (desktopShortcut)
        {
            CreateShortcut(
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), "Nex-Frame.lnk"),
                target,
                arguments,
                installDir,
                iconLocation);
        }
        CreateShortcut(
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs), "Nex-Frame.lnk"),
            target,
            arguments,
            installDir,
            iconLocation);
        CreateShortcut(Path.Combine(installDir, "Nex-Frame.lnk"), target, arguments, installDir, iconLocation);
        if (useNode)
        {
            CreateShortcut(
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs), "Parar Nex-Frame.lnk"),
                node,
                "\"" + stopScript + "\"",
                installDir,
                iconLocation);
        }
        WriteUninstall(iconLocation);

        if (openAfter)
        {
            if (useNode)
            {
                ProcessStartInfo psi = new ProcessStartInfo();
                psi.FileName = node;
                psi.Arguments = "\"" + startScript + "\"";
                psi.WorkingDirectory = installDir;
                psi.UseShellExecute = true;
                Process.Start(psi);
            }
            else
            {
                Process.Start(exe);
            }
        }
    }

    public static void WriteError(Exception ex)
    {
        string text = DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss") + Environment.NewLine + ex.ToString();
        try { File.WriteAllText(Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "setup-error.txt"), text); }
        catch { }
        try { File.WriteAllText(Path.Combine(Path.GetTempPath(), "nexframe-setup-error.txt"), text); }
        catch { }
    }

    static void StopApp()
    {
        try
        {
            foreach (Process process in Process.GetProcessesByName("Nex-Frame"))
            {
                try { process.Kill(); process.WaitForExit(2000); }
                catch { }
            }
        }
        catch { }

        try
        {
            string pidFile = Path.Combine(installDir, "nex-frame.pid");
            if (File.Exists(pidFile))
            {
                int pid;
                if (int.TryParse(File.ReadAllText(pidFile).Trim(), out pid))
                {
                    try
                    {
                        Process process = Process.GetProcessById(pid);
                        process.Kill();
                        process.WaitForExit(3000);
                    }
                    catch { }
                }
                File.Delete(pidFile);
            }
        }
        catch { }
        try
        {
            string stopScript = Path.Combine(installDir, "stop.mjs");
            string node = Path.Combine(installDir, "runtime\\node.exe");
            if (File.Exists(stopScript) && File.Exists(node))
            {
                ProcessStartInfo psi = new ProcessStartInfo();
                psi.FileName = node;
                psi.Arguments = "\"" + stopScript + "\"";
                psi.WorkingDirectory = installDir;
                psi.CreateNoWindow = true;
                psi.UseShellExecute = false;
                Process stop = Process.Start(psi);
                if (stop != null) stop.WaitForExit(4000);
            }
        }
        catch { }
    }

    static void CopyDirectory(string source, string target)
    {
        Directory.CreateDirectory(target);
        foreach (string dir in Directory.GetDirectories(source, "*", SearchOption.AllDirectories))
        {
            Directory.CreateDirectory(dir.Replace(source, target));
        }
        foreach (string file in Directory.GetFiles(source, "*", SearchOption.AllDirectories))
        {
            File.Copy(file, file.Replace(source, target), true);
        }
    }

    static void CreateShortcut(string shortcutPath, string target, string arguments, string workingDir, string iconLocation)
    {
        try
        {
            Type shellType = Type.GetTypeFromProgID("WScript.Shell");
            if (shellType == null) return;
            object shell = Activator.CreateInstance(shellType);
            object shortcut = shellType.InvokeMember(
                "CreateShortcut",
                BindingFlags.InvokeMethod,
                null,
                shell,
                new object[] { shortcutPath });
            Type shortcutType = shortcut.GetType();
            shortcutType.InvokeMember("TargetPath", BindingFlags.SetProperty, null, shortcut, new object[] { target });
            if (!string.IsNullOrEmpty(arguments))
            {
                shortcutType.InvokeMember("Arguments", BindingFlags.SetProperty, null, shortcut, new object[] { arguments });
            }
            shortcutType.InvokeMember("WorkingDirectory", BindingFlags.SetProperty, null, shortcut, new object[] { workingDir });
            shortcutType.InvokeMember("IconLocation", BindingFlags.SetProperty, null, shortcut, new object[] { iconLocation });
            shortcutType.InvokeMember("Description", BindingFlags.SetProperty, null, shortcut, new object[] { "Nex-Frame" });
            shortcutType.InvokeMember("Save", BindingFlags.InvokeMethod, null, shortcut, null);
        }
        catch { }
    }

    static void WriteUninstall(string iconLocation)
    {
        try
        {
            using (RegistryKey key = Registry.CurrentUser.CreateSubKey(
                @"Software\Microsoft\Windows\CurrentVersion\Uninstall\Nex-Frame"))
            {
                key.SetValue("DisplayName", "Nex-Frame");
                key.SetValue("DisplayVersion", AppVersion);
                key.SetValue("Publisher", "Nexbrand");
                key.SetValue("InstallLocation", installDir);
                key.SetValue("DisplayIcon", iconLocation);
                key.SetValue("UninstallString", "\"" + Path.Combine(installDir, "Desinstalar.exe") + "\"");
                key.SetValue("NoModify", 1, RegistryValueKind.DWord);
                key.SetValue("NoRepair", 1, RegistryValueKind.DWord);
            }
        }
        catch { }
    }
}

public class SetupForm : Form
{
    CheckBox desktop;
    CheckBox open;
    CheckBox import;
    Button install;
    Button cancel;
    ProgressBar progress;
    Label status;

    public SetupForm()
    {
        Text = "Nex-Frame — Instalação";
        ClientSize = new Size(520, 348);
        FormBorderStyle = FormBorderStyle.FixedDialog;
        MaximizeBox = false;
        MinimizeBox = false;
        StartPosition = FormStartPosition.CenterScreen;
        Font = new Font("Segoe UI", 9);
        try { Icon = System.Drawing.Icon.ExtractAssociatedIcon(Application.ExecutablePath); }
        catch { }

        Label title = new Label();
        title.Text = "Nex-Frame";
        title.Font = new Font("Segoe UI", 20, FontStyle.Bold);
        title.Location = new Point(24, 20);
        title.AutoSize = true;

        Label subtitle = new Label();
        subtitle.Text = "Feedback visual para vídeos com IA";
        subtitle.ForeColor = Color.FromArgb(110, 100, 90);
        subtitle.Location = new Point(27, 62);
        subtitle.AutoSize = true;

        Label destination = new Label();
        destination.Text = "Instalar para este usuário em:";
        destination.Location = new Point(27, 104);
        destination.AutoSize = true;

        Label path = new Label();
        path.Text = Program.InstallDir;
        path.ForeColor = Color.FromArgb(80, 70, 60);
        path.Location = new Point(27, 124);
        path.AutoSize = false;
        path.Width = 460;
        path.Height = 18;
        path.AutoEllipsis = true;

        desktop = new CheckBox();
        desktop.Text = "Criar atalho na área de trabalho";
        desktop.Checked = true;
        desktop.Location = new Point(27, 158);
        desktop.AutoSize = true;

        open = new CheckBox();
        open.Text = "Abrir o Nex-Frame ao concluir";
        open.Checked = true;
        open.Location = new Point(27, 184);
        open.AutoSize = true;

        bool hasOldExports = Directory.Exists(Program.OldExports);
        import = new CheckBox();
        import.Text = "Importar exportações da versão anterior";
        import.Checked = hasOldExports;
        import.Visible = hasOldExports;
        import.Location = new Point(27, 210);
        import.AutoSize = true;

        progress = new ProgressBar();
        progress.Style = ProgressBarStyle.Marquee;
        progress.Visible = false;
        progress.Location = new Point(27, 248);
        progress.Width = 466;
        progress.Height = 10;

        status = new Label();
        status.Text = "";
        status.Location = new Point(27, 264);
        status.AutoSize = true;

        install = new Button();
        install.Text = "Instalar";
        install.Location = new Point(294, 298);
        install.Width = 104;
        install.Height = 32;
        install.Click += InstallClick;

        cancel = new Button();
        cancel.Text = "Cancelar";
        cancel.Location = new Point(406, 298);
        cancel.Width = 90;
        cancel.Height = 32;
        cancel.Click += delegate { Close(); };

        Controls.Add(title);
        Controls.Add(subtitle);
        Controls.Add(destination);
        Controls.Add(path);
        Controls.Add(desktop);
        Controls.Add(open);
        Controls.Add(import);
        Controls.Add(progress);
        Controls.Add(status);
        Controls.Add(install);
        Controls.Add(cancel);

        AcceptButton = install;
        CancelButton = cancel;
    }

    void InstallClick(object sender, EventArgs e)
    {
        install.Enabled = false;
        cancel.Enabled = false;
        desktop.Enabled = false;
        open.Enabled = false;
        import.Enabled = false;
        progress.Visible = true;
        status.Text = "Instalando...";

        bool createDesktop = desktop.Checked;
        bool openAfter = open.Checked;
        bool importOld = import.Checked;

        Thread thread = new Thread(delegate()
        {
            try
            {
                Program.InstallCore(createDesktop, openAfter, importOld);
                BeginInvoke((MethodInvoker)delegate
                {
                    progress.Visible = false;
                    status.Text = "Instalação concluída.";
                    MessageBox.Show(
                        "Nex-Frame instalado com sucesso.\n\nUse o atalho Nex-Frame na área de trabalho.",
                        "Nex-Frame",
                        MessageBoxButtons.OK,
                        MessageBoxIcon.Information);
                    Close();
                });
            }
            catch (Exception ex)
            {
                Program.WriteError(ex);
                BeginInvoke((MethodInvoker)delegate
                {
                    progress.Visible = false;
                    status.Text = "Falhou.";
                    MessageBox.Show(
                        "Não foi possível instalar:\n\n" + ex.Message,
                        "Nex-Frame",
                        MessageBoxButtons.OK,
                        MessageBoxIcon.Error);
                    install.Enabled = true;
                    cancel.Enabled = true;
                });
            }
        });
        thread.IsBackground = true;
        thread.Start();
    }
}
