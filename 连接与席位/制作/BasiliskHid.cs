// NOVA native transport for the original RZ01-03150 only. See Basilisk-NOTICE.txt.
// No hooks, PnP changes, firmware, pairing, driver installation or background HID polling.
using System;
using System.Collections.Generic;
using System.Linq;
using System.IO;
using System.Runtime.InteropServices;
using System.Threading;
using Microsoft.Win32.SafeHandles;

namespace Nova {
internal static class BasiliskHid {
    [StructLayout(LayoutKind.Sequential)]
    struct HidAttributes { public int Size; public ushort Vendor, Product, Version; }
    [DllImport("hid.dll")] static extern void HidD_GetHidGuid(out Guid guid);
    [DllImport("cfgmgr32.dll",CharSet=CharSet.Unicode)] static extern int CM_Get_Device_Interface_List_SizeW(out uint length,ref Guid cls,string id,uint flags);
    [DllImport("cfgmgr32.dll",CharSet=CharSet.Unicode)] static extern int CM_Get_Device_Interface_ListW(ref Guid cls,string id,[Out] char[] list,uint length,uint flags);
    [DllImport("kernel32.dll",CharSet=CharSet.Unicode,SetLastError=true)] static extern SafeFileHandle CreateFileW(string path,uint access,uint share,IntPtr sa,uint how,uint flags,IntPtr template);
    [DllImport("hid.dll")] static extern bool HidD_GetAttributes(SafeFileHandle h,ref HidAttributes data);
    [DllImport("hid.dll")] static extern bool HidD_GetPreparsedData(SafeFileHandle h,out IntPtr p);
    [DllImport("hid.dll")] static extern bool HidD_FreePreparsedData(IntPtr p);
    [DllImport("hid.dll")] static extern int HidP_GetCaps(IntPtr p,[Out] ushort[] caps);
    [DllImport("hid.dll")] static extern bool HidD_GetFeature(SafeFileHandle h,[In,Out] byte[] data,int size);
    [DllImport("hid.dll")] static extern bool HidD_SetFeature(SafeFileHandle h,[In] byte[] data,int size);
    // Read Windows' cached Bluetooth battery property only on this mouse's PnP chain.
    // No pairing request, BLE scanning or feature report to a Bluetooth endpoint.
    [StructLayout(LayoutKind.Sequential)]
    struct PropertyKey { public Guid Format; public uint Id; }
    [DllImport("cfgmgr32.dll",CharSet=CharSet.Unicode,ExactSpelling=true)]
    static extern int CM_Locate_DevNodeW(out uint deviceNode,string instanceId,uint flags);
    [DllImport("cfgmgr32.dll")]
    static extern int CM_Get_Parent(out uint parent,uint node,uint flags);
    [DllImport("cfgmgr32.dll",CharSet=CharSet.Unicode,ExactSpelling=true)]
    static extern int CM_Get_DevNode_PropertyW(uint node,ref PropertyKey key,out uint type,[Out] byte[] data,ref uint count,uint flags);
    internal static int BluetoothLevel(string instance){
        if(String.IsNullOrEmpty(instance))return -1;
        try{
            uint node;
            if(CM_Locate_DevNodeW(out node,instance,0)!=0)return -1;
            var battery=new PropertyKey{Format=new Guid("104EA319-6EE2-4701-BD47-8DDBF425BBE5"),Id=2};
            for(int i=0;i<5;i++){
                uint type,count=1,parent;
                var result=new byte[1];
                if(CM_Get_DevNode_PropertyW(node,ref battery,out type,result,ref count,0)==0
                    &&count==1&&type==3&&result[0]<=100)return result[0];
                if(CM_Get_Parent(out parent,node,0)!=0)break;
                node=parent;
            }
        }catch(EntryPointNotFoundException){}
        return -1;
    }

