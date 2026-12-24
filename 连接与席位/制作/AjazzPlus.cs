// NOVA AJ159 APEX · typed, bounded operations. No raw commands from HTML.
// The receiver owns the TFT. It is identified directly even if the wireless mouse sleeps.
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Threading;
using System.Diagnostics;
using System.Security.Cryptography;
using System.Web.Script.Serialization;
namespace Nova {
internal sealed class AjDock {
    readonly IAjazzPort port;
    readonly Action<int> wait;
    internal AjDock(IAjazzPort p,Action<int> pause){port=p;wait=pause;}
    internal static void Check(bool ok,string message){if(!ok)throw new IOException(message);}
    byte[] Query(byte cmd) {
        port.Send(AjazzDevice.Frame(cmd)); wait(110);
        var a=port.Receive();
        Check(a.Length==64&&a[0]==cmd,"底座未返回预期数据，请退出其他外设驱动后重试。");
        return a;
    }
    internal int Identify(){
        Check(port.Pid==0x5007,"仅支持 AJ159 APEX 彩屏底座。请拔下鼠标数据线，保留一个 8K 底座。");
        var id=Query(0xf1);
        Check(BitConverter.ToInt32(id,1)==1759,"接收器型号不符合已核对的 AJ159 APEX 彩屏底座。");
        var lcd=Query(0xad);
        int rev=lcd[1]+256*lcd[2];
        Check(rev>0&&rev!=65535,"无法识别底座彩屏版本。");
        return rev;
    }
    internal void Ready(){
        Check(Identify()==0x104,"当前彩屏版本未经确认，仅支持预览。");
    }
    internal DateTime Clock(){
        Ready();
        var t=DateTime.Now;
        var q=AjazzDevice.Frame(40);
        q[8]=(byte)(t.Year>>8);q[9]=(byte)(t.Year&255);q[10]=(byte)t.Month;
        q[11]=(byte)t.Day;q[12]=(byte)t.Hour;q[13]=(byte)t.Minute;q[14]=(byte)t.Second;
        port.Send(q);wait(160);return t;
    }
    internal static void Validate(byte[] rgb,int[] ms,int layer){
        Check(ms!=null&&ms.Length>=1&&ms.Length<=194&&rgb!=null&&rgb.Length==32768*ms.Length,"每帧必须是 128 × 128 RGB565。");
        Check(ms.Length==1?(ms[0]==0&&layer>=0&&layer<5):(layer==0&&ms.All(v=>v>=20&&v<=255)),"静态图层或 GIF 帧间隔无效。");
    }
    internal void Upload(byte[] rgb,int[] ms,int layer,Action<int,int> progress){
        Validate(rgb,ms,layer);
        Ready();
        int n=ms.Length,packets=(32768+55)/56;
        // One prepare for the entire animation. All frames cover the full canvas.
        var begin=AjazzDevice.Frame(165,(byte)layer,(byte)n,(byte)ms[0],0,128);
        begin[10]=128;begin[11]=128;begin[18]=(byte)layer;
        progress(0,n*packets);
        port.Send(begin);
        wait(145);
        var ack=port.Receive();
        Check(ack.Length==64&&ack[0]==165&&ack[1]==1,"屏幕未确认就绪。已停止，不会自动重发。请检查底座。");
        wait(110);
        for(int i=0;i<n;i++){
            for(int j=0;j<packets;j++){
                int len=Math.Min(56,32768-j*56);
                var chunk=AjazzDevice.Frame(37,(byte)(n==1?layer:i),(byte)n,(byte)ms[i],(byte)(j&255),(byte)(j>>8),(byte)len);
                Buffer.BlockCopy(rgb,32768*i+j*56,chunk,8,len);
                port.Send(chunk);
                wait(4);
                int done=i*packets+j+1;
                if(done%12==0||j==packets-1)progress(done,n*packets);
            }
        }
        wait(280);
    }
}
}

