// Optional, read-only presence information for the personal wall.
// This class never opens a device or media stream. A saved match controls
// a picture in the room; it is not used by the hardware drivers.
using System;
using System.Collections.Generic;
using System.Linq;
using Windows.Devices.Enumeration;
using Windows.Devices.HumanInterfaceDevice;
using Windows.Media.Devices;

namespace Nova {
  partial class Hardware {
    class Accessory {
      internal string type;
      internal bool bt,usb;
    }

    static string EnabledInterface(string iid) {
      return "System.Devices.InterfaceClassGuid:=\"{"+iid+"}\" AND System.Devices.InterfaceEnabled:=System.StructuredQueryType.Boolean#True";
    }

    static void Collect(Dictionary<Guid,Accessory> items,HashSet<Guid> native,string selector,string type) {
      var found=Read(DeviceInformation.FindAllAsync(selector,
        new[]{"System.Devices.ContainerId","System.Devices.DeviceInstanceId"}));
      foreach(var d in found) {
        object value,raw;
        Guid id;
        if(!d.IsEnabled||!d.Properties.TryGetValue("System.Devices.ContainerId",out value)||value==null||
           !Guid.TryParse(value.ToString(),out id)||id==Guid.Empty||native.Contains(id))continue;
        string path=d.Properties.TryGetValue("System.Devices.DeviceInstanceId",out raw)?Convert.ToString(raw).ToUpperInvariant():"";
        if(path.StartsWith(@"ROOT\")||path.StartsWith("RDP")||path.StartsWith(@"ACPI\")||
           path.StartsWith(@"USB\ROOT_HUB")||path.StartsWith(@"HTREE\"))continue;
        Accessory a;
        if(!items.TryGetValue(id,out a))items[id]=a=new Accessory{type=type};
        // The more specific selectors run first. Keep one entry for a
        // headset with a microphone or a camera with several interfaces.
        a.bt|=path.Contains("BTH")||path.Contains("00001812-");
        a.usb|=path.StartsWith(@"USB\");
      }
    }

    static List<object> Accessories(HashSet<Guid> native) {
      var items=new Dictionary<Guid,Accessory>();
      Collect(items,native,EnabledInterface("E6F07B5F-EE97-4a90-B076-33F57BF4EAA7"),"monitor");
      Collect(items,native,HidDevice.GetDeviceSelector(1,5),"controller");
      Collect(items,native,HidDevice.GetDeviceSelector(1,4),"controller");
      Collect(items,native,MediaDevice.GetVideoCaptureSelector(),"camera");
      Collect(items,native,MediaDevice.GetAudioRenderSelector(),"audio");
      Collect(items,native,MediaDevice.GetAudioCaptureSelector(),"audio");
      Collect(items,native,EnabledInterface("A5DCBF10-6530-11D2-901F-00C04FB951ED"),"usb");
      var rows=new List<object>();
      foreach(var pair in items) {
        var d=Read(DeviceInformation.CreateFromIdAsync(pair.Key.ToString("B"),
          new[]{"System.Devices.Connected","System.Devices.CategoryIds"},DeviceInformationKind.DeviceContainer));
        object connected,raw;
        if(d==null||!d.Properties.TryGetValue("System.Devices.Connected",out connected)||!true.Equals(connected))continue;
        var group=d.Properties.TryGetValue("System.Devices.CategoryIds",out raw)?raw as string[]:null;
        if(group!=null&&group.Any(c=>c=="Computer"||c.StartsWith("Computer.",StringComparison.OrdinalIgnoreCase)))continue;
        var a=pair.Value;
        string name=d.Name??"";
        if(string.IsNullOrWhiteSpace(name)||name.Length>68||name.IndexOfAny(new char[]{'\\','/','{','}'})>=0||
           name.Any(char.IsControl))name="外接设备";
        var key=LocalKey(pair.Key);
        var transport=a.bt?"bluetooth":a.usb?"usb":"system";
        rows.Add(new {key=key,name=name,type=a.type,transport=transport});
      }
      return rows;
    }
  }
}
