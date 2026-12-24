using System;
using System.Linq;
using System.Runtime.InteropServices;
using System.Threading.Tasks;
using Windows.Devices.Bluetooth;
using Windows.Devices.Bluetooth.GenericAttributeProfile;
using Windows.Devices.Enumeration;
using Windows.Storage.Streams;

namespace A3R {
internal sealed class Level {
    internal int? Percent;
    internal string Note;
    internal bool Connected;
    internal readonly DateTime Checked=DateTime.Now;
    internal Level(string note,bool connected=false,int? percent=null) {
        Note=note;Connected=connected;
        Percent=connected && percent.HasValue && percent.Value>=0 && percent.Value<=100 ? percent : null;
    }
}
internal static class Battery {
    [StructLayout(LayoutKind.Sequential)]
    struct Property { public Guid Fmt; public uint Id; }
    [DllImport("cfgmgr32.dll",CharSet=CharSet.Unicode)] static extern int CM_Locate_DevNodeW(out uint node,string id,uint flags);
    [DllImport("cfgmgr32.dll",CharSet=CharSet.Unicode)] static extern int CM_Get_DevNode_PropertyW(uint node,ref Property key,out uint type,byte[] value,ref uint size,uint flags);
    [DllImport("cfgmgr32.dll",CharSet=CharSet.Unicode)] static extern int CM_Get_Device_ID_List_SizeW(out uint count,string filter,uint flags);
    [DllImport("cfgmgr32.dll",CharSet=CharSet.Unicode)] static extern int CM_Get_Device_ID_ListW(string filter,[Out]char[] ids,uint length,uint flags);
    internal static async Task<T> Wait<T>(Windows.Foundation.IAsyncOperation<T> op,int limit=3500) {
        var info=(Windows.Foundation.IAsyncInfo)op;
        var timer=System.Diagnostics.Stopwatch.StartNew();
        while(info.Status==Windows.Foundation.AsyncStatus.Started) {
            if(timer.ElapsedMilliseconds>limit){info.Cancel();throw new TimeoutException();}
            await Task.Delay(50).ConfigureAwait(false);
        }
        try{return op.GetResults();}finally{info.Close();}
    }
    internal static int? WindowsLevel(ulong address) {
        var k=new Property{Fmt=new Guid("104ea319-6ee2-4701-bd47-8ddbf425bbe5"),Id=2};
        uint node,type,sz=1;
        var b=new byte[1];
        uint count; const uint filter=0x101;
        if(CM_Get_Device_ID_List_SizeW(out count,"BTHLE",filter)!=0||count==0||count>524288)return null;
        var ids=new char[count];
        if(CM_Get_Device_ID_ListW("BTHLE",ids,count,filter)!=0)return null;
        foreach(var id in new string(ids).Split('\0')) {
          if(!id.StartsWith(@"BTHLE\DEV_"+address.ToString("X12")+@"\",StringComparison.OrdinalIgnoreCase))continue;
          if(CM_Locate_DevNodeW(out node,id,0)==0 &&
           CM_Get_DevNode_PropertyW(node,ref k,out type,b,ref sz,0)==0 && type==3 && sz==1 && b[0]<=100) return b[0]; }
        return null;
    }
    // A cached Windows Bluetooth sample is historical only. Read the update FILETIME
    // from the same unique A3R node as the byte, never from the USB receiver.
    internal static Tuple<int,DateTime> StampedBluetooth(ulong expected=0) {
        uint count;
        const uint flags=0x101;
        if(CM_Get_Device_ID_List_SizeW(out count,"BTHLE",flags)!=0||count==0||count>524288)return null;
        var values=new char[count];
        if(CM_Get_Device_ID_ListW("BTHLE",values,count,flags)!=0)return null;
        var friendly=new Property{Fmt=new Guid("a45c254e-df1c-4efd-8020-67d146a850e0"),Id=14};
        uint match=0;int n=0;bool correct=expected==0;
        foreach(string id in new string(values).Split('\0')){
            if(!id.StartsWith(@"BTHLE\DEV_",StringComparison.OrdinalIgnoreCase))continue;
            uint node,type,size=512;
            var name=new byte[512];
            if(CM_Locate_DevNodeW(out node,id,0)!=0||
               CM_Get_DevNode_PropertyW(node,ref friendly,out type,name,ref size,0)!=0||type!=18||
               !Match(System.Text.Encoding.Unicode.GetString(name,0,(int)size).TrimEnd('\0')))continue;
            if(++n!=1)return null;
            if(expected!=0)correct=id.StartsWith(@"BTHLE\DEV_"+expected.ToString("X12")+@"\",StringComparison.OrdinalIgnoreCase);
            match=node;
        }
        if(n!=1||!correct)return null;
        var stamp=new Property{Fmt=new Guid("104ea319-6ee2-4701-bd47-8ddbf425bbe5"),Id=7};
        var percent=new Property{Fmt=stamp.Fmt,Id=2};
        uint t,len=8;
        var a=new byte[8];var b=new byte[1];var c=new byte[8];
        if(CM_Get_DevNode_PropertyW(match,ref stamp,out t,a,ref len,0)!=0||t!=16||len!=8)return null;
        len=1;
        if(CM_Get_DevNode_PropertyW(match,ref percent,out t,b,ref len,0)!=0||t!=3||len!=1||b[0]>100)return null;
        len=8;
        if(CM_Get_DevNode_PropertyW(match,ref stamp,out t,c,ref len,0)!=0||t!=16||len!=8||!a.SequenceEqual(c))return null;
        try{return Tuple.Create((int)b[0],DateTime.FromFileTimeUtc(BitConverter.ToInt64(a,0)));}
        catch(ArgumentOutOfRangeException){return null;}
    }
    // Require an exact A3R-U on the USB parent. Never use a stale Bluetooth
    // property or a different product sharing this vendor/product pair.
    internal static int? ReceiverLevel() {
        const uint flags=0x101;
        uint count;
        if(CM_Get_Device_ID_List_SizeW(out count,"USB",flags)!=0||count==0||count>524288)return null;
        var ids=new char[count];
        if(CM_Get_Device_ID_ListW("USB",ids,count,flags)!=0)return null;
        var bus=new Property{Fmt=new Guid("540b947e-8b40-45bc-a8a2-6a0b894cbda2"),Id=4};
        var level=new Property{Fmt=new Guid("104ea319-6ee2-4701-bd47-8ddbf425bbe5"),Id=2};
        int? found=null;
        foreach(var id in new string(ids).Split('\0')){
            if(!id.StartsWith(@"USB\VID_05AC&PID_024F",StringComparison.OrdinalIgnoreCase))continue;
            uint node,type,sz=512;var desc=new byte[512];
            if(CM_Locate_DevNodeW(out node,id,0)!=0||
                CM_Get_DevNode_PropertyW(node,ref bus,out type,desc,ref sz,0)!=0||type!=18||
                !String.Equals(System.Text.Encoding.Unicode.GetString(desc,0,(int)sz).TrimEnd('\0'),"A3R-U",StringComparison.OrdinalIgnoreCase))continue;
            var b=new byte[1];sz=1;
            if(CM_Get_DevNode_PropertyW(node,ref level,out type,b,ref sz,0)!=0||type!=3||sz!=1||b[0]>100)continue;
            if(found.HasValue&&found.Value!=b[0])return null;
            found=b[0];
        }
        return found;
    }
    internal static bool Match(string name) {
        return string.Equals(name,"A3R",StringComparison.OrdinalIgnoreCase)||string.Equals(name,"Jamesdonkey A3R",StringComparison.OrdinalIgnoreCase);
    }
    // Short-lived, in-process sample. No device address or Windows identifier leaves this class.
    static readonly System.Threading.SemaphoreSlim serial=new System.Threading.SemaphoreSlim(1,1);
    static Level latest;
    static ulong sampledAddress;
    static string lastConnection;
    static DateTime attemptedUtc;
    internal const string Direct="蓝牙电池服务";
    internal static Tuple<int,DateTime> LatestHistory(Tuple<int,DateTime> windows,Tuple<int,DateTime> direct,DateTime now) {
        if(direct!=null&&(direct.Item2.Kind!=DateTimeKind.Utc||direct.Item2>now||(now-direct.Item2).TotalHours>=24||
                          direct.Item1<0||direct.Item1>100))direct=null;
        if(windows==null||windows.Item2>now||windows.Item2.Kind!=DateTimeKind.Utc||windows.Item1<0||windows.Item1>100||
           (now-windows.Item2).TotalHours>=24)return direct;
        return direct==null||windows.Item2>direct.Item2?windows:direct;
    }
    internal static Tuple<int,DateTime> History(){
        var prior=StampedBluetooth();
        var d=latest;
        if(d==null||!d.Percent.HasValue||sampledAddress==0||StampedBluetooth(sampledAddress)==null)return prior;
        return LatestHistory(prior,Tuple.Create(d.Percent.Value,d.Checked.ToUniversalTime()),DateTime.UtcNow);
    }
    static async Task<Level> DirectRead(DeviceInformation item,ulong address) {
        using(var dev=await Wait(BluetoothLEDevice.FromIdAsync(item.Id),1250)){
            if(dev==null)return null;
            if(!Match(dev.Name)||dev.ConnectionStatus!=BluetoothConnectionStatus.Connected||
               (address!=0&&dev.BluetoothAddress!=address))return new Level("蓝牙已断开");
            var services=await Wait(dev.GetGattServicesForUuidAsync(GattServiceUuids.Battery),1000);
            try {
                if(services.Status!=GattCommunicationStatus.Success||services.Services.Count!=1)return null;
                var r=await Wait(services.Services[0].GetCharacteristicsForUuidAsync(GattCharacteristicUuids.BatteryLevel),1000);
                if(r.Status!=GattCommunicationStatus.Success||r.Characteristics.Count!=1)return null;
                var ch=r.Characteristics[0];
                if((ch.CharacteristicProperties&GattCharacteristicProperties.Read)==0)return null;
                var result=await Wait(ch.ReadValueAsync(BluetoothCacheMode.Uncached),1500);
                if(dev.ConnectionStatus!=BluetoothConnectionStatus.Connected)return new Level("蓝牙已断开");
                if(result.Status!=GattCommunicationStatus.Success||result.Value==null||result.Value.Length!=1)return null;
                byte value;
                using(var data=DataReader.FromBuffer(result.Value))value=data.ReadByte();
                if(value>100)return null;
                sampledAddress=dev.BluetoothAddress;
                latest=new Level(Direct,true,value);
                return latest;
            }finally{foreach(var service in services.Services)service.Dispose();}
        }
    }
    internal static async Task<Level> Check(bool force=false,bool readBattery=true) {
        if(!await serial.WaitAsync(250).ConfigureAwait(false))return new Level("蓝牙查询中");
        try {
            string selector=BluetoothLEDevice.GetDeviceSelectorFromConnectionStatus(BluetoothConnectionStatus.Connected);
            const string online="System.Devices.Aep.IsConnected", address="System.Devices.Aep.DeviceAddress";
            var devices=await Wait(DeviceInformation.FindAllAsync(selector,new[]{online,address,"System.Devices.Aep.IsPaired"},DeviceInformationKind.AssociationEndpoint),1600);
            var matches=devices.Where(d=>Match(d.Name)&&d.Pairing.IsPaired&&d.Properties.ContainsKey(online)&&true.Equals(d.Properties[online])).ToArray();
            if(matches.Length!=1||!readBattery){
                lastConnection=null;
                if(matches.Length>1){latest=null;return new Level("发现多把 A3R，无法区分电量");}
                return matches.Length==0?new Level("未连接蓝牙 A3R"):new Level("蓝牙已连接",true);
            }
            object raw;ulong addr=0;
            if(matches[0].Properties.TryGetValue(address,out raw)&&raw!=null)
                ulong.TryParse(raw.ToString().Replace(":","").Replace("-",""),System.Globalization.NumberStyles.HexNumber,null,out addr);
            var now=DateTime.UtcNow;
            bool changed=matches[0].Id!=lastConnection;
            if(changed)latest=null;
            lastConnection=matches[0].Id;
            double age=(now-attemptedUtc).TotalSeconds;
            if(changed||age<0||age>=30||(force&&age>=1)){
                attemptedUtc=now;
                try{
                    var d=await DirectRead(matches[0],addr);
                    if(d!=null){
                        if(!d.Connected)lastConnection=null;
                        return d;
                    }
                }catch(Exception){ /* A Windows property is a clearly labeled fallback only. */ }
                latest=null;
            }else if(latest!=null&&latest.Checked.ToUniversalTime()<=now&&(addr==0||sampledAddress==addr)){
                return latest;
            }
            int? fallback=addr==0?null:WindowsLevel(addr);
            return fallback.HasValue?new Level("Windows 蓝牙缓存",true,fallback):new Level("蓝牙未提供电量",true);
        }catch(Exception){lastConnection=null;return new Level("蓝牙查询不可用");}
        finally{serial.Release();}
    }
}
}



