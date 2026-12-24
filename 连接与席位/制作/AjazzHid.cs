// NOVA AJ159 APEX. USB feature reports only, no input hooks. See NOVA/lib/AJ159-NOTICE.txt.
using System;
using System.IO;
using System.Linq;
using System.Threading;
using System.Runtime.InteropServices;
using Microsoft.Win32.SafeHandles;

namespace Nova {
internal interface IAjazzPort : IDisposable {
    int Pid {get;}
    void Send(byte[] frame);
    byte[] Receive();
}
internal sealed class AjazzPort : IAjazzPort {
    [StructLayout(LayoutKind.Sequential)]
    struct Attributes { public int Size; public ushort Vendor, Product, Version; }
    [DllImport("hid.dll")] static extern void HidD_GetHidGuid(out Guid guid);
    [DllImport("cfgmgr32.dll",CharSet=CharSet.Unicode)] static extern int CM_Get_Device_Interface_List_SizeW(out uint length,ref Guid cls,string id,uint flags);
    [DllImport("cfgmgr32.dll",CharSet=CharSet.Unicode)] static extern int CM_Get_Device_Interface_ListW(ref Guid cls,string id,[Out] char[] list,uint length,uint flags);
    [DllImport("kernel32.dll",CharSet=CharSet.Unicode,SetLastError=true)] static extern SafeFileHandle CreateFileW(string path,uint access,uint share,IntPtr sa,uint how,uint flags,IntPtr template);
    [DllImport("hid.dll")] static extern bool HidD_GetAttributes(SafeFileHandle h,ref Attributes data);
    [DllImport("hid.dll")] static extern bool HidD_GetPreparsedData(SafeFileHandle h,out IntPtr p);
    [DllImport("hid.dll")] static extern bool HidD_FreePreparsedData(IntPtr p);
    [DllImport("hid.dll")] static extern int HidP_GetCaps(IntPtr p,[Out] ushort[] caps);
    [DllImport("hid.dll")] static extern bool HidD_GetFeature(SafeFileHandle h,[In,Out] byte[] data,int size);
    [DllImport("hid.dll")] static extern bool HidD_SetFeature(SafeFileHandle h,[In] byte[] data,int size);
    public int Pid {get; private set;}
    readonly SafeFileHandle handle;
    AjazzPort(SafeFileHandle h,int pid){handle=h;Pid=pid;}
    internal static int PidOf(string path) {
        foreach(int id in new[]{0x4026,0x5007}) {
            string prefix=@"\\?\hid#vid_3151&pid_"+id.ToString("x4")+"&mi_02";
            if(path.StartsWith(prefix+"#",StringComparison.OrdinalIgnoreCase) ||
                path.StartsWith(prefix+"&col",StringComparison.OrdinalIgnoreCase))return id;
        }
        return 0;
    }
    static string UniquePath(){
        Guid cls;HidD_GetHidGuid(out cls);
        uint length;
        if(CM_Get_Device_Interface_List_SizeW(out length,ref cls,null,0)!=0||length>1048576)
            throw new IOException("HID 列表不可用。");
        var list=new char[length];
        if(CM_Get_Device_Interface_ListW(ref cls,null,list,length,0)!=0)
            throw new IOException("设备正在切换，请重读。");
        var matches=new string(list).Split('\0').Where(p=>PidOf(p)!=0).Distinct(StringComparer.OrdinalIgnoreCase).ToArray();
        if(matches.Length==0)throw new IOException("未找到黑爵配置接口。请用 USB 数据线或 8K 接收器。");
        if(matches.Length!=1)throw new IOException("发现多个接口。请仅保留一根数据线或一个 8K 接收器。");
        return matches[0];
    }
    static bool Valid(SafeFileHandle h,int pid) {
        var a=new Attributes{Size=Marshal.SizeOf(typeof(Attributes))};
        IntPtr pp;
        if(h.IsInvalid||!HidD_GetAttributes(h,ref a)||a.Vendor!=0x3151||a.Product!=pid||
            !HidD_GetPreparsedData(h,out pp))return false;
        try{
            var c=new ushort[32];
            return HidP_GetCaps(pp,c)==0x110000 && c[0]==2 && c[1]==0xffff && c[4]==65;
        }finally{HidD_FreePreparsedData(pp);}
    }
    internal static AjazzPort Open() {
        string path=UniquePath();
        int pid=PidOf(path);
        var h=CreateFileW(path,0xc0000000,3,IntPtr.Zero,3,0,IntPtr.Zero);
        if(!Valid(h,pid)){
            h.Dispose();
            throw new IOException("无法访问 FFFF:0002 配置接口，请检查系统权限和设备占用。");
        }
        return new AjazzPort(h,pid);
    }
    public void Send(byte[] frame) {
        var packet=new byte[65];
        if(frame.Length!=64)throw new IOException("报文长度异常。");
        if(frame[0]<128 && (PidOf(UniquePath())!=Pid||!Valid(handle,Pid)))
            throw new IOException("连接已变，停止写入。");
        Buffer.BlockCopy(frame,0,packet,1,64);
        if(!HidD_SetFeature(handle,packet,65))throw new IOException("HID 发送失败，请重连鼠标。");
    }
    public byte[] Receive() {
        var packet=new byte[65];
        if(!HidD_GetFeature(handle,packet,65)||packet[0]!=0)throw new IOException("HID 读取失败。");
        return packet.Skip(1).ToArray();
    }
    public void Dispose(){handle.Dispose();}
}

internal sealed partial class AjazzDevice {
    readonly IAjazzPort port;
    readonly Action<int> pause;
    internal AjazzDevice(IAjazzPort device,Action<int> delay){port=device;pause=delay;}
    bool Radio {get{return port.Pid==0x5007;}}
    int battery=-1;
    internal static byte[] Frame(params byte[] prefix) {
        var q=new byte[64];prefix.CopyTo(q,0);
        if(q[0]!=0xf6&&q[0]!=0xf7&&q[0]!=0xfc)
            q[7]=(byte)(255-(q.Take(7).Sum(n=>(int)n)&255));
        return q;
    }
    byte[] Get(){
        pause(15);
        var r=port.Receive();
        if(r.Length!=64)throw new IOException("接收数据不完整。");
        return r;
    }
    void Ready(int index) {
        if(!Radio)return;
        for(int i=0;i<12;i++){
            pause(i==0?25:70);
            port.Send(Frame(0xf7));
            var r=Get();
            if(r[0]>1||r[3]>1||r[4]>1||r[5]>1)throw new IOException("接收器状态异常，请关闭其他配置软件。");
            if(r[4]!=0)continue;
            battery=r[2]<=100?r[2]:-1;
            if(r[index]==1)return;
        }
        throw new IOException("8K 接收器已在位，鼠标未响应。请拨到 2.4G，移动唤醒后重读。");
    }
    byte[] Query(byte cmd,byte profile=0) {
        var q=Frame(cmd,profile);
        Ready(5);
        port.Send(q);
        if(Radio){Ready(0);port.Send(Frame(0xfc));}
        var r=Get();
        // Responses echo the request checksum. The 16-entry key matrix has no header.
        if(cmd!=0xd0 && (r[0]!=cmd||r[7]!=q[7]))
            throw new IOException("回复与读取命令不符，请关闭其他配置软件后重试。");
        return r;
    }
    internal sealed class Image {
        public int pid,id,level;
        public string fw;
        public byte[] opt,dpi,keys;
        public object Render(){
            return new {pid,id,fw,level,opt=Convert.ToBase64String(opt),dpi=Convert.ToBase64String(dpi),keys=Convert.ToBase64String(keys)};
        }
    }
    internal Image Read(){
        if(Radio){port.Send(Frame(0xf6,5));pause(50);}
        var who=Query(0x8f);
        int id=BitConverter.ToInt32(who,1);
        if(id!=1755&&id!=2349)throw new IOException("设备 ID "+id+" 与 AJ159 APEX 不匹配，已停止。");
        var rev=Query(0x80);
        var opt=Query(0xd3);
        byte profile=opt[8];
        if(profile>7)throw new IOException("板载方案编号异常。");
        var dpi=Query(0xd4,profile);
        if(dpi[1]!=profile||dpi[3]<1||dpi[3]>8||dpi[2]>=dpi[3])throw new IOException("DPI 档位回复异常。");
        var keys=Query(0xd0,profile);
        if(keys.All(b=>b==0)||keys.All(b=>b==255)||keys[0]>0x20)throw new IOException("无法核对按键表，已停止。");
        return new Image{pid=port.Pid,id=id,level=battery,fw=rev[2]+"."+rev[1].ToString("D2"),opt=opt,dpi=dpi,keys=keys};
    }

