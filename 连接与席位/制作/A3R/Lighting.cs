using System;
using System.Linq;
using System.IO;
using System.Text;
using System.Security.Cryptography;
using System.Threading;
namespace A3R {
// A3R RGB 0127 only. The color bank and lighting mode are distinct from
// the volatile 128-pixel frame. No key or opaque device pages are replayed.
internal sealed class Lighting {
    internal readonly byte[] Table,Mode;
    internal Lighting(byte[] table,byte[] mode) {
        ValidateTable(table);ValidateMode(mode);
        Table=(byte[])table.Clone();Mode=(byte[])mode.Clone();
    }
    internal static void ValidateTable(byte[] t) {
        if(t==null||t.Length!=576)throw new InvalidDataException("板载配色长度异常。");
        for(int i=0;i<144;i++){
            int p=4*i;
            if(i==143&&t[p]==0&&t[p+1]==0&&t[p+2]==0xaa&&t[p+3]==0x55)continue;
            if(BitConverter.ToUInt32(t,p)==0)continue;
            if(t[p]!=i || !KeysA3.All.Any(k=>k.Slot==i))
                throw new InvalidDataException("发现未知灯位，无法安全覆盖板载配色。");
        }
    }
    internal static void ValidateMode(byte[] b) {
        if(b==null||b.Length!=64)throw new InvalidDataException("灯效设置长度异常。");
        if(b.All(x=>x==0))return;
        if(b[0]!=0x80||b[8]>1||b[9]>16||b[10]>16||b[11]>2||b[14]!=0xaa||b[15]!=0x55||
           b.Skip(16).Any(x=>x!=0)||b.Skip(4).Take(4).Any(x=>x!=0)||b[12]!=0||b[13]!=0)
            throw new InvalidDataException("当前灯效设置含未识别的字段，已停止保存。");
    }
    internal static Lighting FromFrame(byte[] pixels) {
        if(pixels==null||pixels.Length!=512)throw new InvalidDataException("灯光帧不完整。");
        var colors=new byte[576];
        foreach(var k in KeysA3.All){
            int p=k.Slot*4;
            if(pixels[p]!=k.Slot)throw new InvalidDataException("灯位编号不符。");
            Array.Copy(pixels,p,colors,p,4);
        }
        colors[574]=0xaa;colors[575]=0x55;
        var mode=new byte[64];
        mode[0]=0x80;mode[9]=mode[10]=15;mode[14]=0xaa;mode[15]=0x55;
        var result=new Lighting(colors,mode);
        if(result.Lit==0)throw new InvalidDataException("请先点亮至少一个键，并将亮度调高。");
        return result;
    }
    internal bool Empty {get{return Mode.All(x=>x==0);}}
    internal int Lit {get{return KeysA3.All.Count(k=>BitConverter.ToUInt32(Table,k.Slot*4)>255);}}
    internal bool Equal(Lighting b){return b!=null&&Table.SequenceEqual(b.Table)&&Mode.SequenceEqual(b.Mode);}
    internal static Lighting Read(Link b) {return new Lighting(b.ReadStoredColors(),b.ReadLights());}
    internal static Lighting Inspect(Link b) {
        var identity=b.Identify();var a=Read(b);
        if(!a.Equal(Read(b))||!identity.SequenceEqual(b.Identify()))
            throw new IOException("两次读取不一致，请重新核对键盘。");
        return a;
    }
    static readonly byte[] Mark=Encoding.ASCII.GetBytes("NOVA-A3R/0127/LIGHT-1\n");
    static byte[] Digest(byte[] bytes){using(var h=SHA256.Create())return h.ComputeHash(bytes);}
    internal byte[] Encode(){
        var data=Mark.Concat(Table).Concat(Mode).ToArray();
        return data.Concat(Digest(data)).ToArray();
    }
    internal static Lighting Decode(byte[] b){
        int n=Mark.Length+640;
        if(b==null||b.Length!=n+32||!b.Take(Mark.Length).SequenceEqual(Mark)||
           !b.Skip(n).SequenceEqual(Digest(b.Take(n).ToArray())))
            throw new InvalidDataException("A3R 灯光备份校验失败。");
        return new Lighting(b.Skip(Mark.Length).Take(576).ToArray(),b.Skip(Mark.Length+576).Take(64).ToArray());
    }
    internal static Lighting Load(string name){
        if(!Names().Contains(name))throw new InvalidDataException("找不到所选灯光备份。");
        var path=Path.Combine(Backups.Root,name);
        if(new FileInfo(path).Length!=Mark.Length+672)throw new InvalidDataException("灯光备份大小不符。");
        return Decode(File.ReadAllBytes(path));
    }
    internal static string[] Names(){
        return !Directory.Exists(Backups.Root)?new string[0]:
            Directory.GetFiles(Backups.Root,"A3R-*.a3l").Select(Path.GetFileName)
                .Where(n=>System.Text.RegularExpressions.Regex.IsMatch(n,@"\AA3R-\d{8}-\d{6}-\d{3}-[a-f0-9]{8}\.a3l\z"))
                .OrderByDescending(n=>n).ToArray();
    }
    internal string Save(){
        Directory.CreateDirectory(Backups.Root);
        string name="A3R-"+DateTime.Now.ToString("yyyyMMdd-HHmmss-fff",System.Globalization.CultureInfo.InvariantCulture)+"-"+Guid.NewGuid().ToString("N").Substring(0,8)+".a3l";
        using(var f=new FileStream(Path.Combine(Backups.Root,name),FileMode.CreateNew,FileAccess.Write,FileShare.None)){
            var b=Encode();f.Write(b,0,b.Length);f.Flush(true);
        }
        if(!Equal(Load(name)))throw new IOException("灯光备份复核失败，已停止。");
        return name;
    }
    internal static string Commit(Link b,Lighting original,Lighting target) {
        ValidateMode(target.Mode);ValidateTable(target.Table);
        if(!original.Equal(Inspect(b)))throw new IOException("板载灯光已变化，请重新核对。");
        var map=b.ReadMap();var options=b.ReadOptions();
        var file=original.Save();
        try {
            if(!original.Equal(Read(b)))throw new IOException("当前配置已变化。");
            b.Identify();
            if(!original.Table.SequenceEqual(target.Table)){
                b.StoreColors(target.Table);
                if(!target.Table.SequenceEqual(b.ReadStoredColors())||!target.Table.SequenceEqual(b.ReadStoredColors()))
                    throw new IOException("配色写后回读不一致，未切换灯效。");
            }
            // A hardware shortcut can change the active mode with the table unchanged.
            b.Identify();
            b.SelectColors(target.Mode);
            if(!target.Equal(Inspect(b)))throw new IOException("灯效设置回读不一致，未提交开机模式。");
            if(!map.SequenceEqual(b.ReadMap())||!options.SequenceEqual(b.ReadOptions()))
                throw new IOException("键位或其他设置发生变化，已停止。");
            if(!target.Empty)b.KeepMode();
            if(!target.Equal(Inspect(b))||!map.SequenceEqual(b.ReadMap())||!options.SequenceEqual(b.ReadOptions()))
                throw new IOException("最终检查不一致。");
            return file;
        } catch(Exception e) {
            throw new IOException(e.Message+" 配色可能已部分写入。请重读后按需还原 backups / "+file+"。如背光熄灭，可按 Fn + Tab 切换灯效。");
        }
    }
}
}