    static readonly object sync=new object();
    static SafeFileHandle device;
    static string lease;
    static string lastRead;
    static bool sawButton;
    internal static bool ActiveLease(string token){
        lock(sync)return device!=null&&!device.IsInvalid&&lease!=null&&token==lease&&sawButton;
    }
    static DateTime lastUse, lastWrite;
    static readonly int[] physical={1,2,3,4,5,9,10,11,96};
    // Secretarybird db.rs maps Bluetooth PID 0082 to dongle PID 0083.
    // Accept both BLE VID encodings for identification only. No BLE path is opened.
    internal static bool BluetoothId(string instance) {
        string path=instance.ToUpperInvariant();
        bool ble=path.Contains("BTH")||path.Contains("00001812-")||path.Contains("00001124-");
        return path.Contains("VID&00021532_PID&0082")||path.Contains("VID&00011532_PID&0082")
            ||path.Contains("VID_1532&PID_0082")||
            (ble&&(path.Contains("VID&00021532_PID&0083")||path.Contains("VID&00011532_PID&0083")
                 ||path.Contains("VID_1532&PID_0083")));
    }
    internal static bool Target(string path) {
        return path.StartsWith(@"\\?\hid#vid_1532&pid_0083&mi_",StringComparison.OrdinalIgnoreCase);
    }
    static string[] Paths() {
        Guid cls;
        HidD_GetHidGuid(out cls);
        for(int i=0;i<3;i++){
            uint length;
            if(CM_Get_Device_Interface_List_SizeW(out length,ref cls,null,0)!=0||length>1024*1024)break;
            var list=new char[length];
            if(CM_Get_Device_Interface_ListW(ref cls,null,list,length,0)==0)
                return new string(list).Split('\0').Where(Target).Distinct(StringComparer.OrdinalIgnoreCase).ToArray();
        }
        throw new IOException("无法枚举 HID 接口。");
    }
    static SafeFileHandle Open(string path,uint flags) {
        return CreateFileW(path,flags,3,IntPtr.Zero,3,0,IntPtr.Zero);
    }
    static int Usable(SafeFileHandle h) {
        if(h.IsInvalid)return 0;
        var attrs=new HidAttributes{Size=Marshal.SizeOf(typeof(HidAttributes))};
        if(!HidD_GetAttributes(h,ref attrs)||attrs.Vendor!=0x1532||attrs.Product!=0x0083)return 0;
        IntPtr p;
        if(!HidD_GetPreparsedData(h,out p))return 0;
        try {
            var cap=new ushort[32];
            if(HidP_GetCaps(p,cap)!=0x110000||cap[4]!=91)return 0;
            return cap[1]>=0xff00?2:1;
        } finally {HidD_FreePreparsedData(p);}
    }
    static string Start() {
        var paths=Paths();
        if(paths.Length==0)throw new IOException("未找到初代巴蛇 X 接收器。请插入原装接收器，拨到 2.4G 并唤醒鼠标。");
        var candidates=new Dictionary<string,int>();
        foreach(var path in paths)using(var h=Open(path,0)){
            int score=Usable(h);
            if(score>0)candidates[path]=score;
        }
        if(candidates.Count==0)throw new IOException("已发现接收器，找不到可用的 90 字节配置接口。请检查设备占用。");
        int best=candidates.Values.Max();
        string[] choices=candidates.Where(c=>c.Value==best).Select(c=>c.Key).ToArray();
        if(choices.Length!=1)throw new IOException("检测到多个配置接口。请仅保留一个初代巴蛇 X 接收器后重试。");
        var handle=Open(choices[0],0xc0000000);
        if(Usable(handle)==0){
            handle.Dispose();
            handle=Open(choices[0],0); // Shared device collections may permit feature reports only.
        }
        if(Usable(handle)==0){handle.Dispose();throw new IOException("无法打开配置接口，请检查雷云是否占用。");}
        device=handle;
        lease=Guid.NewGuid().ToString("N");
        lastUse=DateTime.UtcNow;
        return lease;
    }
    static void Release() {
        if(device!=null)device.Dispose();
        device=null;lease=null;lastRead=null;sawButton=false;lastWrite=DateTime.MinValue;
    }
    internal static void Expire(){
        if(!Monitor.TryEnter(sync))return;
        try{if(device!=null && (DateTime.UtcNow-lastUse).TotalMinutes>10)Release();}
        finally{Monitor.Exit(sync);}
    }
    internal static byte Crc(byte[] a){
        byte v=0; for(int i=2;i<88;i++)v^=a[i];return v;
    }
    static int Number(byte[] b,int i){return b[i]*256+b[i+1];}
    static bool Dpi(int v){return v>=100&&v<=16000&&v%50==0;}
    static bool Pad(byte[] r,int start){for(int i=start;i<88;i++)if(r[i]!=0)return false;return true;}
    static bool MouseAction(int x){return (x>=1&&x<=5)||x==9||x==10||x==104||x==105;}
    static bool KeyAction(int x,int y){return x<=15&&((y>=4&&y<=115&&y!=50&&y!=100&&y!=101&&y!=102&&y!=103)||(y>=224&&y<=231));}
    static bool Interval(int n){return n>=20&&n<=1000;}
    static bool Binding(byte[] q){
        int f=q[11],sz=q[12],x=q[13],y=q[14];
        if(sz>5||!Pad(q,13+sz))return false;
        switch(f){
            case 0:return sz==0;
            case 1:return sz==1&&MouseAction(x);
            case 2:return sz==2&&KeyAction(x,y);
            case 12:return sz==1&&x==1&&q[10]==0&&q[9]!=9&&q[9]!=10;
            case 13:return sz==4&&KeyAction(x,y)&&Interval(Number(q,15));
            case 14:return sz==3&&MouseAction(x)&&Interval(Number(q,14));
            case 6:return (sz==1&&(x==1||x==2||x==6||x==7))||(sz==5&&x==5&&Dpi(Number(q,14))&&Dpi(Number(q,16)));
            case 10:return sz==2&&x==0&&(y==205||y==181||y==182||y==183||y==226||y==233||y==234);
            case 11:return sz==1&&x==1;
            default:return false;
        }
    }
    // Both transports derive reports from typed settings. Independently enforce
    // command, bank, ranges, padding, checksum and read-before-write here.
    internal static bool Allowed(byte[] q){
        if(q==null||q.Length!=90||q[0]!=0||q[2]!=0||q[3]!=0||q[4]!=0||q[89]!=0||Crc(q)!=q[88])return false;
        if(q[1]!=255&&q[1]!=31&&q[1]!=63)return false;
        int id=(q[6]<<8)+q[7],sz=q[5],x=q[8];
        switch(id){
            case 0x0081:case 0x0780:case 0x0783:case 0x0581:return sz==2&&Pad(q,8);
            case 0x0082:return sz==22&&Pad(q,8);
            case 0x0085:case 0x0781:case 0x0584:case 0x0580:return sz==1&&Pad(q,8);
            case 0x0284:return sz==80&&Pad(q,8);
            case 0x0485:return sz==7&&Pad(q,8);
            case 0x0486:return sz==38&&x==1&&Pad(q,9);
            case 0x028c:case 0x020c:
                return (sz==10||sz==80)&&x==1&&physical.Contains((int)q[9])&&q[10]<=1
                    &&(id==0x028c?Pad(q,11):Binding(q));
            case 0x0005:return sz==1&&(x==1||x==2||x==8)&&Pad(q,9);
            case 0x0701:return sz==1&&x>=12&&x<=63&&Pad(q,9);
            case 0x0703:return sz==2&&Number(q,8)>=60&&Number(q,8)<=900&&Pad(q,10);
            case 0x0405:return sz==7&&x==1&&Dpi(Number(q,9))&&Dpi(Number(q,11))&&Pad(q,13);
            case 0x0406:
                if(sz!=38||x!=1||q[10]<1||q[10]>5||q[9]<1||q[9]>q[10])return false;
                for(int i=0;i<q[10];i++){
                    int n=11+i*7;
                    if(q[n]!=i||!Dpi(Number(q,n+1))||!Dpi(Number(q,n+3))||q[n+5]!=0||q[n+6]!=0)return false;
                }
                return Pad(q,11+7*q[10]);
            default:return false;
        }
    }
    internal static string Tag(byte[] q){
        return q[1]+"-"+q[6]+"-"+(q[7]&127)+"-"+q[5]+"-"+(q[6]==2?q[9]*2+q[10]:0);
    }
    internal static bool Match(byte[] q,byte[] r) {
        return r.Length==90&&r[1]==q[1]&&q[6]==r[6]&&q[7]==r[7]&&r[5]<=80&&Crc(r)==r[88]
            &&(r[0]!=2||q[6]!=2||(q[7]&127)!=12||(r[8]==1&&r[9]==q[9]&&r[10]<=1));
    }
    static string Transfer(byte[] q){
        if(q.Length==90&&q[7]<128&&Hardware.BasiliskBluetooth)throw new IOException("当前为蓝牙连接，写入已锁定。");
        if(!Allowed(q))throw new IOException("命令不在初代巴蛇 X 支持范围内。");
        var write=q[7]<128;
        if(write&&!Hardware.BasiliskEnumerationReady)throw new IOException("系统设备检测暂停，已锁定写入。请重新读取。");
        if(write&&lastRead!=Tag(q))throw new IOException("未读取同一设置，已拒绝写入。");
        lastRead=null;
        var tx=new byte[91];Buffer.BlockCopy(q,0,tx,1,90);
        if(write)lastWrite=DateTime.UtcNow;
        if(!HidD_SetFeature(device,tx,91))throw new IOException("发送失败，请检查接收器。");
        for(int i=0;i<(write?24:12);i++){
            Thread.Sleep(i<2?10:15);
            var rx=new byte[91];
            if(!HidD_GetFeature(device,rx,91))throw new IOException("接收器无响应，请唤醒鼠标。");
            var b=new byte[90];Buffer.BlockCopy(rx,1,b,0,90);
            if(rx[0]!=0||!Match(q,b)||b[0]<2)continue;
            if(b[0]==2&&!write){lastRead=Tag(q);if(q[6]==2&&q[7]==140)sawButton=true;}
            if(q[6]==0&&q[7]==0x82&&b[0]==2) {
                // Never send the raw serial to the page.
                var ser=b.Skip(8).Take(22).TakeWhile(c=>c>0).ToArray();
                Array.Clear(b,8,80);
                if(ser.Length>=5&&ser.Distinct().Count()>1){
                    using(var sha=System.Security.Cryptography.SHA256.Create()){
                        var hash=BitConverter.ToString(sha.ComputeHash(ser)).Replace("-","");
                        Buffer.BlockCopy(System.Text.Encoding.ASCII.GetBytes(hash),0,b,8,22);
                    }
                }
                b[88]=Crc(b);
            }
            return Convert.ToBase64String(b);
        }
        throw new IOException("未收到匹配回复。请关闭其他配置工具后重试。");
    }
    internal static object Request(string data){
        lock(sync){
            try{
                if(data=="open"){
                    if(device!=null&&((DateTime.UtcNow-lastUse).TotalSeconds<5||(DateTime.UtcNow-lastWrite).TotalSeconds<18))
                        return new {error="另一页正在读取鼠标，请稍后重试。"};
                    Release();return new {lease=Start()};
                }
                if(lease==null||!data.StartsWith(lease+"/",StringComparison.Ordinal))return new {error="连接已过期，请重新读取。"};
                data=data.Substring(33);lastUse=DateTime.UtcNow;
                if(data=="close"){Release();return new {ok=true};}
                if(data.Length!=120)return new {error="请求格式无效。"};
                return new {report=Transfer(Convert.FromBase64String(data))};
            } catch(IOException e){return new {error=e.Message};}
              catch(Exception){return new {error="设备不可用，请重连。"};}
        }
    }
}
}


