using System;
using System.IO;
using System.Text;
using System.Collections.Generic;
using System.ComponentModel;
using System.Runtime.InteropServices;
using Microsoft.Win32.SafeHandles;

namespace A3R {
internal sealed class Endpoint {
    internal string Path, Maker, Name;
    internal int Rev, Page, Usage, Input, Output, Feature;
    internal bool Receiver {
        get{return Name=="A3R-U" && Rev==0x0200 && Page==0xffb5 && Usage==1 && Input==8 && Output==8 && Feature==0 &&
              Path.ToLowerInvariant().Contains("vid_05ac&pid_024f&mi_02&col01#");}
    }
    internal bool Matches {
        get {return Name=="A3R" && Maker=="Jamesdonkey" && Rev==0x0127 && Page==1 && Usage==6 &&
              Feature==65 && Input==9 && Output==2 && Path.ToLowerInvariant().Contains("vid_05ac&pid_024f&mi_00#");}
    }
    public override string ToString() {return String.Format("{0} / {1} rev {2:X4} usage {3:X4}:{4:X4} I/O/F {5}/{6}/{7}  matched={8}",Maker,Name,Rev,Page,Usage,Input,Output,Feature,Matches);}
}
internal static class Hid {
    [StructLayout(LayoutKind.Sequential)]
    struct InterfaceData { public int Size; public Guid ClassGuid; public int Flags; public IntPtr Reserved; }
    [StructLayout(LayoutKind.Sequential)]
    struct Attr { public int Size; public ushort Vendor,Product,Rev; }
    [StructLayout(LayoutKind.Sequential)]
    struct Caps {
        public ushort Usage,Page,Input,Output,Feature;
        [MarshalAs(UnmanagedType.ByValArray,SizeConst=27)] public ushort[] Rest;
    }
    [DllImport("hid.dll")] static extern void HidD_GetHidGuid(out Guid guid);
    [DllImport("setupapi.dll",CharSet=CharSet.Unicode,SetLastError=true)] static extern IntPtr SetupDiGetClassDevs(ref Guid g,string e,IntPtr h,int flags);
    [DllImport("setupapi.dll",SetLastError=true)] static extern bool SetupDiEnumDeviceInterfaces(IntPtr h,IntPtr d,ref Guid g,int i,ref InterfaceData data);
    [DllImport("setupapi.dll",CharSet=CharSet.Unicode,SetLastError=true)] static extern bool SetupDiGetDeviceInterfaceDetail(IntPtr h,ref InterfaceData data,IntPtr buf,int size,out int req,IntPtr di);
    [DllImport("setupapi.dll")] static extern bool SetupDiDestroyDeviceInfoList(IntPtr h);
    [DllImport("kernel32.dll",CharSet=CharSet.Unicode,SetLastError=true)] static extern SafeFileHandle CreateFile(string path,uint access,int share,IntPtr security,int creation,int flags,IntPtr template);
    [DllImport("hid.dll")] static extern bool HidD_GetAttributes(SafeFileHandle h,ref Attr attr);
    [DllImport("hid.dll",CharSet=CharSet.Unicode)] static extern bool HidD_GetManufacturerString(SafeFileHandle h,StringBuilder buf,int n);
    [DllImport("hid.dll",CharSet=CharSet.Unicode)] static extern bool HidD_GetProductString(SafeFileHandle h,StringBuilder buf,int n);
    [DllImport("hid.dll")] static extern bool HidD_GetPreparsedData(SafeFileHandle h,out IntPtr ptr);
    [DllImport("hid.dll")] static extern bool HidD_FreePreparsedData(IntPtr ptr);
    [DllImport("hid.dll")] static extern int HidP_GetCaps(IntPtr ptr,out Caps caps);

    static Endpoint Describe(string path,SafeFileHandle h) {
        var attr=new Attr{Size=Marshal.SizeOf(typeof(Attr))}; IntPtr p;
        if (h.IsInvalid || !HidD_GetAttributes(h,ref attr) || attr.Vendor!=0x05ac || attr.Product!=0x024f || !HidD_GetPreparsedData(h,out p)) return null;
        Caps caps;
        try { if (HidP_GetCaps(p,out caps)!=0x110000) return null; }
        finally { HidD_FreePreparsedData(p); }
        var maker=new StringBuilder(128); var name=new StringBuilder(128);
        HidD_GetManufacturerString(h,maker,256); HidD_GetProductString(h,name,256);
        return new Endpoint{Path=path, Maker=maker.ToString(), Name=name.ToString(), Rev=attr.Rev,
            Page=caps.Page, Usage=caps.Usage, Input=caps.Input, Output=caps.Output, Feature=caps.Feature};
    }
    static SafeFileHandle OpenPath(string path) { return CreateFile(path,0,3,IntPtr.Zero,3,0,IntPtr.Zero); }
    internal static List<Endpoint> List() {
        var found=new List<Endpoint>(); Guid g; HidD_GetHidGuid(out g);
        var set=SetupDiGetClassDevs(ref g,null,IntPtr.Zero,0x12);
        if (set==new IntPtr(-1)) throw new Win32Exception();
        try {
            var info=new InterfaceData{Size=Marshal.SizeOf(typeof(InterfaceData))};
            for(int i=0;;i++) {
                if(!SetupDiEnumDeviceInterfaces(set,IntPtr.Zero,ref g,i,ref info)) {
                    if(Marshal.GetLastWin32Error()!=259) throw new Win32Exception(); break;
                }
                int bytes;
                SetupDiGetDeviceInterfaceDetail(set,ref info,IntPtr.Zero,0,out bytes,IntPtr.Zero);
                if(bytes<8 || bytes>8192) continue;
                var mem=Marshal.AllocHGlobal(bytes);
                try {
                    Marshal.WriteInt32(mem,IntPtr.Size==8?8:6);
                    if(!SetupDiGetDeviceInterfaceDetail(set,ref info,mem,bytes,out bytes,IntPtr.Zero)) continue;
                    string path=Marshal.PtrToStringUni(IntPtr.Add(mem,4));
                    if(!path.ToLowerInvariant().Contains("vid_05ac&pid_024f&")) continue;
                    using(var h=OpenPath(path)) { var ep=Describe(path,h); if(ep!=null) found.Add(ep); }
                } finally { Marshal.FreeHGlobal(mem); }
            }
        } finally {SetupDiDestroyDeviceInfoList(set);}
        return found;
    }
    internal static SafeFileHandle Open() {
        var exact=List().FindAll(e=>e.Matches);
        if(exact.Count!=1) throw new IOException(exact.Count==0?"未检测到适配的有线 A3R 1.27，请检查 USB 线和模式开关。":"检测到多把相同键盘，请只连接一把。");
        var path=exact[0].Path;var h=OpenPath(path);var ep=Describe(path,h);
        if(ep==null||!ep.Matches) {h.Dispose(); throw new IOException("设备状态已变，请刷新。");}
        return h;
    }
}
}