namespace Nova {
internal sealed class AjStep {
    public int code {get;set;}
    public int mod {get;set;}
    public int wait {get;set;}
    public int hold {get;set;}
    public int dx {get;set;}
    public int dy {get;set;}
}
internal sealed class AjJob {
    public string op {get;set;}
    public string token {get;set;}
    public string confirm {get;set;}
    public string payload {get;set;}
    public int[] delays {get;set;}
    public int? layer {get;set;}
    public int? target {get;set;}
    public int? slot {get;set;}
    public int? mode {get;set;}
    public int? repeats {get;set;}
    public AjStep[] steps {get;set;}
    public int[] changes {get;set;}
}
internal sealed partial class AjazzDevice {
    static void Event(List<byte> data,int code,bool down,int ms) {
        Require(ms>=1&&ms<=5000);
        data.Add((byte)code);data.Add((byte)((down?128:0)+(ms<=127?ms:0)));
        if(ms>127){data.Add((byte)ms);data.Add((byte)(ms>>8));}
    }
    // Build balanced events locally. Neither raw reports nor macro bytecode
    // is accepted from a file or from the browser.
    internal static byte[][] MacroFrames(AjJob job){
        Require(job.slot>=0&&job.slot<50&&job.mode>=0&&job.mode<3&&job.target>=1&&job.target<=5);
        Require(job.repeats>=1&&job.repeats<=255&&job.steps!=null&&job.steps.Length>=1&&job.steps.Length<=32);
        var buf=new List<byte>{(byte)job.repeats.Value,0};
        foreach(var s in job.steps){
            Require(s!=null&&s.wait>=0&&s.wait<=5000);
            int wait=Math.Max(1,s.wait);
            if(s.code==249) {
                Require(s.mod==0&&s.dx>=-127&&s.dx<=127&&s.dy>=-127&&s.dy<=127&&(s.dx!=0||s.dy!=0));
                buf.AddRange(new byte[]{249,(byte)(wait<=127?wait:0),(byte)s.dx,(byte)s.dy});
                if(wait>127){buf.Add((byte)wait);buf.Add((byte)(wait>>8));}
            } else {
                Require(Keyboard(s.code)||(s.code>=240&&s.code<=244));
                Require(s.mod==0||(Keyboard(s.code)&&s.mod>=224&&s.mod<=227));
                Require(s.hold>=1&&s.hold<=5000&&s.dx==0&&s.dy==0);
                if(s.mod!=0)Event(buf,s.mod,true,1);
                Event(buf,s.code,true,s.hold);
                Event(buf,s.code,false,s.mod==0?wait:1);
                if(s.mod!=0)Event(buf,s.mod,false,wait);
            }
        }
        Require(buf.Count<=256);
        int parts=(buf.Count+55)/56;
        var frames=new byte[parts][];
        for(int i=0;i<parts;i++){
            var f=Frame(22,(byte)job.slot.Value,(byte)i,56,(byte)(i==parts-1?1:0));
            buf.CopyTo(56*i,f,8,Math.Min(56,buf.Count-56*i));frames[i]=f;
        }
        return frames;
    }
    static void Unused(byte[] keys,int slot){
        for(int i=0;i<64;i+=4)AjDock.Check(keys[i]!=9||keys[i+2]!=slot,"该槽在板载方案中使用，请另选宏槽。");
    }
    static void ValidateMatrix(byte[] b){
        Require(b.Length==64&&Primary(b)&&!b.All(x=>x==255));
    }
    internal static byte[] Advanced(byte[] opt,int[] changes){
        Require(changes!=null&&changes.Length>0&&changes.Length<=14&&changes.Length%2==0);
        var q=(byte[])opt.Clone();
        var seen=new HashSet<int>();
        for(int i=0;i<changes.Length;i+=2){
            int p=changes[i],v=changes[i+1];
            Require(seen.Add(p));
            switch(p){
            case 12:Require(v==0||v==1);q[p]=(byte)((q[p]&~16)|(v<<4));break;
            case 15:Require(v>=0&&v<=50);q[p]=(byte)v;break;
            case 50:case 51:Require(v>=1&&v<=200);q[p]=(byte)v;break;
            case 40:case 42:case 46:
                Require(v>=0&&v<=3600);q[p]=(byte)v;q[p+1]=(byte)(v>>8);break;
            default:Require(false);break;
            }
        }
        Require(!opt.SequenceEqual(q));
        return q;
    }
    internal Image Special(Image before,AjJob job) {
        Require(before.id==1755&&before.fw=="2.06"&&before.opt[8]<2&&Primary(before.keys));
        Require(job.confirm=="AJ159/"+job.op);
        byte profile=before.opt[8];
        var expected=new Image{pid=before.pid,id=before.id,fw=before.fw,opt=before.opt,keys=before.keys,dpi=before.dpi};
        byte[] cmd=null;
        byte[][] frames=null;
        if(job.op=="macro"){
            frames=MacroFrames(job);
            int p=job.target.Value*4;
            Require(Known(before.keys,p));
            Unused(before.keys,job.slot.Value);
            cmd=Frame(0x50,profile,(byte)job.target.Value);
            cmd[8]=9;cmd[9]=(byte)job.mode.Value;cmd[10]=(byte)job.slot.Value;
            expected.keys=(byte[])before.keys.Clone();Array.Copy(cmd,8,expected.keys,p,4);
        } else if(job.op=="profile"){
            Require(job.target>=0&&job.target<=1&&job.target!=profile);
            cmd=Frame(5,(byte)job.target.Value);
        } else if(job.op=="tune"){
            expected.opt=Advanced(before.opt,job.changes);
            cmd=(byte[])expected.opt.Clone();cmd[0]=0x53;cmd=Frame(cmd);
        } else if(job.op=="reset"&&job.payload=="RESET AJ159 APEX")cmd=Frame(2);
        else Require(false);
        Require(Equal(before,Read()));
        if(job.op=="macro"||job.op=="profile"){
            byte other=(byte)(1-profile);
            var k=Query(0xd0,other);ValidateMatrix(k);
            if(frames!=null)Unused(k,job.slot.Value);
            else {
                var d=Query(0xd4,other);
                Require(d[1]==other&&d[3]>=1&&d[3]<=8&&d[2]<d[3]&&Dpi(Word(d,8+2*d[2]))&&Dpi(Word(d,24+2*d[2])));
                expected.keys=k;expected.dpi=d;
            }
            Require(Equal(before,Read()));
        }
        if(frames!=null){
            foreach(var f in frames){Ready(5);port.Send(f);pause(125);}
            Require(Equal(before,Read()));
        }
        Ready(5);port.Send(cmd);pause(job.op=="reset"?1000:360);
        var after=Read();
        bool sameDevice=before.id==after.id&&before.pid==after.pid&&before.fw==after.fw;
        if(job.op=="profile")Require(sameDevice&&after.opt[8]==job.target&&after.keys.SequenceEqual(expected.keys)&&after.dpi.SequenceEqual(expected.dpi));
        else if(job.op=="reset")Require(sameDevice&&Primary(after.keys));
        else AjDock.Check(Equal(expected,after),"回读不一致，请重读。已发送的部分可能生效。");
        return after;
    }
}
}