// Optional, explicitly armed Windows-only actions. No global hooks, no HID writes.
// Read raw headers first. Do not inspect key data from other input devices.
namespace Nova {
using System.Diagnostics;
using System.Text;
using System.Text.RegularExpressions;
using System.Windows.Forms;
using System.Web.Script.Serialization;
internal static class BasiliskDesktop {
    public class Step {
        public string op {get;set;}
        public int key {get;set;}
        public int mod {get;set;}
        public int ms {get;set;}
        public int hold {get;set;}
    }
    public class Rule {
        public int trigger {get;set;} // F13...F24
        public string app {get;set;} // foreground process basename, never a command
        public string kind {get;set;}
        public string text {get;set;}
        public string mode {get;set;}
        public int count {get;set;}
        public int scene {get;set;}
        public Step[] steps {get;set;}
    }
    public class RequestData {
        public string op {get;set;}
        public string token {get;set;}
        public string lease {get;set;}
        public Rule[] rules {get;set;}
    }
    static readonly object gate=new object();
    static readonly Dictionary<string,string> programs=new Dictionary<string,string>();
    static string session,notice;
    static int scene, events;
    static long deadline;
    static Watcher monitor;
    static bool picking;
    static CancellationTokenSource job;
    static int current;
    static string playMode;
    static ManualResetEventSlim finished=new ManualResetEventSlim(true);
    static bool Radio(){return !Hardware.BasiliskBluetooth&&Hardware.BasiliskEnumerationReady&&Hardware.BasiliskOneRadio;}
    static void Need(bool state,string message){if(!state)throw new InvalidDataException(message);}
    internal static bool GoodUrl(string text){
        Uri url;
        return !String.IsNullOrWhiteSpace(text)&&text.Length<=1024&&
            !Regex.IsMatch(text,@"[\x00-\x20""<>\\]")&&Uri.TryCreate(text,UriKind.Absolute,out url)&&
            url.Scheme=="https"&&!String.IsNullOrEmpty(url.Host)&&String.IsNullOrEmpty(url.UserInfo)&&!url.IsUnc;
    }
    static readonly int[] mouseKeys={1,2,3,4,5,9,10,104,105};
    static readonly int[] mediaKeys={173,174,175,176,177,178,179};
    internal static bool GoodKey(int vk){
        return (vk>=48&&vk<=57)||(vk>=65&&vk<=90)||(vk>=96&&vk<=123)||
          (vk>=33&&vk<=40)||(vk>=186&&vk<=192)||(vk>=219&&vk<=222)||
          new[]{8,9,13,19,20,27,32,44,45,46,144,145}.Contains(vk);
    }
    internal static void Validate(Rule[] rules){
        Need(rules!=null&&rules.Length>0&&rules.Length<=48,"请设置 1 至 48 条动作。");
        var seen=new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach(var r in rules){
            Need(r!=null&&r.trigger>=13&&r.trigger<=24&&r.scene>=0&&r.scene<=3,"触发键或分组无效。");
            Need(r.app!=null&&r.app.Length<=72&&(r.app==""||Regex.IsMatch(r.app,@"\A[\p{L}\p{N}_ .()\-]+\z"))&&r.app==r.app.Trim(),"应用请只填进程名。");
            Need(seen.Add(r.scene+":"+r.trigger+":"+r.app),"同组应用和触发键重复。");
            Need(r.count>=1&&r.count<=20&&new[]{"once","hold","toggle"}.Contains(r.mode),"播放设置无效。");
            if(r.kind!="macro")Need(r.mode=="once"&&r.count==1,"该动作仅可播放一次。");
            switch(r.kind){
                case "text":Need(!String.IsNullOrEmpty(r.text)&&r.text.Length<=512&&!r.text.Contains('\0'),"文字为 1 至 512 个字符。");break;
                case "web":Need(GoodUrl(r.text),"只允许有效的 HTTPS 网址。");break;
                case "program":Need(r.text!=null&&programs.ContainsKey(r.text),"请本次重新选择程序。");break;
                case "next":case "previous":case "micUp":case "micDown":case "micMute":case "allMute":break;
                case "macro":
                    Need(r.steps!=null&&r.steps.Length>0&&r.steps.Length<=64,"宏需要 1 至 64 步。");
                    int total=0;
                    foreach(Step step in r.steps){
                        Need(step!=null&&step.ms>=0&&step.ms<=5000&&step.hold>=0&&step.hold<=3000&&step.mod>=0&&step.mod<=15,"按住时间、间隔或修饰键异常。");
                        Need((step.op=="key"&&GoodKey(step.key))||(step.op=="mouse"&&mouseKeys.Contains(step.key))||
                          (step.op=="media"&&mediaKeys.Contains(step.key))||step.op=="wait","不支持的宏步骤。");
                        total+=step.hold+step.ms+10;
                    }
                    Need(total*r.count<=60000,"单轮宏超过 60 秒，请缩短或减少重复次数。");break;
                default:throw new InvalidDataException("动作类型无效。");
            }
        }
    }
    internal static Rule Find(Rule[] rules,int group,int f,string app){
        var list=rules.Where(r=>r.trigger==f&&r.scene==group);
        return list.FirstOrDefault(r=>app!=""&&String.Equals(r.app,app,StringComparison.OrdinalIgnoreCase))??list.FirstOrDefault(r=>r.app=="");
    }
    // Native file picker selects one executable for this process lifetime. No command line.
    static object Pick(){
        lock(gate){Need(!picking,"已有选择窗口。");picking=true;}
        string path=null;
        try{
            var t=new Thread((ThreadStart)delegate{
                try{using(var dlg=new OpenFileDialog{Title="为巴蛇 X 选择本机应用",Filter="Windows 应用 (*.exe)|*.exe",CheckFileExists=true,Multiselect=false,RestoreDirectory=true}){
                    if(dlg.ShowDialog()==DialogResult.OK)path=dlg.FileName;
                }}catch{}
            });
            t.SetApartmentState(ApartmentState.STA);t.IsBackground=true;t.Start();t.Join();
            if(path==null)return new {cancel=true};
            Need(Path.IsPathRooted(path)&&!path.StartsWith(@"\\")&&String.Equals(Path.GetExtension(path),".exe",StringComparison.OrdinalIgnoreCase)
                &&new DriveInfo(Path.GetPathRoot(path)).DriveType==DriveType.Fixed&&File.Exists(path),"请选本地磁盘中的 .exe。");
            var id=Guid.NewGuid().ToString("N");
            lock(gate){Need(programs.Count<64,"请重启后再选应用。");programs.Add(id,path);}
            return new {id=id,name=Path.GetFileName(path)};
        }finally{lock(gate)picking=false;}
    }
    static void Cancel(){if(job!=null){job.Cancel();job=null;}}
    static void Stop(){
        Cancel();session=null;scene=0;
        if(monitor!=null){monitor.Closing=true;monitor=null;}
    }
    static object Status(){return new {token=session,scene=scene,events=events,playing=job!=null,info=notice};}
    internal static object Request(string raw){
        try{
            var req=new JavaScriptSerializer{MaxJsonLength=65536,RecursionLimit=10}.Deserialize<RequestData>(raw);
            Need(req!=null,"参数为空。");
            if(req.op=="mouse"){
                using(var proc=Process.Start(new ProcessStartInfo(Path.Combine(Environment.SystemDirectory,"control.exe"),"main.cpl"){UseShellExecute=false})){}
                return new {ok=true};
            }
            if(req.op=="choose")return Pick();
            if(req.op=="arm"||req.op=="meter"){
                Need(Radio()&&BasiliskHid.ActiveLease(req.lease),"请先读取唯一的 2.4G 巴蛇 X。");
                bool meter=req.op=="meter";
                Watcher w;
                lock(gate){
                    if(!meter)Validate(req.rules);
                    Need(monitor==null,"已有联动或测量在运行，请先停止。");
                    notice="就绪";events=0;scene=meter?0:req.rules.Min(item=>item.scene);session=Guid.NewGuid().ToString("N");
                    deadline=DateTime.UtcNow.AddSeconds(meter?15:80).Ticks;
                    monitor=w=new Watcher(meter?null:req.rules);
                    var t=new Thread(w.Start);t.SetApartmentState(ApartmentState.STA);t.IsBackground=true;t.Start();
                }
                bool started=w.ready.Wait(2500);
                lock(gate){
                    if(!started||w.failed||monitor!=w){if(monitor==w)Stop();throw new InvalidDataException("无法启动输入会话。");}
                    return Status();
                }
            }
            lock(gate){
                Need(session!=null&&session==req.token&&monitor!=null,"会话已停止，请重新启用。");
                if(req.op=="stop"){Stop();return new {ok=true};}
                if(!Radio()||deadline<DateTime.UtcNow.Ticks){Stop();throw new InvalidDataException("连接改变或会话超时，已停止。");}
                if(req.op=="result"&&monitor.rules==null){object output=monitor.Result();Stop();return output;}
                Need(monitor.rules!=null,"测量期间请勿启动联动。");
                if(req.op=="cancel"){Cancel();notice="已停止播放";}
                else if(req.op=="next"){ChangeScene(monitor.rules,1);}
                else Need(req.op=="ping","未知请求。");
                deadline=DateTime.UtcNow.AddSeconds(80).Ticks;
                return Status();
            }
        }catch(InvalidDataException e){return new {error=e.Message};}
         catch{return new {error="桌面动作未能执行，请检查设置或更新联动程序。"};}
    }
    static void ChangeScene(Rule[] rules,int delta){
        Cancel();
        var groups=rules.Select(r=>r.scene).Distinct().OrderBy(x=>x).ToArray();
        int index=Array.IndexOf(groups,scene);
        scene=groups[(index+delta+groups.Length)%groups.Length];
        notice="切到动作组 "+(scene+1);
    }
    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h,out uint pid);
    static string App(IntPtr h){
        try{uint pid;GetWindowThreadProcessId(h,out pid);using(var p=Process.GetProcessById((int)pid))return p.ProcessName;}catch{return "";}
    }
    static void Handle(Watcher owner,int f,bool up){
        lock(gate){
            if(owner!=monitor||!Radio()||DateTime.UtcNow.Ticks>=deadline)return;
            if(up){if(job!=null&&current==f&&playMode=="hold")Cancel();return;}
            if(job!=null&&current==f&&playMode=="toggle"){Cancel();notice="已停止循环";return;}
            var hwnd=GetForegroundWindow();
            if(hwnd==IntPtr.Zero)return;
            var r=Find(owner.rules,scene,f,App(hwnd));
            if(r==null)return;
            events++;
            if(r.kind=="next"||r.kind=="previous"){ChangeScene(owner.rules,r.kind=="next"?1:-1);return;}
            if(job!=null){Cancel();notice="播放已中止，请重新触发";return;}
            if(!finished.IsSet)return;
            string selected=r.kind=="program"?programs[r.text]:null;
            var c=job=new CancellationTokenSource();c.CancelAfter(60000);current=f;playMode=r.mode;
            notice="播放 F"+f;finished.Reset();
            ThreadPool.QueueUserWorkItem(delegate{
                string result="完成 F"+f;
                try{Play(r,hwnd,c.Token,selected);}
                catch(OperationCanceledException){result="已中止或窗口改变";}
                catch{result="系统未执行该动作";}
                finally{lock(gate){if(job==c){job=null;notice=result;}c.Dispose();finished.Set();}}
            });
        }
    }


