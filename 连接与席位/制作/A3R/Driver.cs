using System;
using System.Linq;
using System.IO;
using System.Threading;
using System.Text;
using System.Security.Cryptography;
using System.Diagnostics;
using System.Collections.Generic;

namespace A3R {
internal static class Backups {
    static byte[] Mark=Encoding.ASCII.GetBytes("NOVA-A3R/0127/MAP-1\n");
    static byte[] Hash(byte[] data) {using(var h=SHA256.Create())return h.ComputeHash(data);}
    internal static string Root {get{return Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"backups");}}
    internal static byte[] Encode(byte[] data) {
        if(data.Length!=576)throw new InvalidDataException();
        var body=Mark.Concat(data).ToArray();
        return body.Concat(Hash(body)).ToArray();
    }
    internal static byte[] Decode(byte[] bytes){
        if(bytes.Length!=Mark.Length+576+32||!bytes.Take(Mark.Length).SequenceEqual(Mark)||
           !Hash(bytes.Take(Mark.Length+576).ToArray()).SequenceEqual(bytes.Skip(Mark.Length+576)))
            throw new InvalidDataException("备份型号、长度或校验码不符。");
        return bytes.Skip(Mark.Length).Take(576).ToArray();
    }
    internal static byte[] Read(string path) {
        if(new FileInfo(path).Length!=Mark.Length+576+32)throw new InvalidDataException("请选择此工具生成的 A3R 键位备份。");
        return Decode(File.ReadAllBytes(path));
    }
    internal static string Save(byte[] data){
        Directory.CreateDirectory(Root);
        string path=Path.Combine(Root,"A3R-"+DateTime.Now.ToString("yyyyMMdd-HHmmss-fff")+".a3r");
        using(var f=new FileStream(path,FileMode.CreateNew,FileAccess.Write,FileShare.None)){
            var b=Encode(data);f.Write(b,0,b.Length);f.Flush(true);
        }
        if(!Read(path).SequenceEqual(data))throw new IOException("备份复核失败，已取消写入。");
        return path;
    }
}
internal sealed class Snapshot {
    internal int Cables;
    internal bool Receiver;
    internal string Error="";
    internal byte[] Map;
    internal bool Ready {get{return Map!=null && Cables==1;}}
    internal static Snapshot Scan(bool readMap) {
        var state=new Snapshot();
        try {
            var list=Hid.List();
            state.Cables=list.Count(e=>e.Matches);
            state.Receiver=list.Any(e=>e.Receiver);
            if(state.Cables>1)state.Error="请只保留一把有线 A3R。";
            if(state.Cables==1&&readMap) {
                using(var usb=new Usb()){
                    var link=new Link(usb);link.Identify();
                    var keys=link.ReadMap();
                    if(!keys.SequenceEqual(link.ReadMap()))throw new IOException("两次读数不同，请稍后重新读取。");
                    link.Identify();
                    for(int i=0;i<keys.Length;i+=64)if(keys[i]!=0&&keys[i]!=2)throw new InvalidDataException("检测到无法安全回写的键位数据，已停止。");
                    state.Map=keys;
                }
            }
        }catch(Exception e){state.Error=e.Message;}
        return state;
    }
}
internal sealed class Driver {
    static readonly object gate=new object();
    static readonly Stopwatch sincePreview=Stopwatch.StartNew();
    static readonly Stopwatch sinceFault=Stopwatch.StartNew();
    static bool fault;
    internal static int WaitForKeys {get{return Math.Max(0,7200-(int)Math.Min(7200L,sincePreview.ElapsedMilliseconds));}}
    static void Cooldown() {if(fault) {int wait=2200-(int)Math.Min(2200L,sinceFault.ElapsedMilliseconds);if(wait>0)Thread.Sleep(wait);fault=false;}}
    internal static Snapshot Read(bool map) {
        lock(gate){Cooldown();return Snapshot.Scan(map);}
    }
    internal static string Apply(byte[] before,byte[] after) {
        lock(gate) {
            if(KeysA3.Validate(before,after)==0)throw new InvalidOperationException("没有待写入的改动。");
            Cooldown();Thread.Sleep(WaitForKeys);
            using(var usb=new Usb()){
                var link=new Link(usb);link.Identify();
                if(!link.ReadMap().SequenceEqual(before))throw new IOException("设备键位已变化。请重新读取后再编辑。");
                var file=Backups.Save(before);
                try {
                    link.SetMap(before,after);
                    if(!link.ReadMap().SequenceEqual(after))throw new IOException("二次回读与目标不符。");
                    return file;
                }catch(Exception ex) {
                    fault=true;sinceFault.Restart();
                    throw new IOException(ex.Message+"\n请先重新读取，必要时还原备份\n"+file);
                }
            }
        }
    }
    internal static byte[][] Sample(){
        lock(gate){
            Cooldown();
            using(var usb=new Usb()){
                try{
                    var link=new Link(usb);
                    var id=link.Identify();
                    var stored=link.ReadStoredColors();
                    if(!stored.SequenceEqual(link.ReadStoredColors()))
                        throw new IOException("两次读取的板载配色不同，请稍后重试。");
                    var current=link.ReadPixels();
                    if(!id.SequenceEqual(link.Identify()))
                        throw new IOException("读取期间设备或灯光表发生变化，请重新读取。");
                    return new[]{current,stored};
                }catch{fault=true;sinceFault.Restart();throw;}
            }
        }
    }
    internal static int[] VerifyCable(){
        lock(gate){
            Cooldown();Thread.Sleep(WaitForKeys);
            using(var usb=new Usb()){
                try{
                    var link=new Link(usb);
                    var id=link.Identify();
                    var m=link.ReadMap();
                    var lights=Lighting.Inspect(link);
                    if(!m.SequenceEqual(link.ReadMap())||!id.SequenceEqual(link.Identify()))
                        throw new IOException("读取期间设备或键位发生变化，请稍后重新核对。");
                    return new[]{KeysA3.All.Count(k=>BitConverter.ToUInt32(m,k.Slot*4)!=0),lights.Lit};
                }catch{fault=true;sinceFault.Restart();throw;}
            }
        }
    }
    internal static Lighting InspectLights() {
        lock(gate){
            Cooldown();Thread.Sleep(WaitForKeys);
            using(var usb=new Usb()){
                try{return Lighting.Inspect(new Link(usb));}
                catch{fault=true;sinceFault.Restart();throw;}
            }
        }
    }
    internal static string ApplyLights(Lighting original,Lighting target) {
        lock(gate){
            Cooldown();Thread.Sleep(WaitForKeys);
            using(var usb=new Usb()){
                try{return Lighting.Commit(new Link(usb),original,target);}
                catch{fault=true;sinceFault.Restart();throw;}
            }
        }
    }
    internal static void Show(byte[] pixels) {
        lock(gate){
            Cooldown();
            using(var usb=new Usb()){
                try {var link=new Link(usb);link.Identify();link.Preview(pixels);}
                catch {fault=true;sinceFault.Restart();throw;}
                finally {sincePreview.Restart();}
            }
        }
    }
}
}