namespace Nova {
internal static partial class AjazzHid {
    static readonly object transferGate=new object();
    static volatile bool uploading;
    static int sent,total;
    static string jobId,problem,dockToken;
    static DateTime issued;
    internal static bool Transferring {get{return uploading;}}
    // A second NOVA window must never interleave reports with a transfer.
    internal static object Shared(Func<object> call){
        using(var m=new Mutex(false,@"Local\NOVA-AJ159-APEX-1759")){
            try{if(!m.WaitOne(0))return new {error="另一项黑爵操作正在进行，请稍后重试。"};}
            catch(AbandonedMutexException){m.ReleaseMutex();return new {error="上次连接异常中断，请重新读取。"};}
            try{return call();}finally{m.ReleaseMutex();}
        }
    }
    static object Status(){
        lock(transferGate)return new {id=jobId,busy=uploading,done=sent,total,problem};
    }
    static object Station(Func<AjDock,object> task){
        using(var p=AjazzPort.Open())return task(new AjDock(p,Thread.Sleep));
    }
    static void CheckToken(AjJob j){
        AjDock.Check(dockToken!=null&&j.token==dockToken&&(DateTime.UtcNow-issued).TotalSeconds<180&&j.confirm=="AJ159/"+j.op,"请重新识别底座并确认操作。");
        dockToken=null;
    }
    static object Start(AjJob job){
        var rgb=Convert.FromBase64String(job.payload);
        AjDock.Check(job.layer.HasValue,"缺少图层。");
        int layer=job.layer.Value;
        int[] ms=job.delays;
        AjDock.Validate(rgb,ms,layer);
        AjDock.Check(job.op==(ms.Length==1?"still":"gif"),"媒体类型不匹配。");
        CheckToken(job);
        lock(transferGate){
            jobId=Guid.NewGuid().ToString("N");problem=null;total=586*ms.Length;sent=0;uploading=true;
            var worker=new Thread(()=>{
                string failure=null;bool started=false;
                try {
                    Shared(()=>{
                        started=true;
                        lock(gate)return Station(d=>{
                            d.Upload(rgb,ms,layer,(n,t)=>{lock(transferGate)sent=n;});
                            d.Ready();
                            return true;
                        });
                    });
                    if(!started)failure="设备忙，未能开始传输。";
                }catch(IOException e){failure=e.Message;}
                catch(Exception){failure="传输中断，请检查连接。";}
                finally{lock(transferGate){problem=failure;uploading=false;}}
            });
            try{worker.Start();}catch{uploading=false;throw;}
            return new {id=jobId};
        }
    }
    internal static object Extra(string body,bool readOnly){
        try{
            var parser=new JavaScriptSerializer{MaxJsonLength=8500000,RecursionLimit=10};
            var j=parser.Deserialize<AjJob>(body);
            if(j.op=="status")return Status();
            if(readOnly&&j.op!="inspect")throw new IOException("只读联动版禁止写入。");
            if(uploading)return new {error="正在传输画面，请勿拔出底座。"};
            lock(gate){
                if(uploading)return new {error="画面传输尚未结束。"};
                if(j.op=="gif"||j.op=="still")return Start(j);
                return Shared(()=>{
                    if(j.op=="inspect"){
                        dockToken=null;
                        return Station(d=>{
                            int rev=d.Identify();
                            bool allow=!readOnly&&rev==0x104;
                            dockToken=allow?Guid.NewGuid().ToString("N"):null;
                            issued=DateTime.UtcNow;
                            return new {rev,readOnly,token=dockToken};
                        });
                    }
                    if(j.op=="clock"){
                        CheckToken(j);
                        return Station(d=>{
                            var clock=d.Clock();d.Ready();
                            return new {clock=clock.ToString("yyyy-MM-dd HH:mm:ss")};
                        });
                    }
                    if(j.op!="tune"&&j.op!="profile"&&j.op!="macro"&&j.op!="reset")throw new IOException("不支持此操作。");
                    AjDock.Check(lease!=null&&lease==j.token&&(DateTime.UtcNow-used).TotalMinutes<5&&Hardware.AjazzWriteReady,"连接或设备已更改，请重读。");
                    try{
                        baseline=new AjazzDevice(port,Thread.Sleep).Special(baseline,j);
                        used=DateTime.UtcNow;
                        return new {image=baseline.Render()};
                    }catch{Release();throw;}
                });
            }
        }catch(IOException e){return new {error=e.Message};}
        catch(Exception){return new {error="请求无效或设备中断。请确认连接和参数。"};}
    }
}
}
