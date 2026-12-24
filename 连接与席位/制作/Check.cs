using System;
using System.Linq;
using Windows.Devices.Enumeration;
class Check {
 static void Main(){
 try{
 foreach(var cls in new[]{"{884B96C3-56EF-11D1-BC8C-00A0C91405DD}","{378DE44C-56EF-11D1-BC8C-00A0C91405DD}"}){
 var op= DeviceInformation.FindAllAsync("System.Devices.InterfaceClassGuid:=\""+cls+"\" AND System.Devices.InterfaceEnabled:=System.StructuredQueryType.Boolean#True",new[]{"System.Devices.ContainerId","System.Devices.Connected","System.Devices.DeviceInstanceId","System.Devices.Manufacturer","System.Devices.ModelName"});
 for(int i=0; i<200 && (int)op.Status==0; ++i)System.Threading.Thread.Sleep(20);var a=op.GetResults();
 Console.WriteLine(cls.Substring(0,4)+" "+a.Count);
 foreach(var dev in a.Take(12)){
 var sp=dev.Properties.ToDictionary(k=>k.Key,k=>k.Value,StringComparer.OrdinalIgnoreCase);
 var props = new[]{"System.Devices.Connected","System.Devices.CategoryIds","System.Devices.ModelName","System.Devices.Manufacturer"};
 var raw=Convert.ToString(sp["System.Devices.DeviceInstanceId"]).ToUpperInvariant();
 var id=Guid.Parse(sp["System.Devices.ContainerId"].ToString());
 var one=DeviceInformation.CreateFromIdAsync(id.ToString("B"),props,DeviceInformationKind.DeviceContainer);
 for(int j=0;j<200 && (int)one.Status==0;++j)System.Threading.Thread.Sleep(10);
 var c=one.GetResults();
 if(c==null){Console.WriteLine("missing");continue;}
 string n=c.Name.ToLowerInvariant();
 var allow=System.Text.RegularExpressions.Regex.Matches(n,@"(basilisk|razer|a3|jamesdonkey|mouse|keyboard|dongle|receiver|wireless|2.4g|usb|bluetooth|hid|gaming|贱驴|鼠标|键盘)");
 var cat=c.Properties.ContainsKey("System.Devices.CategoryIds")?c.Properties["System.Devices.CategoryIds"] as string[]:null;
 Console.WriteLine("Name class "+string.Join(" ",allow.Cast<System.Text.RegularExpressions.Match>().Select(k=>k.Value))+" "+String.Join("/",c.Properties.Where(k=>k.Value!=null).Select(k=>k.Key+(k.Value is bool ? "="+k.Value.ToString():"")))+" "+(cat==null?"":string.Join(" ",cat))+" BLE="+raw.Contains("00001812"));

 }
 }
 }catch(Exception e){ Console.WriteLine(e.StackTrace); Console.WriteLine(e.GetType().Name+" "+e.HResult.ToString("X")); Environment.ExitCode=1;}
 }
}
