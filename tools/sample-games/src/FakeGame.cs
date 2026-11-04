// "Game" giả để test launcher: mở cửa sổ hiển thị tên game, phiên bản (đọc từ game-info.txt
// cạnh file exe) và các tham số launcher truyền vào, đặc biệt là --oro-token=...
// Biên dịch bằng csc.exe có sẵn trên Windows (.NET Framework 4, cú pháp C# 5).
using System;
using System.Collections.Generic;
using System.Drawing;
using System.IO;
using System.Windows.Forms;

static class FakeGame
{
    [STAThread]
    static void Main(string[] args)
    {
        string dir = AppDomain.CurrentDomain.BaseDirectory;
        var info = new Dictionary<string, string>();
        string infoPath = Path.Combine(dir, "game-info.txt");
        if (File.Exists(infoPath))
        {
            foreach (string line in File.ReadAllLines(infoPath))
            {
                int eq = line.IndexOf('=');
                if (eq > 0) info[line.Substring(0, eq).Trim()] = line.Substring(eq + 1).Trim();
            }
        }

        string title = info.ContainsKey("title") ? info["title"] : "Fake Game";
        string version = info.ContainsKey("version") ? info["version"] : "?";
        string accent = info.ContainsKey("accent") ? info["accent"] : "#ff5a36";

        string token = null;
        foreach (string a in args)
        {
            if (a.StartsWith("--oro-token=")) token = a.Substring("--oro-token=".Length);
        }

        // Ghi lại lần chạy để test tự động có thể kiểm tra token đã được truyền đúng.
        try
        {
            File.AppendAllText(Path.Combine(dir, "launch-log.txt"),
                string.Format("{0:o}\tversion={1}\ttoken={2}\targs={3}{4}",
                    DateTime.Now, version, token ?? "(none)", string.Join(" ", args), Environment.NewLine));
        }
        catch (Exception) { }

        if (Array.IndexOf(args, "--headless") >= 0) return;

        Application.EnableVisualStyles();
        var form = new Form
        {
            Text = title + " " + version,
            Width = 720,
            Height = 420,
            StartPosition = FormStartPosition.CenterScreen,
            BackColor = Color.FromArgb(16, 18, 26),
            ForeColor = Color.White,
            FormBorderStyle = FormBorderStyle.FixedSingle,
            MaximizeBox = false
        };

        var bar = new Panel { Dock = DockStyle.Top, Height = 8, BackColor = ColorTranslator.FromHtml(accent) };
        var heading = new Label
        {
            Text = title,
            Font = new Font("Segoe UI", 32, FontStyle.Bold),
            AutoSize = true,
            Location = new Point(40, 50)
        };
        var sub = new Label
        {
            Text = "Phiên bản " + version + "  ·  game mẫu để test Orostride Launcher",
            Font = new Font("Segoe UI", 12),
            ForeColor = Color.FromArgb(160, 168, 190),
            AutoSize = true,
            Location = new Point(44, 120)
        };
        var tokenLabel = new Label
        {
            Text = token != null ? "Token từ launcher: " + token : "Không nhận được token (game được mở trực tiếp, không qua launcher)",
            Font = new Font("Consolas", 11),
            ForeColor = token != null ? Color.FromArgb(110, 231, 160) : Color.FromArgb(250, 160, 90),
            AutoSize = false,
            Width = 640,
            Height = 60,
            Location = new Point(44, 180)
        };
        var argsLabel = new Label
        {
            Text = "Tham số: " + (args.Length > 0 ? string.Join(" ", args) : "(không có)"),
            Font = new Font("Consolas", 9),
            ForeColor = Color.FromArgb(120, 128, 150),
            AutoSize = false,
            Width = 640,
            Height = 60,
            Location = new Point(44, 250)
        };

        form.Controls.Add(bar);
        form.Controls.Add(heading);
        form.Controls.Add(sub);
        form.Controls.Add(tokenLabel);
        form.Controls.Add(argsLabel);
        Application.Run(form);
    }
}
