using System;
using System.Diagnostics;
using System.IO;
using System.Net;
using System.Threading;
using System.Windows.Forms;

internal static class Launcher
{
    const string Address = "http://127.0.0.1:3000/";
    static bool Ready()
    {
        try
        {
            var request = (HttpWebRequest)WebRequest.Create(Address + "manifest.webmanifest");
            request.Timeout = 700;
            request.Proxy = null;
            request.AllowAutoRedirect = false;
            using (var response = request.GetResponse())
            using (var reader = new StreamReader(response.GetResponseStream()))
                return reader.ReadToEnd().Contains("Winter Arc");
        }
        catch (WebException) { return false; }
    }

    [STAThread]
    static void Main()
    {
        try
        {
            string root = AppDomain.CurrentDomain.BaseDirectory;
            string chrome = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), @"Google\Chrome\Application\chrome.exe");
            string edge = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86), @"Microsoft\Edge\Application\msedge.exe");
            string browser = File.Exists(chrome) ? chrome : edge;
            if (!File.Exists(browser)) throw new Exception("Install Chrome or Edge to open Winter Arc.");
            if (!Ready())
            {
                var info = new ProcessStartInfo("node.exe", "--env-file-if-exists=.env server.js");
                info.WorkingDirectory = root;
                info.UseShellExecute = false;
                info.CreateNoWindow = true;
                info.EnvironmentVariables["HOST"] = "127.0.0.1";
                info.EnvironmentVariables["PORT"] = "3000";
                using (var server = Process.Start(info))
                {
                    for (int i = 0; i < 40 && !Ready() && !server.HasExited; i++)
                        Thread.Sleep(200);
                }
                if (!Ready()) throw new Exception("Could not start the local app. Check that port 3000 is available.");
            }
            Process.Start(browser, "--app=" + Address + " --window-size=1220,850");
        }
        catch (Exception error)
        {
            MessageBox.Show(error.Message, "Winter Arc", MessageBoxButtons.OK, MessageBoxIcon.Error);
        }
    }
}
