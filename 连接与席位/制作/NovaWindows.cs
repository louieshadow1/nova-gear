// Windows launcher. Local status for both keyboards and the mouse, device-specific operations only.
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Net;
using System.Net.Sockets;
using System.Diagnostics;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Windows.Devices.Enumeration;

namespace Nova {
  partial class Hardware {
    class Unit {
      internal Guid container;
      internal string btPath;
      internal bool mouse,keys,bt,usb,bx,bxBt,nkUsb,nkBt,ajRadio,ajUsb;
    }
    static T Read<T>(Windows.Foundation.IAsyncOperation<T> op) {
      try {
        for(int n=0;n<250 && (int)op.Status==0;n++) Thread.Sleep(10);
        if((int)op.Status==0) {op.Cancel(); throw new TimeoutException();}
        return op.GetResults();
      } finally {op.Close();}
    }
    static string LocalKey(Guid id) {
      using(var h=SHA256.Create()) return BitConverter.ToString(h.ComputeHash(Encoding.UTF8.GetBytes("NOVA.device.1/"+id.ToString("N"))),0,12).Replace("-","").ToLowerInvariant();
    }
    static void Interfaces(Dictionary<Guid,Unit> units, bool keyboard) {
      string iid=keyboard?"884B96C3-56EF-11D1-BC8C-00A0C91405DD":"378DE44C-56EF-11D1-BC8C-00A0C91405DD";
      var list=Read(DeviceInformation.FindAllAsync("System.Devices.InterfaceClassGuid:=\"{"+iid+"}\" AND System.Devices.InterfaceEnabled:=System.StructuredQueryType.Boolean#True",
        new[]{"System.Devices.ContainerId","System.Devices.DeviceInstanceId"}));
      foreach (var d in list) {
        object v,raw; Guid cid;
        if(!d.Properties.TryGetValue("System.Devices.ContainerId",out v)||v==null||!Guid.TryParse(v.ToString(),out cid)||cid==Guid.Empty) continue;
        string path=d.Properties.TryGetValue("System.Devices.DeviceInstanceId",out raw)?Convert.ToString(raw).ToUpperInvariant():"";
        if(path.StartsWith("ROOT\\")||path.StartsWith("RDP")||path.StartsWith("ACPI\\"))continue;
        Unit u;
        if(!units.TryGetValue(cid,out u)) units[cid]=u=new Unit{container=cid};
        u.bt|=path.Contains("BTH")||path.Contains("00001812-")||path.Contains("00001124-");
        u.nkUsb|=keyboard&&path.StartsWith(@"HID\VID_320F&PID_5043&MI_");
        u.nkBt|=keyboard&&path.Contains("00001812-0000-1000-8000-00805F9B34FB")&&path.Contains("VID&02093A_PID&2801_REV&0001");
        u.bxBt|=BasiliskHid.BluetoothId(path);
        u.bt|=u.bxBt;
        if(!keyboard&&u.bt)u.btPath=path;
        u.usb|=path.Contains("VID_");
        u.ajRadio|=path.StartsWith(@"HID\VID_3151&PID_5007&MI_");
        u.ajUsb|=path.StartsWith(@"HID\VID_3151&PID_4026&MI_");
        u.bx|=path.StartsWith(@"HID\VID_1532&PID_0083&MI_");u.keys|=keyboard;u.mouse|=!keyboard;
      }
    }
    public static volatile bool BasiliskBluetooth, BasiliskEnumerationReady, BasiliskOneRadio;
    public static volatile bool AjazzWriteReady;
    public static volatile int BasiliskLevel=-1;
    public static object[] Snapshot(bool more,out bool accessories) {
      accessories=false;
      bool bluetooth=false,ajBt=false;int level=-1,ajLines=0;
      int bxRadios=0;var units=new Dictionary<Guid,Unit>();
      Interfaces(units,true);Interfaces(units,false);
      var rows=new List<object>();
      foreach(var u in units.Values) {
        var d=Read(DeviceInformation.CreateFromIdAsync(u.container.ToString("B"),
          new[]{"System.Devices.Connected","System.Devices.CategoryIds","System.Devices.ModelName"},DeviceInformationKind.DeviceContainer));
        object state,cats;
        if(d==null||!d.Properties.TryGetValue("System.Devices.Connected",out state)||!(state is bool)||!(bool)state)continue;
        var group=d.Properties.TryGetValue("System.Devices.CategoryIds",out cats)?cats as string[]:null;
        if(group!=null&&group.Any(c=>c.StartsWith("Computer.",StringComparison.OrdinalIgnoreCase)||c=="Computer")) continue;
        string name=d.Name??"";
        // Do not transmit raw interface paths, serial numbers, BT addresses or container GUIDs.
        if(name.IndexOfAny(new char[]{'\\','/','{','}'})>=0 || name.Length>68 || name.Length==0)name="HID";
        var n=name.ToLowerInvariant();
        bool wireless=n.Contains("2.4")||n.Contains("2,4")||n.Contains("dongle")||n.Contains("receiver")||n.Contains("接收器");
        var transport=(u.bt||n.Contains("bluetooth")||n.Contains("蓝牙"))?"bluetooth":wireless?"radio":u.usb?"usb":"hid";
        var type=u.keys&&u.mouse?"combo":u.keys?"keyboard":"mouse";
        string model=null;
        if(u.mouse&&n.Contains("basilisk")&&(n.Contains("basilisk x")||n.Contains("basiliskx")))model="basilisk-x";
        if(u.keys&&n.Contains("a3")&&(n.Contains("james")||n.Contains("贱驴")||n.Contains("瑰奇")))model="a3-rosy";
        var compact=n.Replace(" ","").Replace("-","").Replace("_","");
        if(u.keys&&n.Contains("980")&&(n.Contains("nautilus")||n.Contains("鹦鹉螺")))model="nautilus-980";
        if(u.keys&&(n=="a3r"||n=="jamesdonkey a3r"||n=="a3r-u")){
            model="a3-rosy";type="keyboard";
            if(n=="a3r-u")transport="radio";
        }
        bool keyboardMatch=(u.nkUsb&&!u.bt)||(u.nkBt&&System.Text.RegularExpressions.Regex.IsMatch(n,@"^ble keyboard-[123]$"));
        if(keyboardMatch){model="nautilus-980";type="keyboard";transport=u.nkBt?"bluetooth":"usb";}
        if(u.mouse&&compact.Contains("aj159apex"))model="aj159-apex";
        // This is only a hint for display. Opening the driver requires a matching vendor
        // collection and a separate ID reply. Manual bindings never grant write access.
        if(u.mouse&&!u.bt&&(u.ajRadio||u.ajUsb)){
            transport=u.ajRadio?"radio":"usb";
            ajLines++;
            if(compact.Contains("ajazz")||compact.Contains("黑爵"))model="aj159-apex";
        }
        if(u.mouse&&u.bt&&compact.Contains("aj159"))ajBt=true;
        if(u.bx&&u.mouse&&!u.bt){bxRadios++;model="basilisk-x";transport="radio";}
        if(u.mouse&&u.bt&&(u.bxBt||compact.Contains("basiliskx")||compact.Contains("巴塞利斯蛇x极速版")))model="basilisk-x";
        if(model=="basilisk-x"&&transport=="bluetooth"){
            level=bluetooth ? -1 : BasiliskHid.BluetoothLevel(u.btPath);
            bluetooth=true;
        }
        rows.Add(new {key=LocalKey(u.container),name=name,type=type,transport=transport,model=model,keyboardMatch=keyboardMatch});
      }
      if(more){
        try {
          rows.AddRange(Accessories(new HashSet<Guid>(units.Keys)));
          accessories=true;
        } catch(Exception) {
          // A partial scan does not invalidate the keyboard and mouse sample.
          // No partial extras are published. The UI keeps their last positions.
        }
      }
      AjazzWriteReady=ajLines==1&&!ajBt;
      BasiliskOneRadio=bxRadios==1;BasiliskBluetooth=bluetooth;BasiliskLevel=level;return rows.ToArray();
    }
  }

