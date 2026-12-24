using System;
using System.Threading;
namespace Nova {
class Probe {
    static int Main(){
        try{
            using(var port=AjazzPort.Open()){
                Console.WriteLine("3151:{0:x4} MI_02 FFFF:0002 65",port.Pid);
                var r=new AjazzDevice(port,Thread.Sleep).Read();
                Console.WriteLine("ID={0} FW={1} battery={2}",r.id,r.fw,r.level);
                foreach(var b in new[]{r.opt,r.dpi,r.keys})Console.WriteLine(BitConverter.ToString(b));
                return 0;
            }
        }catch(Exception e){Console.WriteLine(e.Message);return 1;}
    }
}
}