    [StructLayout(LayoutKind.Sequential)]
    struct RID {public ushort page,usage;public uint flags;public IntPtr hwnd;}
    [DllImport("user32.dll")] static extern bool RegisterRawInputDevices([In] RID[] r,uint n,uint size);
    [DllImport("user32.dll")] static extern uint GetRawInputData(IntPtr ptr,uint mode,[Out] byte[] bytes,ref uint count,uint header);
    [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern uint GetRawInputDeviceInfoW(IntPtr device,uint cmd,StringBuilder value,ref uint len);
    internal static int Trigger(ushort code){return code>=124&&code<=135?code-111:0;}
    class Watcher:NativeWindow {
        internal readonly Rule[] rules;
        internal volatile bool Closing,failed;
        internal ManualResetEventSlim ready=new ManualResetEventSlim(false);
        HashSet<int> held=new HashSet<int>();
        long dx,dy,first,last; int samples;double travel;
        List<double> gaps=new List<double>();
        internal Watcher(Rule[] rules){this.rules=rules;}
        bool Register(bool remove){
            var rid=new RID{page=1,usage=(ushort)(rules==null?2:6),flags=remove?1u:0x100u,hwnd=remove?IntPtr.Zero:Handle};
            return RegisterRawInputDevices(new[]{rid},1,(uint)Marshal.SizeOf(typeof(RID)));
        }
        internal void Start(){
            bool registered=false;
            try{
                CreateHandle(new CreateParams{Caption="NOVA Basilisk X",Parent=new IntPtr(-3)});
                registered=Register(false);if(!registered)throw new IOException();
                using(var timer=new System.Windows.Forms.Timer{Interval=100}){
                    timer.Tick+=delegate{
                        lock(gate){
                            if(monitor==this&&(!Radio()||DateTime.UtcNow.Ticks>=deadline))Stop();
                            if(Closing||monitor!=this)Application.ExitThread();
                        }
                    };
                    timer.Start();ready.Set();Application.Run();
                }
            }catch{failed=true;}
            finally{
                lock(gate){
                    if(monitor==this)Stop();
                    // Windows registrations are per-process, so an older thread must never remove its successor.
                    if(registered&&(monitor==null||(monitor.rules==null)!=(rules==null)))Register(true);
                }
                if(Handle!=IntPtr.Zero)DestroyHandle();
                ready.Set();
            }
        }
        protected override void WndProc(ref Message m){
            if(m.Msg==0xff&&!Closing){
                try{Receive(m.LParam);}catch{lock(gate){if(monitor==this)Stop();}}
            }
            base.WndProc(ref m);
        }
        IntPtr lastDevice;
        readonly byte[] header=new byte[24],data=new byte[72];
        void Receive(IntPtr raw){
            uint size=24;
            if(GetRawInputData(raw,0x10000005,header,ref size,24)!=24)return;
            var kind=BitConverter.ToUInt32(header,0);
            if(kind!=(rules==null?0:1))return;
            var h=new IntPtr(BitConverter.ToInt64(header,8));
            if(h==IntPtr.Zero)return;
            if(h!=lastDevice||rules!=null){
                var path=new StringBuilder(512);uint n=512;
                if(GetRawInputDeviceInfoW(h,0x20000007,path,ref n)==uint.MaxValue||!BasiliskHid.Target(path.ToString()))return;
                lastDevice=h;
            }
            size=(uint)data.Length;
            uint got=GetRawInputData(raw,0x10000003,data,ref size,24);
            if(got==uint.MaxValue||got<(rules==null?48:40))return;
            if(rules!=null){
                int f=Trigger(BitConverter.ToUInt16(data,30));bool up=(data[26]&1)!=0;Array.Clear(data,0,data.Length);
                if(f==0)return;
                
                if(up?held.Remove(f):held.Add(f))BasiliskDesktop.Handle(this,f,up);
            }else if((data[24]&1)==0){
                int x=BitConverter.ToInt32(data,36),y=BitConverter.ToInt32(data,40);
                if(x==0&&y==0)return;
                lock(gate){
                    if(monitor!=this)return;
                    long now=Stopwatch.GetTimestamp();
                    if(samples==0)first=now;
                    else if(gaps.Count<32000)gaps.Add((now-last)*1000.0/Stopwatch.Frequency);
                    last=now;samples++;dx+=x;dy+=y;travel+=Math.Sqrt((double)x*x+(double)y*y);
                }
            }
        }
        internal object Result(){
            gaps.Sort();
            double sec=(last-first)*1.0/Stopwatch.Frequency;
            return new {dx=dx,dy=dy,samples=samples,travel=Math.Round(travel),hz=sec>0?(int)Math.Round((samples-1)/sec):0,
               median=gaps.Count>0?Math.Round(gaps[gaps.Count/2],2):0,
               p95=gaps.Count>0?Math.Round(gaps[(gaps.Count-1)*95/100],2):0};
        }
    }
    // Win64 INPUT. Each compound operation pairs its press and release, even when cancelled.
    [StructLayout(LayoutKind.Explicit,Size=40)]
    internal struct Input {
        [FieldOffset(0)]internal uint type;
        [FieldOffset(8)]internal ushort vk;
        [FieldOffset(10)]internal ushort scan;
        [FieldOffset(12)]internal uint flags;
        [FieldOffset(16)]internal int mouseData;
        [FieldOffset(20)]internal uint mouseFlags;
    }
    [DllImport("user32.dll", SetLastError=true)] static extern uint SendInput(uint count,[In]Input[] a,int size);
    static void Emit(Input e){if(SendInput(1,new[]{e},40)!=1)throw new IOException();}
    internal static Input Key(int vk,bool up){
        bool extended=(vk>=33&&vk<=40)||vk==45||vk==46||vk==91||vk==111||vk>=173&&vk<=179;
        return new Input{type=1,vk=(ushort)vk,flags=(up?2u:0u)|(extended?1u:0u)};
    }
    internal static Input Mouse(int code,bool up){
        if(code==9||code==10||code>=104)return new Input{mouseFlags=code>=104?4096u:2048u,mouseData=code==9||code==105?120:-120};
        uint mask=code==1?2u:code==2?8u:code==3?32u:128u;
        return new Input{mouseFlags=up?mask*2:mask,mouseData=code==4?1:code==5?2:0};
    }
    static void Wait(IntPtr hwnd,CancellationToken ct,int ms){
        do{
            if(ct.IsCancellationRequested||!Radio()||GetForegroundWindow()!=hwnd)throw new OperationCanceledException();
            if(ms<=0)break;
            int chunk=Math.Min(ms,20);ct.WaitHandle.WaitOne(chunk);ms-=chunk;
        }while(true);
    }
    static void Action(Step step,IntPtr hwnd,CancellationToken ct){
        Wait(hwnd,ct,0);
        if(step.op!="wait"){
            var stack=new Stack<Input>();
            try{
                if(step.op=="key")for(int i=0;i<4;i++)if((step.mod&(1<<i))!=0){
                    int vk=new[]{17,16,18,91}[i];Emit(Key(vk,false));stack.Push(Key(vk,true));
                }
                if(step.op=="mouse"){
                    Emit(Mouse(step.key,false));if(step.key<=5)stack.Push(Mouse(step.key,true));
                }else {Emit(Key(step.key,false));stack.Push(Key(step.key,true));}
                Wait(hwnd,ct,step.hold);
            }finally{while(stack.Count>0){var release=stack.Pop();try{Emit(release);}catch{}}}
        }
        Wait(hwnd,ct,step.ms);
    }
    static void Play(Rule r,IntPtr hwnd,CancellationToken ct,string program){
        Wait(hwnd,ct,0);
        if(r.kind=="web"||r.kind=="program"){
            bool web=r.kind=="web";
            if(!web&&!File.Exists(program))throw new IOException();
            using(var process=Process.Start(new ProcessStartInfo(web?r.text:program){UseShellExecute=web})){}
        }else if(r.kind=="text"){
            foreach(char c in r.text.Replace("\r\n","\n")){
                Wait(hwnd,ct,0);
                if(c=='\n'||c=='\r'||c=='\t'){Action(new Step{key=c=='\t'?9:13,op="key"},hwnd,ct);continue;}
                Emit(new Input{type=1,scan=c,flags=4});Emit(new Input{type=1,scan=c,flags=6});
            }
        }else if(r.kind=="macro"){
            do{
                for(int i=0;i<r.count;i++)foreach(var step in r.steps)Action(step,hwnd,ct);
                if(r.mode=="once")break;
                Wait(hwnd,ct,40);
            }while(true);
        }else Audio(r.kind);
    }


    [ComImport,Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")] class DeviceEnumerator {}
    [ComImport,Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface Devices {
        void EnumAudioEndpoints(int flow,uint mask,out IntPtr collection);
        void GetDefaultAudioEndpoint(int flow,int role,out Endpoint device);
    }
    [ComImport,Guid("D666063F-1587-4E43-81F1-B948E807363F"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface Endpoint {void Activate(ref Guid clsid,uint context,IntPtr parameters,[MarshalAs(UnmanagedType.IUnknown)]out object obj);}
    [ComImport,Guid("5CDF2C82-841E-4546-9722-0CF74078229A"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface Level {
        void Register(IntPtr p); void Unregister(IntPtr p);void Channels(out uint n);
        void SetDB(float n,IntPtr context);void SetScalar(float n,IntPtr context);
        void GetDB(out float n);void GetScalar(out float n);
        void ChannelDB(uint c,float n,IntPtr context);void ChannelScalar(uint c,float n,IntPtr context);
        void ReadDB(uint c,out float n);void ReadScalar(uint c,out float n);
        void Mute([MarshalAs(UnmanagedType.Bool)]bool b,IntPtr context);
        void Muted([MarshalAs(UnmanagedType.Bool)]out bool b);
    }
    static void Audio(string kind){
        var devices=(Devices)new DeviceEnumerator();
        try{
            foreach(int flow in (kind=="allMute"?new[]{1,0}:new[]{1})){
                Endpoint device;devices.GetDefaultAudioEndpoint(flow,1,out device);
                try{
                    Guid guid=typeof(Level).GUID;object obj;
                    device.Activate(ref guid,23,IntPtr.Zero,out obj);
                    try{
                        var v=(Level)obj;
                        if(kind=="allMute")v.Mute(true,IntPtr.Zero);
                        else if(kind=="micMute"){bool muted;v.Muted(out muted);v.Mute(!muted,IntPtr.Zero);}
                        else{float n;v.GetScalar(out n);v.SetScalar(Math.Max(0f,Math.Min(1f,n+(kind=="micUp" ? 0.05f : -0.05f))),IntPtr.Zero);}
                    }finally{Marshal.ReleaseComObject(obj);}
                }finally{Marshal.ReleaseComObject(device);}
            }
        }finally{Marshal.ReleaseComObject(devices);}
    }
}
}