  class Host {
    static byte[] page;
    static string key,host;
    static readonly JavaScriptSerializer js=new JavaScriptSerializer();
    static volatile bool exit;
    static volatile string snapshot="{\"ok\":false,\"waiting\":true}";
    static int serial;
    static bool check,ajReadOnly;
    static long accessoriesUntil;
    static void Observe() {
      while(!exit) {
        try {
          bool accessories;
          var devices=Hardware.Snapshot(Interlocked.Read(ref accessoriesUntil)>DateTime.UtcNow.Ticks,out accessories);
          snapshot=js.Serialize(new {ok=true,seq=++serial,devices=devices,accessories=accessories,basiliskLevel=Hardware.BasiliskLevel});
          Hardware.BasiliskEnumerationReady=true;
        }
        catch {Hardware.AjazzWriteReady=false;Hardware.BasiliskEnumerationReady=false;snapshot="{\"ok\":false,\"waiting\":false}";}
        AjazzHid.Expire(); BasiliskHid.Expire(); Thread.Sleep(1100);
      }
    }
    static string Serialize(object data){return new JavaScriptSerializer().Serialize(data);}
    static long touched=DateTime.UtcNow.Ticks;
    static void Touch(){Interlocked.Exchange(ref touched,DateTime.UtcNow.Ticks);}
    static readonly object statusLock=new object();
    static string nkStatus;
    static DateTime nkSample;
    static string NautilusStatus(bool force) {
        lock(statusLock) {
            if(force||nkStatus==null||(DateTime.UtcNow-nkSample).TotalSeconds>=3) {
                nkStatus=Serialize(Laoxue980.Hardware.Status().GetAwaiter().GetResult());
                nkSample=DateTime.UtcNow;
            }
            return nkStatus;
        }
    }
    // This is the same single-instance guard as NOVA GEAR 1.4. Share it only during hardware operations.
    static object RunA3(string op,string body){
        bool owned;
        using(var guard=new Mutex(true,@"Local\NOVA-A3R-0127-Console",out owned)){
            if(!owned)throw new InvalidOperationException("贱驴独立控制台正在使用设备。请关闭独立版页面，等它退出后再试。");
            try {return Panel.Run(op,body);}
            finally {guard.ReleaseMutex();}
        }
    }
    static string ReadBody(Stream stream,int length) {
        var data=new byte[length];
        for(int n=0;n<length;){
            int got=stream.Read(data,n,length-n);
            if(got<=0)throw new EndOfStreamException();
            n+=got;
        }
        return new UTF8Encoding(false,true).GetString(data);
    }
    static string Line(Stream s){
        var b=new StringBuilder();
        while(b.Length<4096){
            int c=s.ReadByte();
            if(c<0)throw new EndOfStreamException();
            if(c==10)return b.ToString().TrimEnd('\r');
            if(c==0||c>=128)throw new InvalidDataException();
            b.Append((char)c);
        }
        throw new InvalidDataException();
    }
    static void Reply(Stream stream,byte[] body,bool html=false,int code=200){
        var h=Encoding.ASCII.GetBytes("HTTP/1.1 "+(code==200?"200 OK":"403 Forbidden")+"\r\nContent-Type: "+(html?"text/html":"application/json")+"; charset=utf-8\r\nCache-Control: no-store\r\nReferrer-Policy: no-referrer\r\nX-Frame-Options: DENY\r\nX-Content-Type-Options: nosniff\r\nCross-Origin-Resource-Policy: same-origin\r\nContent-Security-Policy: default-src 'none'; base-uri 'none'; form-action 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; img-src data: blob:; frame-ancestors 'none'\r\nContent-Length: "+body.Length+"\r\nConnection: close\r\n\r\n");
        stream.Write(h,0,h.Length);stream.Write(body,0,body.Length);
    }
    static void Deny(Stream s){Reply(s,Encoding.UTF8.GetBytes("{\"ok\":false}"),false,403);}
    static void Handle(TcpClient client){
        using(client)try {
            client.ReceiveTimeout=3500;client.SendTimeout=12000;
            using(var s=new BufferedStream(client.GetStream(),8192)){
                var line=Line(s).Split(' ');
                if(line.Length!=3||line[2]!="HTTP/1.1"||!line[1].StartsWith(key,StringComparison.Ordinal)){Deny(s);return;}
                string route=line[1].Substring(key.Length);
                bool ours=false,origin=false,header=false,json=false,device=false,ajazz=false,done=false,refreshA3=false,more=false;
                var seen=new HashSet<string>();
                int length=-1;
                for(int n=0;n<60;n++){
                    string raw=Line(s);
                    if(raw.Length==0){done=true;break;}
                    int i=raw.IndexOf(':');
                    if(i<1){Deny(s);return;}
                    string name=raw.Substring(0,i).ToLowerInvariant(),v=raw.Substring(i+1).Trim();
                    if(name.Trim()!=name){Deny(s);return;}
                    if(name=="x-nova-accessories"||name=="x-nova-refresh"||name=="x-nova-a3r"||name=="x-nova-device"||name=="content-type"){
                        if(!seen.Add(name)){Deny(s);return;}
                    }
                    if(name=="x-nova-device"){device=v=="1532-0083";ajazz=v=="3151-AJ159";}
                    if(name=="host"){if(ours||v!=host){Deny(s);return;}ours=true;}
                    if(name=="origin"){if(origin||v!="http://"+host){Deny(s);return;}origin=true;}
                    if(name=="x-nova-accessories")more=v=="display-v1";
                    if(name=="x-nova-refresh")refreshA3=v=="battery";
                    if(name=="x-nova-a3r")header=v=="panel-v1";
                    if(name=="content-type")json=v=="application/json";
                    if(name=="transfer-encoding"){Deny(s);return;}
                    if(name=="content-length"&&(length!=-1||!int.TryParse(v,out length)||length<0||length>(route=="bx-desktop"?65536:route=="basilisk"?153:route=="aj159"?121:route=="aj159plus"?8500000:8192))){Deny(s);return;}
                }
                if(!ours||!done){Deny(s);return;}
                string result;
                if(line[0]=="GET" && length<=0){
                    if(route==""){Touch();Reply(s,page,true);return;}
                    if(route=="devices"){
                        if(more)Interlocked.Exchange(ref accessoriesUntil,DateTime.UtcNow.AddSeconds(8).Ticks);
                        result=snapshot;
                    }
                    else if(route=="nk980/status"||route=="nk980/status?refresh=1"){
                        try {result=NautilusStatus(route.EndsWith("?refresh=1"));}
                        catch {result=Serialize(new {ok=false,message="暂时无法读取鹦鹉螺状态。"});}
                    }
                    else if(route=="a3r/status"){
                        try {result=Serialize(Power.Status(refreshA3));}catch{result=Serialize(new {ok=false,message="无法读取当前连接，请稍后刷新。"});}
                    }else if(check&&route=="end-test"){exit=true;result="{}";}
                    else {Deny(s);return;}
                }else if(line[0]=="POST" && !check && origin && device && !header && route=="basilisk" && length>0){
                    result=Serialize(BasiliskHid.Request(ReadBody(s,length)));
                }else if(line[0]=="POST" && !check && origin && device && !seen.Contains("x-nova-a3r") && json && route=="bx-desktop" && length>0){
                    result=Serialize(BasiliskDesktop.Request(ReadBody(s,length)));
                }else if(line[0]=="POST" && (!check||ajReadOnly) && origin && ajazz && !seen.Contains("x-nova-a3r") && route=="aj159" && length>0){
                    string body=ReadBody(s,length);
                    if(ajReadOnly && body!="read" && !(body.Length==38&&body.EndsWith("/close",StringComparison.Ordinal))){Deny(s);return;}
                    result=Serialize(AjazzHid.Shared(()=>AjazzHid.Request(body,ajReadOnly)));
                }else if(line[0]=="POST" && (!check||ajReadOnly) && origin && ajazz && !seen.Contains("x-nova-a3r") && json && route=="aj159plus" && length>0){
                    string body=ReadBody(s,length);
                    if(ajReadOnly && body!="{\"op\":\"inspect\"}" && body!="{\"op\":\"status\"}"){Deny(s);return;}
                    result=Serialize(AjazzHid.Extra(body,ajReadOnly));
                }else if(line[0]=="POST" && !check && origin && header && !seen.Contains("x-nova-device") && json && length>0 &&
                    Array.IndexOf(new[]{"a3r/stage","a3r/apply","a3r/restore","a3r/light","a3r/files","a3r/read","a3r/sample",
                        "a3r/inspect","a3r/lampPlan","a3r/lampFiles","a3r/lampRestore","a3r/lampApply"},route)>=0) {
                    Touch();
                    try {result=Serialize(RunA3(route.Substring(4),ReadBody(s,length)));}
                    catch(Exception e){
                        string msg=(e is IOException || e is InvalidDataException || e is InvalidOperationException)?e.Message:"操作中断，请检查 USB 连接和备份目录。";
                        result=Serialize(new {ok=false,message=msg});
                    }
                }else {Deny(s);return;}
                Touch();Reply(s,Encoding.UTF8.GetBytes(result));
            }
        }catch(Exception){/* Closed tab or malformed local request. */}
    }
    [MTAThread]
    static int Main(string[] args) {
      ajReadOnly=args.Length==1 && args[0]=="--aj159-readonly";
      bool appWindow=args.Length==1 && args[0]=="--nova-app";
      check=ajReadOnly || (args.Length==1 && args[0]=="--test");
      try{
        if(args.Length==1 && args[0]=="--probe"){
          bool extra;Console.WriteLine("NOVA external containers: "+Hardware.Snapshot(false,out extra).Length);return 0;
        }
        using(var stream=typeof(Host).Assembly.GetManifestResourceStream("app.html"))
        using(var memory=new MemoryStream()){stream.CopyTo(memory);page=memory.ToArray();}
        bool dock=args.Length==1&&args[0]=="--aj159";
        var listener=new TcpListener(IPAddress.Loopback,check?0:appWindow?48773:48771);
        listener.ExclusiveAddressUse=true;
        try{listener.Start(16);}
        catch(SocketException){
            if(!dock)throw;
            listener.Stop();
            listener=new TcpListener(IPAddress.Loopback,48772);
            listener.ExclusiveAddressUse=true;listener.Start(16);
        }
        try {
          host="127.0.0.1:"+((IPEndPoint)listener.LocalEndpoint).Port;
          key="/"+Guid.NewGuid().ToString("N")+"/";
          var url="http://"+host+key;
          var monitor=new Thread(Observe);monitor.IsBackground=true;monitor.Start();
          // The app launches this child with private, redirected pipes. No new HTTP routes.
          if(appWindow) {
            var lifetime=new Thread(new ThreadStart(delegate() {
              try {Console.ReadLine();} catch(IOException) {}
              exit=true;
            }));
            lifetime.IsBackground=true;
            lifetime.Start();
          }
          if(check||appWindow){Console.WriteLine(url);Console.Out.Flush();}
          else Process.Start(new ProcessStartInfo(url+(dock?"#aj159-dock":"")){UseShellExecute=true});
          while((!exit||appWindow&&AjazzHid.Transferring)&&(appWindow||AjazzHid.Transferring||(DateTime.UtcNow.Ticks-Interlocked.Read(ref touched))<TimeSpan.FromSeconds(check?90:160).Ticks)){
            if(listener.Pending()){
              var c=listener.AcceptTcpClient();ThreadPool.QueueUserWorkItem(_=>Handle(c));
            } else Thread.Sleep(30);
          }
        } finally {exit=true;listener.Stop();}
        return 0;
      } catch(Exception e) {
        if(check||args.Length>0)Console.Error.WriteLine(e.GetType().Name);
        else if(e is SocketException)MessageBox.Show("NOVA 联动版已经运行，或本机端口被占用。请先查看浏览器已开的 NOVA 页面。","NOVA");
        else MessageBox.Show("未能启动本地设备联动。可继续使用单文件体验版。","NOVA");
        return 1;
      }
    }
  }
}
