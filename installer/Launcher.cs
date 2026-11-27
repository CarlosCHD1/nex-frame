using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Net;
using System.Threading;
using System.Windows.Forms;

static class Program
{
    static string appDir;
    static Process server;
    static bool startedByUs;
    static NotifyIcon tray;
    static Mutex mutex;
    static System.Windows.Forms.Timer watchdog;
    static bool startingServer;
    static bool startFailureShown;
    static readonly object logLock = new object();

    [STAThread]
    static void Main()
    {
        bool created;
        mutex = new Mutex(true, "NexFrameTray", out created);
        if (!created)
        {
            for (int i = 0; i < 40; i++)
            {
                int p = FindPort();
                if (p > 0) { OpenBrowser(p); break; }
                Thread.Sleep(250);
            }
            return;
        }

        appDir = AppDomain.CurrentDomain.BaseDirectory;
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        CreateTray();
        int port = EnsureServer();
        if (port > 0) OpenBrowser(port);
        StartWatchdog();
        Application.Run();
    }

    static void StartWatchdog()
    {
        watchdog = new System.Windows.Forms.Timer();
        watchdog.Interval = 5000;
        watchdog.Tick += delegate { EnsureRunningQuiet(); };
        watchdog.Start();
    }

    static void EnsureRunningQuiet()
    {
        if (startingServer || startFailureShown) return;
        if (FindPort() > 0) return;

        startingServer = true;
        try
        {
            StartServer();
            for (int i = 0; i < 60; i++)
            {
                Thread.Sleep(250);
                if (FindPort() > 0) return;
            }
        }
        finally
        {
            startingServer = false;
        }
    }

    static void CreateTray()
    {
        tray = new NotifyIcon();
        try { tray.Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath); }
        catch { tray.Icon = SystemIcons.Application; }
        tray.Text = "Nex-Frame";
        tray.Visible = true;

        ContextMenuStrip menu = new ContextMenuStrip();
        ToolStripMenuItem abrir = new ToolStripMenuItem("Abrir Nex-Frame");
        abrir.Click += delegate { OpenOrStart(); };
        ToolStripMenuItem pasta = new ToolStripMenuItem("Abrir pasta de exportações");
        pasta.Click += delegate { OpenExports(); };
        ToolStripMenuItem sair = new ToolStripMenuItem("Sair");
        sair.Click += delegate { StopAndExit(); };
        menu.Items.Add(abrir);
        menu.Items.Add(pasta);
        menu.Items.Add(new ToolStripSeparator());
        menu.Items.Add(sair);
        tray.ContextMenuStrip = menu;
        tray.DoubleClick += delegate { OpenOrStart(); };
        Application.ApplicationExit += delegate { StopServer(); };
    }

    static int EnsureServer()
    {
        int port = FindPort();
        if (port > 0) return port;

        StartServer();
        for (int i = 0; i < 80; i++)
        {
            Thread.Sleep(250);
            port = FindPort();
            if (port > 0) return port;
        }

        MessageBox.Show(
            "Não consegui iniciar o Nex-Frame.\n\nDetalhes em:\n" + Path.Combine(appDir, "nex-frame.log"),
            "Nex-Frame",
            MessageBoxButtons.OK,
            MessageBoxIcon.Error);
        return 0;
    }

    static void StartServer()
    {
        if (startedByUs && server != null && !server.HasExited) return;

        string node = @"C:\Program Files\nodejs\node.exe";
        if (!File.Exists(node)) node = Path.Combine(appDir, "runtime\\node.exe");
        if (!File.Exists(node)) node = "node.exe";

        ProcessStartInfo psi = new ProcessStartInfo();
        psi.FileName = node;
        psi.Arguments = "server.mjs --no-open";
        psi.WorkingDirectory = appDir;
        psi.CreateNoWindow = true;
        psi.UseShellExecute = false;
        psi.RedirectStandardOutput = true;
        psi.RedirectStandardError = true;

        try
        {
            server = new Process();
            server.StartInfo = psi;
            server.OutputDataReceived += delegate(object s, DataReceivedEventArgs e) { if (e.Data != null) Log(e.Data); };
            server.ErrorDataReceived += delegate(object s, DataReceivedEventArgs e) { if (e.Data != null) Log("ERRO: " + e.Data); };
            server.Start();
            server.BeginOutputReadLine();
            server.BeginErrorReadLine();
            try
            {
                File.WriteAllText(Path.Combine(appDir, "nex-frame.pid"), server.Id.ToString());
            }
            catch { }
            startedByUs = true;
            startFailureShown = false;
            Log("Servidor iniciado (" + node + ").");
        }
        catch (Exception ex)
        {
            Log("Falha ao iniciar: " + ex.Message);
            if (!startFailureShown)
            {
                startFailureShown = true;
                MessageBox.Show(
                    "Não consegui encontrar o Node.js do Nex-Frame.\n\n" + ex.Message,
                    "Nex-Frame",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error);
            }
        }
    }

    static int FindPort()
    {
        for (int port = 4317; port <= 4325; port++)
        {
            try
            {
                HttpWebRequest request = (HttpWebRequest)WebRequest.Create("http://127.0.0.1:" + port + "/api/ping");
                request.Timeout = 700;
                request.ReadWriteTimeout = 700;
                request.Proxy = null;
                using (HttpWebResponse response = (HttpWebResponse)request.GetResponse())
                {
                    if (response.StatusCode != HttpStatusCode.OK) continue;
                    using (StreamReader reader = new StreamReader(response.GetResponseStream()))
                    {
                        string body = reader.ReadToEnd();
                        if (body.IndexOf("Nex-Frame", StringComparison.OrdinalIgnoreCase) >= 0) return port;
                    }
                }
            }
            catch { }
        }
        return 0;
    }

    static void OpenBrowser(int port)
    {
        try { Process.Start("http://127.0.0.1:" + port + "/"); }
        catch (Exception ex) { Log("Falha ao abrir o navegador: " + ex.Message); }
    }

    static void OpenOrStart()
    {
        int port = FindPort();
        if (port <= 0) port = EnsureServer();
        if (port > 0) OpenBrowser(port);
    }

    static void OpenExports()
    {
        try
        {
            string dir = Path.Combine(appDir, "exports");
            if (!Directory.Exists(dir)) Directory.CreateDirectory(dir);
            Process.Start(dir);
        }
        catch (Exception ex) { Log("Falha ao abrir exports: " + ex.Message); }
    }

    static void StopServer()
    {
        if (!startedByUs || server == null) return;
        try
        {
            if (!server.HasExited)
            {
                server.Kill();
                server.WaitForExit(3000);
            }
        }
        catch { }
        try
        {
            File.Delete(Path.Combine(appDir, "nex-frame.pid"));
        }
        catch { }
        server = null;
        startedByUs = false;
    }

    static void StopAndExit()
    {
        if (watchdog != null)
        {
            watchdog.Stop();
            watchdog.Dispose();
            watchdog = null;
        }
        StopServer();
        if (tray != null)
        {
            tray.Visible = false;
            tray.Dispose();
            tray = null;
        }
        Application.Exit();
    }

    static void Log(string line)
    {
        try
        {
            lock (logLock)
            {
                File.AppendAllText(
                    Path.Combine(appDir, "nex-frame.log"),
                    DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss") + "  " + line + Environment.NewLine);
            }
        }
        catch { }
    }
}
