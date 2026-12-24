using System;
using System.IO;
using System.Linq;
using System.Threading;
using System.Globalization;
using System.Collections.Generic;
using System.Text.RegularExpressions;
using System.Web.Script.Serialization;
using A3R;

namespace Nova {
internal sealed class Request {
    public Dictionary<string,string> keys {get;set;}
    public string file {get;set;}
    public string ticket {get;set;}
    public string effect {get;set;}
    public string color {get;set;}
    public Dictionary<string,string> pixels {get;set;}
    public string profile {get;set;}
    public int brightness {get;set;}
}
internal static class Power {
    static readonly object gate=new object();
    internal static object Report(int cables,int radios,Level bt,int? radio,Tuple<int,DateTime> prior=null) {
        var instant=DateTime.UtcNow;
        bool conflict=cables>1 || bt.Note.Contains("多把");
        var mode=conflict?"ambiguous":cables==1?"usb":bt.Connected?"bluetooth":radios==1?"radio":radios>1?"ambiguous":"offline";
        int? value=mode=="bluetooth"?bt.Percent:mode=="radio"&&radio>=0&&radio<=100?radio:null;
        bool recent=prior!=null&&prior.Item1>=0&&prior.Item1<=100&&prior.Item2.Kind==DateTimeKind.Utc&&
            prior.Item2<=instant&&(instant-prior.Item2).TotalHours<24;
        bool cached=mode=="radio"&&!value.HasValue&&recent;
        bool stamped=mode=="bluetooth"&&recent&&value==prior.Item1&&bt.Note.StartsWith("Windows");
        bool direct=mode=="bluetooth"&&value.HasValue&&bt.Note==Battery.Direct;
        return new {ok=true,mode=mode,percent=value,cable=cables==1&&!conflict,receiver=radios==1,bluetooth=bt.Connected,
            origin=mode=="bluetooth"?bt.Note:mode=="radio"?(value.HasValue?"Windows 接收器电量":"接收器未提供电量"):mode=="usb"?"USB · A3R 1.27":mode=="ambiguous"?"检测到多把同型号键盘":bt.Note,
            checkedAt=instant.ToString("o"),direct=direct,reportedAt=direct?bt.Checked.ToUniversalTime().ToString("o"):stamped?prior.Item2.ToString("o"):null,
            previous=cached?(int?)prior.Item1:null,previousAt=cached?prior.Item2.ToString("o"):null};
    }
    public static object Status(bool refresh=false) {
        lock(gate){
            var list=Hid.List();
            int cables=list.Count(ep=>ep.Matches),radios=list.Count(ep=>ep.Receiver);
            var task=Battery.Check(refresh,cables==0);
            var bt=task.Wait(6900)?task.Result:new Level("蓝牙查询超时");
            return Report(cables,radios,bt,radios==1&&cables==0&&!bt.Connected?Battery.ReceiverLevel():null,
                cables==0&&!bt.Connected&&radios==1?Battery.History():cables==0&&bt.Connected&&bt.Note!=Battery.Direct?Battery.StampedBluetooth():null);
        }
    }
}
internal static class Panel {
    static readonly object gate=new object();
    static byte[] before,after;
    static DateTime until;
    static string ticket;
    static Lighting priorLights,nextLights;
    static bool lightingTicket;
    static readonly string[] rows={
        "Escape F1 F2 F3 F4 F5 F6 F7 F8 F9 F10 F11 F12 Delete",
        "Backquote Digit1 Digit2 Digit3 Digit4 Digit5 Digit6 Digit7 Digit8 Digit9 Digit0 Minus Equal Backspace Home",
        "Tab KeyQ KeyW KeyE KeyR KeyT KeyY KeyU KeyI KeyO KeyP BracketLeft BracketRight Backslash PageUp",
        "CapsLock KeyA KeyS KeyD KeyF KeyG KeyH KeyJ KeyK KeyL Semicolon Quote Enter PageDown",
        "ShiftLeft KeyZ KeyX KeyC KeyV KeyB KeyN KeyM Comma Period Slash ShiftRight ArrowUp",
        "ControlLeft MetaLeft AltLeft Space AltRight Fn ControlRight ArrowLeft ArrowDown ArrowRight"
    };
    internal static readonly Dictionary<string,Key> ids=MakeKeys();
    static Dictionary<string,Key> MakeKeys(){
        var result=new Dictionary<string,Key>(StringComparer.Ordinal);
        for(int i=0;i<rows.Length;i++){
            var a=rows[i].Split(' ');
            if(a.Length!=KeysA3.Rows[i].Length)throw new InvalidDataException();
            for(int j=0;j<a.Length;j++)result.Add(a[j],KeysA3.Rows[i][j]);
        }
        string[] more={"End","Insert","PrintScreen","ScrollLock","Pause","copy","paste","cut","undo","redo","selectAll","save","find"};
        Key[] aliases=KeysA3.Targets.Where(k=>k.Slot<0).ToArray();
        if(aliases.Length!=more.Length)throw new InvalidDataException();
        for(int i=0;i<more.Length;i++)result.Add(more[i],aliases[i]);
        return result;
    }
    internal static byte[] Compose(byte[] basis,Dictionary<string,string> edits) {
        if(edits==null || edits.Count==0 || edits.Count>80)throw new InvalidDataException("请先选择要改的键位。");
        var m=(byte[])basis.Clone();
        foreach(var pair in edits) {
            Key k,t;
            if(!ids.TryGetValue(pair.Key,out k)||k.Slot<1||!k.Editable||pair.Value==null||!ids.TryGetValue(pair.Value,out t)||!t.Editable)
                throw new InvalidDataException("方案包含仅可预览的功能，请移除这些改动后再写入。");
            KeysA3.Set(m,k,t);
        }
        KeysA3.Validate(basis,m);
        return m;
    }
    static string Title(byte[] data,Key key){
        var value=KeysA3.Lookup(data,key);
        return value==null?"自定义":value.Name;
    }
    static string[] Summary(byte[] data,byte[] original){
        return KeysA3.All.Where(k=>k.Editable && BitConverter.ToUInt32(data,4*k.Slot)!=BitConverter.ToUInt32(original,4*k.Slot))
            .Select(k=>k.Name+"　"+Title(original,k)+" → "+Title(data,k)).ToArray();
    }
    static string[] Names(){
        if(!Directory.Exists(Backups.Root))return new string[0];
        return Directory.GetFiles(Backups.Root,"A3R-*.a3r",SearchOption.TopDirectoryOnly).Select(Path.GetFileName)
            .Where(n=>Regex.IsMatch(n,@"^A3R-[0-9]{8}-[0-9]{6}-(?:[0-9]{3}|original)\.a3r$")).OrderByDescending(n=>n).ToArray();
    }
    static byte[] Current(){
        Thread.Sleep(Driver.WaitForKeys);
        var d=Driver.Read(true);
        if(!d.Ready)throw new IOException(d.Error!=""?d.Error:"请连接一把有线 A3R 1.27 后再试。");
        return d.Map;
    }
    internal static byte[] Pixels(Request r){
        const string hex=@"\A#[0-9a-fA-F]{6}\z";
        if(r.color==null || !Regex.IsMatch(r.color,hex) || r.brightness<0 || r.brightness>100)
            throw new InvalidDataException("请检查颜色或亮度。");
        if(r.effect=="off")return Link.Solid(0,0,0);
        Func<string,int,int> c=(s,i)=>(int)Math.Round(int.Parse(s.Substring(i,2),NumberStyles.HexNumber,CultureInfo.InvariantCulture)*r.brightness/100.0,MidpointRounding.AwayFromZero);
        if(r.effect=="custom"){
            if(r.pixels==null || r.pixels.Count>KeysA3.All.Length)
                throw new InvalidDataException("请检查逐键灯光设置。");
            // The client sends physical key names, never raw firmware indexes.
            // A blank canvas is a valid all-off frame. The knob has no address.
            var frame=Link.Solid(0,0,0);
            foreach(var entry in r.pixels){
                Key k;
                if(!ids.TryGetValue(entry.Key,out k)||k.Slot<=0||k.Slot>=128||entry.Value==null||!Regex.IsMatch(entry.Value,hex))
                    throw new InvalidDataException("此灯位或颜色不支持，已停止发送。");
                for(int j=0;j<3;j++)frame[k.Slot*4+1+j]=(byte)c(entry.Value,1+2*j);
            }
            return frame;
        }
        if(r.effect!="solid" && r.effect!="rainbow")throw new InvalidDataException("此动态效果仅支持屏幕预览。");
        if(r.effect=="solid")return Link.Solid(c(r.color,1),c(r.color,3),c(r.color,5));
        var colors=new[]{"#FF345D","#FF5942","#FE9536","#FFD649","#BEFA57","#6BDF74","#28DBA1","#36D4D9","#4AA9FF","#4A79FA","#855CFF","#B652F5","#E14ADB","#FF5591","#FF5069"};
        var p=Link.Solid(0,0,0);
        foreach(var k in KeysA3.All){
            string color=colors[(k.Slot-1)%18%colors.Length];
            for(int j=0;j<3;j++)p[4*k.Slot+1+j]=(byte)c(color,1+j*2);
        }
        return p;
    }
    internal static Dictionary<string,string> Colors(byte[] data,bool stored){
        if(data==null||data.Length!=(stored?576:512))throw new InvalidDataException("键盘灯光数据不完整。");
        for(int i=0;i<data.Length;i+=4){
            if(stored&&i==572&&data[i]==0&&data[i+1]==0&&data[i+2]==0xaa&&data[i+3]==0x55)continue;
            if(data[i]==i/4)continue;
            if(stored&&BitConverter.ToUInt32(data,i)==0)continue;
            throw new InvalidDataException("键盘灯位顺序不匹配，请重读。");
        }
        var result=new Dictionary<string,string>();
        foreach(var e in ids){
            int slot=e.Value.Slot;
            if(slot<=0)continue;
            int i=slot*4;
            if((data[i+1]|data[i+2]|data[i+3])==0)continue;
            result.Add(e.Key,String.Format("#{0:x2}{1:x2}{2:x2}",data[i+1],data[i+2],data[i+3]));
        }
        return result;
    }
    internal static object Stage(byte[] original,byte[] desired) {
        int count=KeysA3.Validate(original,desired);
        if(count==0)throw new InvalidDataException("当前板载键位已经和目标一致。");
        lightingTicket=false;before=original;after=desired;until=DateTime.UtcNow.AddSeconds(60);
        ticket=Guid.NewGuid().ToString("N");
        return new {ok=true,ticket=ticket,changes=Summary(after,before)};
    }
    internal static void Consume(string t,bool lamps=false) {
        if(lightingTicket!=lamps||ticket==null||t!=ticket||DateTime.UtcNow>until)throw new InvalidDataException("确认已过期，请重新核对。");
        ticket=null;
    }
    public static object Run(string op,string payload){
        var r=new JavaScriptSerializer{MaxJsonLength=8192,RecursionLimit=5}.Deserialize<Request>(payload);
        if(r==null || r.profile!="usb")throw new InvalidDataException("请先选择与 USB 有线连接匹配的方案。");
        if(!Monitor.TryEnter(gate))throw new IOException("上一项操作正在进行，请稍候。");
        try {
            if(op=="lampApply"){
                Consume(r.ticket,true);
                var saved=Driver.ApplyLights(priorLights,nextLights);
                return new {ok=true,backup=saved,empty=nextLights.Empty,lit=nextLights.Lit};
            }
            if(op=="apply"){
                Consume(r.ticket);
                var path=Driver.Apply(before,after);
                return new {ok=true,backup=Path.GetFileName(path),changes=Summary(after,new byte[576])};
            }
            ticket=null;
            if(op=="inspect"){
                var counts=Driver.VerifyCable();
                return new {ok=true,model="A3R RGB",version="1.27",keys=counts[0],lit=counts[1],checkedAt=DateTime.UtcNow.ToString("o")};
            }
            if(op=="lampFiles")return new {ok=true,files=Lighting.Names()};
            if(op=="lampPlan"||op=="lampRestore"){
                bool restoring=op=="lampRestore";
                if(!restoring&&r.effect!="custom")throw new InvalidDataException("请选择逐键自定义。");
                nextLights=restoring?Lighting.Load(r.file):Lighting.FromFrame(Pixels(r));
                priorLights=Driver.InspectLights();
                if(priorLights.Equal(nextLights)&&nextLights.Empty)
                    throw new InvalidDataException("当前的板载配色与备份一致。");
                lightingTicket=true;ticket=Guid.NewGuid().ToString("N");until=DateTime.UtcNow.AddSeconds(60);
                return new {ok=true,ticket=ticket,previous=priorLights.Lit,lit=nextLights.Lit,
                    colors=Colors(nextLights.Table,true),restoring=restoring,empty=nextLights.Empty,
                    same=priorLights.Equal(nextLights)};
            }
            if(op=="sample"){
                var frames=Driver.Sample();
                var current=Colors(frames[0],false);
                Dictionary<string,string> saved=null;
                try{saved=Colors(frames[1],true);}catch(InvalidDataException){}
                return new {ok=true,current=current,stored=saved};
            }
            if(op=="light"){Driver.Show(Pixels(r));return new {ok=true};}
            if(op=="files")return new {ok=true,files=Names()};
            if(op=="read")return new {ok=true,changes=Summary(Current(),new byte[576])};
            if(op=="stage"){
                var m=Current();
                return Stage(m,Compose(m,r.keys));
            }
            if(op=="restore"){
                if(!Names().Contains(r.file))throw new InvalidDataException("找不到此备份。");
                var map=Backups.Read(Path.Combine(Backups.Root,r.file));
                return Stage(Current(),map);
            }
            throw new InvalidDataException("请刷新页面。");
        }finally{ Monitor.Exit(gate); }
    }
}
}