    internal static bool Equal(Image a,Image b){
        return a.pid==b.pid && a.id==b.id && a.fw==b.fw && a.opt.SequenceEqual(b.opt)
            && a.dpi.SequenceEqual(b.dpi) && a.keys.SequenceEqual(b.keys);
    }
    static bool Keyboard(int k){
        return (k>=4&&k<=115&&k!=50&&k!=100&&k!=101&&k!=102&&k!=103);
    }
    internal static bool Known(byte[] b,int p){
        int op=b[p],x=b[p+1],y=b[p+2],z=b[p+3];
        if(op==0)return (x==0||(x>=224&&x<=227))&&(y==0||Keyboard(y))&&z==0;
        if(op==1&&x==0)return (y>=240&&y<=244&&z==0)||(y==245&&(z==1||z==255));
        if(op==20)return x==0&&(y<=2||y==4)&&z==0;
        if(op==8)return x==0&&((y>=1&&y<=3&&z==0)||(y==4&&z<=1));
        return op==3&&y==0&&z==0&&new[]{181,182,205,226,233,234}.Contains(x);
    }
    static bool Primary(byte[] b){return b[0]==1&&b[1]==0&&b[2]==240&&b[3]==0;}
    static int Word(byte[] a,int i){return a[i]+256*a[i+1];}
    static bool Dpi(int n){return n>=50&&n<=42000&&n%50==0;}
    static void Require(bool valid){
        if(!valid)throw new IOException("参数或目标不符合 AJ159 APEX 写入范围，已停止。");
    }
    // Predict the complete reply after ONE update. Only a small set of deltas
    // from the same device's current blocks is permitted, including all padding.
    internal static Image Expected(Image a,byte[] q) {
        Require(a!=null&&q!=null&&q.Length==64&&q[7]==Frame(q)[7]);
        Require(a.id==1755&&(a.pid==0x5007||a.pid==0x4026)&&a.opt[8]<=7&&Primary(a.keys));
        byte profile=a.opt[8];
        var r=new Image{pid=a.pid,id=a.id,fw=a.fw,level=a.level,opt=a.opt,dpi=a.dpi,keys=a.keys};
        if(q[0]==0x53){
            var copy=(byte[])a.opt.Clone();
            int[] rates={1,2,4,8,129,130,132};
            Require(rates.Contains((int)q[9])&&(q[9]==a.opt[9]||a.pid==0x5007||q[9]<=8));
            Require(q[10]<=10&&q[52]<=2&&q[53]<=1&&((a.opt[12]^q[12])&~4)==0);
            Require(Word(q,44)==Word(a.opt,44)||new[]{0,15,20,30,60,120,180,300,600,900}.Contains(Word(q,44)));
            foreach(int i in new[]{9,10,12,44,45,52,53})copy[i]=q[i];
            Require(!copy.SequenceEqual(a.opt));
            r.opt=copy;
            copy=(byte[])copy.Clone();copy[0]=0x53;
            Require(Frame(copy).SequenceEqual(q));
        }else if(q[0]==0x54){
            Require(q[1]==profile && a.dpi[1]==profile && q[3]==a.dpi[3] && q[3]>=1&&q[3]<=8&&q[2]<q[3]);
            var copy=(byte[])a.dpi.Clone();copy[2]=q[2];
            for(int i=0;i<q[3];i++){
                int x=8+2*i,y=24+2*i;
                bool enabled=Word(q,x)!=0||Word(q,y)!=0;
                Require((enabled&&Dpi(Word(q,x))&&Dpi(Word(q,y)))||(!enabled&&q[2]!=i));
                foreach(int j in new[]{x,x+1,y,y+1})copy[j]=q[j];
                Buffer.BlockCopy(q,40+i*3,copy,40+i*3,3);
            }
            Require(!copy.SequenceEqual(a.dpi));
            r.dpi=copy;
            copy=(byte[])copy.Clone();copy[0]=0x54;
            Require(Frame(copy).SequenceEqual(q));
        }else if(q[0]==0x50){
            int k=q[2]*4;
            Require(q[1]==profile&&q[2]>=1&&q[2]<=5&&(Known(a.keys,k)||(a.keys[k]==9&&a.keys[k+1]<=2&&a.keys[k+2]<=49&&a.keys[k+3]==0))&&Known(q,8));
            var exact=Frame(0x50,profile,q[2]);
            Buffer.BlockCopy(q,8,exact,8,4);Require(q.SequenceEqual(exact));
            r.keys=(byte[])a.keys.Clone();Buffer.BlockCopy(q,8,r.keys,k,4);
            Require(!r.keys.SequenceEqual(a.keys));
        }else Require(false);
        return r;
    }
    internal Image Apply(Image previous,byte[] q){
        var expected=Expected(previous,q);
        if(!Equal(previous,Read()))throw new IOException("板载设置或设备已改变，请重读后再核对。");
        Ready(5);
        port.Send(q);
        pause(Radio?260:140);
        var actual=Read();
        if(!Equal(expected,actual))throw new IOException("读回与预期不符，停止后续写入。请重读并检查写前备份。");
        return actual;
    }
}

internal static partial class AjazzHid {
    static readonly object gate=new object();
    static AjazzDevice.Image baseline;
    static IAjazzPort port;
    static string lease;
    static DateTime used;
    static void Release(){
        if(port!=null)port.Dispose();
        port=null;lease=null;baseline=null;
    }
    internal static void Expire(){
        if(!Monitor.TryEnter(gate))return;
        try{if(port!=null&&(DateTime.UtcNow-used).TotalMinutes>5)Release();}
        finally{Monitor.Exit(gate);}
    }
    internal static object Request(string body,bool readOnly) {
        lock(gate){
            try {
                if(body=="read"){
                    Release();
                    port=AjazzPort.Open();
                    baseline=new AjazzDevice(port,Thread.Sleep).Read();
                    lease=Guid.NewGuid().ToString("N");
                } else {
                    if(lease==null||!body.StartsWith(lease+"/",StringComparison.Ordinal)||(DateTime.UtcNow-used).TotalMinutes>5)
                        return new {error="连接已失效，请重新读取黑爵。"};
                    var data=body.Substring(33);
                    if(data=="close"){Release();return new {ok=true};}
                    if(readOnly)throw new IOException("只读模式无法写入。");
                    if(data.Length!=88)throw new IOException("请求格式有误。");
                    if(!Hardware.AjazzWriteReady)throw new IOException("系统检测未就绪或蓝牙在线。请确认单一 USB 或 2.4G 连接后重读。");
                    baseline=new AjazzDevice(port,Thread.Sleep).Apply(baseline,Convert.FromBase64String(data));
                }
                used=DateTime.UtcNow;
                return new {lease,readOnly,ready=Hardware.AjazzWriteReady,image=baseline.Render()};
            } catch(IOException e){Release();return new {error=e.Message};}
              catch(Exception){Release();return new {error="连接中断，请重读并核对板载值。"};}
        }
    }
}
}
