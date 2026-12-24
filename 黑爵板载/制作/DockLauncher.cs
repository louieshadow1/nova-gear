// The shortcut never initiates a hardware operation.
using System;
using System.Diagnostics;
using System.IO;
using System.Reflection;
using System.Security.Cryptography;
using System.Windows.Forms;
static class DockLauncher {
    [STAThread] static int Main(string[] args) {
        bool verify=args.Length==1&&args[0]=="--verify";
        if(args.Length>0&&!verify)return 2;
        try{
            string exe=Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"NOVA-设备联动.exe"),expected;
            using(var s=new StreamReader(Assembly.GetExecutingAssembly().GetManifestResourceStream("target")))
                expected=s.ReadToEnd().Trim().Split(' ')[0];
            using(var f=File.Open(exe,FileMode.Open,FileAccess.Read,FileShare.Read))
            using(var h=SHA256.Create()){
                if(BitConverter.ToString(h.ComputeHash(f)).Replace("-","").ToLowerInvariant()!=expected)throw new IOException();
                if(!verify)Process.Start(new ProcessStartInfo(exe,"--aj159"){UseShellExecute=false,WorkingDirectory=AppDomain.CurrentDomain.BaseDirectory});
            }
            return 0;
        }catch{
            if(!verify)MessageBox.Show("请把同一版本的 NOVA-黑爵彩屏.exe 和 NOVA-设备联动.exe 放在同一文件夹。","NOVA · 黑爵彩屏");
            return 1;
        }
    }
}
