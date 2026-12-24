using System;
using System.IO;
using System.Threading;
using System.ComponentModel;
using System.Runtime.InteropServices;
using Microsoft.Win32.SafeHandles;

namespace A3R {
internal interface ITransport : IDisposable {
    void Send(byte[] payload);
    byte[] Receive();
}
internal sealed class Usb : ITransport {
    [DllImport("hid.dll",SetLastError=true)] static extern bool HidD_GetFeature(SafeFileHandle h,[In,Out] byte[] data,int size);
    [DllImport("hid.dll",SetLastError=true)] static extern bool HidD_SetFeature(SafeFileHandle h,[In] byte[] data,int size);
    readonly SafeFileHandle handle;
    public Usb(){handle=Hid.Open();}
    public void Dispose(){handle.Dispose();}
    public void Send(byte[] payload) {
        if(payload.Length!=64) throw new InvalidDataException();
        var buf=new byte[65]; Array.Copy(payload,0,buf,1,64);
        if(!HidD_SetFeature(handle,buf,buf.Length)) throw new Win32Exception();
        Thread.Sleep(25);
    }
    public byte[] Receive(){
        var buf=new byte[65];
        if(!HidD_GetFeature(handle,buf,buf.Length)) throw new Win32Exception();
        if(buf[0]!=0) throw new InvalidDataException("非预期的报告编号");
        var value=new byte[64];Array.Copy(buf,1,value,0,64);Thread.Sleep(20);
        return value;
    }
}
internal sealed class Link {
    readonly ITransport io;
    public Link(ITransport transport) { io=transport; }
    static byte[] Request(int command,int pages) {
        var frame=new byte[64]; frame[0]=4;frame[1]=(byte)command;frame[8]=(byte)pages;return frame;
    }
    static bool IsAck(byte[] r,int command,int pages) {
        var expected=Request(command,pages);
        expected[3]=1;
        return System.Linq.Enumerable.SequenceEqual(r,expected);
    }
    void Start(int command,int pages) {
        io.Send(Request(command,pages));
        var reply=io.Receive();
        var reject=Request(command,pages);reject[3]=255;
        if(command!=2 && command!=0xf0 && command!=0x13 && command!=0x23 && System.Linq.Enumerable.SequenceEqual(reply,reject)) {
            Thread.Sleep(130);
            io.Send(Request(command,pages));
            reply=io.Receive();
        }
        if(!IsAck(reply,command,pages))
            throw new IOException("键盘没有确认请求 "+command.ToString("X2")+"，请等待两秒再刷新。");
    }
    byte[] ReadPages(int command,int pages) {
        io.Send(Request(command,pages));
        var first=io.Receive();
        // A stale read transaction can reject its successor once and reset.
        // Retry only a rejected read, never a control or data write.
        var reject=Request(command,pages); reject[3]=255;
        if(System.Linq.Enumerable.SequenceEqual(first,reject)) {
            Thread.Sleep(120);io.Send(Request(command,pages));first=io.Receive();
        }
        // 1.27 can deliver data page 0 immediately when the previous GET flag is still set.
        if(IsAck(first,command,pages)) first=io.Receive();
        if(first.Length!=64 || (first[0]==4 && first[1]==command && (first[3]==255 || first[3]==0)))
            throw new IOException("配置应答异常，请稍后重试。");
        var data=new byte[pages*64];
        for(int i=0;i<pages;i++) {
            var page=(i==0)?first:io.Receive();
            if(page.Length!=64) throw new IOException("返回的配置不完整");
            Array.Copy(page,0,data,i*64,64);
        }
        // A final GET releases the read phase (0xDABD); no extra command is needed.
        return data;
    }
    public byte[] Identify(){
        var data=ReadPages(5,1);
        byte[] id={0x40,0x00,0x30,0x00,0xac,0x05,0x4f,0x02,0x27,0x01};
        for(int i=0;i<id.Length;i++)if(id[i]!=data[i])throw new IOException("键盘返回的版本或配置格式有差异，已停止连接。");
        return data;
    }
    public byte[] ReadLights(){return ReadPages(0x12,1);}
    public byte[] ReadMap(){return ReadPages(0x10,9);}
    public byte[] ReadOptions(){return ReadPages(0x16,1);}
    public byte[] ReadStoredColors(){return ReadPages(0x22,9);}
    public byte[] ReadPixels(){
        var pixels=ReadPages(0xf5,8);
        for(int i=0;i<128;i++)if(pixels[i*4]!=i)throw new IOException("灯光数据帧顺序异常。");
        return pixels;
    }
    public static byte[] Solid(int r,int g,int b) {
        if(r<0||g<0||b<0||r>255||g>255||b>255)throw new ArgumentOutOfRangeException();
        var data=new byte[512];
        for(int i=0;i<128;i++){
            int j=4*i;data[j]=(byte)i;
            data[j+1]=(byte)r;data[j+2]=(byte)g;data[j+3]=(byte)b;
        }
        return data;
    }
    public void SetMap(byte[] expected,byte[] next) {
        if(KeysA3.Validate(expected,next)==0)return;
        Identify();
        if(!System.Linq.Enumerable.SequenceEqual(ReadMap(),expected))throw new IOException("键位已变化，取消写入。请先刷新。");
        Identify();
        Transfer(0x11,next);
        Identify();
        if(!System.Linq.Enumerable.SequenceEqual(ReadMap(),next))throw new IOException("键位回读不一致，请检查备份。");
    }
    void Transfer(int code,byte[] value) {
        int pages=value.Length/64;
        Start(code,pages);
        var timer=System.Diagnostics.Stopwatch.StartNew();
        for(int n=0;n<pages;n++) {
            byte[] block=new byte[64];
            Array.Copy(value,n*64,block,0,64);
            if(timer.ElapsedMilliseconds>700)throw new IOException("传输已超时，已中止。请重新读取设备。");
            io.Send(block);
            var echo=io.Receive();
            if(!System.Linq.Enumerable.SequenceEqual(block,echo))
                throw new IOException("第 "+(n+1)+" 页应答不匹配，已中止。请重新读取设备。");
            timer.Restart();
        }
        // Only finish a persistent transfer after all pages have echoed.
        if(code!=0x20) {
            Thread.Sleep(80);
            Start(2,0);
        }
    }
    internal void StoreColors(byte[] table){ Lighting.ValidateTable(table);Transfer(0x23,table); }
    internal void SelectColors(byte[] mode){ Lighting.ValidateMode(mode);Transfer(0x13,mode); }
    internal void KeepMode(){ Start(0xf0,0);Thread.Sleep(180); }
    public void Preview(int r,int g,int b) { Preview(Solid(r,g,b)); }
    public void Preview(byte[] pixels) {
        if(pixels==null||pixels.Length!=512)throw new InvalidDataException("灯光数据长度错误。");
        for(int i=0;i<128;i++)if(pixels[i*4]!=i)throw new InvalidDataException("灯光位置异常。");
        Transfer(0x20,pixels);
    }
}
}
