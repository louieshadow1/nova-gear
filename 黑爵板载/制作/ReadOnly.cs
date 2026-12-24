// Double-click entry into the same local NOVA host. No HID API is called here.
using System;
using System.Diagnostics;
using System.IO;
using System.Net;
using System.Reflection;
using System.Security.Cryptography;
using System.Text.RegularExpressions;
using System.Windows.Forms;

internal static class ReadOnlyEntry {
    static string Hash(Stream stream) {
        using(var h=SHA256.Create()) return BitConverter.ToString(h.ComputeHash(stream)).Replace("-","").ToLowerInvariant();
    }
    static Stream Fetch(string url) {
        var r=(HttpWebRequest)WebRequest.Create(url);
        r.Proxy=null;r.AllowAutoRedirect=false;r.Timeout=10000;r.ReadWriteTimeout=10000;
        var response=(HttpWebResponse)r.GetResponse();
        if(response.StatusCode!=HttpStatusCode.OK){response.Close();throw new IOException("本地页面未就绪。");}
        return response.GetResponseStream();
    }
    [STAThread]
    static int Main(string[] args) {
        bool test=args.Length==1&&args[0]=="--verify";
        if(!test&&args.Length!=0)return 2;
        try {
            var exe=Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"NOVA-设备联动.exe");
            string[] expected;
            using(var s=new StreamReader(Assembly.GetExecutingAssembly().GetManifestResourceStream("target")))
                expected=s.ReadToEnd().Trim().Split(' ');
            using(var file=File.Open(exe,FileMode.Open,FileAccess.Read,FileShare.Read)){
                if(Hash(file)!=expected[0])throw new IOException("联动版已更新。请使用同一版的两个程序，或重新构建只读入口。");
                var start=new ProcessStartInfo(exe,"--aj159-readonly"){
                    UseShellExecute=false,RedirectStandardOutput=true,CreateNoWindow=true,
                    WorkingDirectory=AppDomain.CurrentDomain.BaseDirectory
                };
                using(var proc=Process.Start(start)) {
                    var line=proc.StandardOutput.ReadLineAsync();
                    if(!line.Wait(12000)||line.Result==null||
                       !Regex.IsMatch(line.Result,@"^http://127\.0\.0\.1:[1-9][0-9]{0,4}/[0-9a-f]{32}/$"))
                        throw new IOException("只读入口未就绪，请重新打开。");
                    string url=line.Result;
                    if(test){
                        try{
                            using(var page=Fetch(url))
                                if(Hash(page)!=expected[1])throw new IOException("页面指纹不符。");
                        }finally{
                            using(var end=Fetch(url+"end-test"))end.ReadByte();
                        }
                        if(!proc.WaitForExit(12000)||proc.ExitCode!=0)return 3;
                        Console.WriteLine("OK read-only host and HTML "+expected[1]);
                    }else Process.Start(new ProcessStartInfo(url+"#aj159-apex"){UseShellExecute=true});
                }
            }
            return 0;
        }catch(Exception ex){
            if(test)Console.Error.WriteLine(ex.Message);
            else MessageBox.Show(ex.Message,"NOVA · 黑爵只读",MessageBoxButtons.OK,MessageBoxIcon.Information);
            return 1;
        }
    }
}
