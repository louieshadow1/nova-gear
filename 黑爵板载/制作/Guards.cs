// Offline unit tests. Only MemoryHid is instantiated. No hardware calls.
using System;
using System.Linq;
using System.IO;
namespace Nova {
static class Hardware {public static bool AjazzWriteReady=false;}
sealed class MemoryHid:IAjazzPort{
    public int Pid {get;set;}
    public int Writes=0;
    public int Model=1755;
    public bool Ignore, Offline;
    public byte[] O=AjazzDevice.Frame(0xd3),D=AjazzDevice.Frame(0xd4),K=new byte[64];
    byte[] data,status;
    public MemoryHid(int pid){
        Pid=pid;O[9]=1;O[10]=2;O[52]=1;O[44]=20;O[12]=16;O[60]=79;
        D[3]=2;D[8]=D[24]=64;D[9]=D[25]=6;D[10]=D[26]=96;D[11]=D[27]=9;D[40]=255;D[59]=11;
        K[0]=K[4]=K[8]=K[16]=1;K[2]=240;K[6]=241;K[10]=242;K[13]=226;K[18]=243;K[20]=20;K[59]=123;
    }
    static byte[] Copy(byte[] v){return (byte[])v.Clone();}
    public void Send(byte[] q){
        status=null;
        if(q[0]<128){Writes++;if(Ignore)return;}
        switch(q[0]){
          case 0xf6:case 0xfc:return;
          case 0xf7:status=new byte[64];status[0]=status[5]=(byte)(Offline?0:1);status[2]=76;return;
          case 0x8f:data=Copy(q);BitConverter.GetBytes(Model).CopyTo(data,1);return;
          case 0x80:data=Copy(q);data[2]=2;data[1]=6;return;
          case 0xd3:data=Copy(O);return;
          case 0xd4:data=Copy(D);return;
          case 0xd0:data=Copy(K);return;
          case 0x53:Buffer.BlockCopy(q,8,O,8,56);return;
          case 0x54:Buffer.BlockCopy(q,2,D,2,2);Buffer.BlockCopy(q,8,D,8,56);return;
          case 0x50:Buffer.BlockCopy(q,8,K,q[2]*4,4);return;
          default:throw new Exception("Unexpected request");
        }
    }
    public byte[] Receive(){return Copy(status??data);}
    public void Dispose(){}
}
static class Guards {
    static void Test(bool ok,string msg){
        if(!ok)throw new Exception(msg);
        Console.WriteLine("PASS "+msg);
    }
    static void Block(Action f,string msg){
        try{f();}catch(IOException){Test(true,msg);return;}
        throw new Exception("Expected rejection: "+msg);
    }
    static byte[] Mutate(byte[] src,params int[] pairs){
        byte[] v=(byte[])src.Clone();
        for(int i=0;i<pairs.Length;i+=2)v[pairs[i]]=(byte)pairs[i+1];
        return AjazzDevice.Frame(v);
    }
    static byte[] Key(int slot,params byte[] val){
        byte[] q=AjazzDevice.Frame(0x50,0,(byte)slot);val.CopyTo(q,8);return q;
    }
    static void Main(){
        foreach(int pid in new[]{0x5007,0x4026}){
            var fake=new MemoryHid(pid);
            var dev=new AjazzDevice(fake,i=>{});
            var saved=dev.Read();
            var opt=Mutate(saved.opt,0,0x53,9,pid==0x5007?129:2,12,20,10,6,44,44,45,1,52,2,53,1);
            var dpi=Mutate(saved.dpi,0,0x54,2,1,26,146,43,250);
            var key=Key(4,0,224,104,0);
            Console.WriteLine("SIM "+pid.ToString("X4"));
            Test(saved.id==1755&&saved.fw=="2.06"&&saved.level==(pid==0x5007?76:-1),"identity, firmware and battery");
            Block(()=>dev.Apply(saved,AjazzDevice.Frame(0x51)),"unsupported command");
            Block(()=>dev.Apply(saved,Key(0,0,0,0,0)),"primary key");
            Block(()=>dev.Apply(saved,Key(1,9,1,1,1)),"unknown key");
            Block(()=>dev.Apply(saved,Key(6,0,0,0,0)),"reserved key");
            Block(()=>dev.Apply(saved,Mutate(opt,12,21)),"opaque flags");
            Block(()=>dev.Apply(saved,Mutate(opt,9,99)),"invalid rate");
            Block(()=>dev.Apply(saved,Mutate(opt,44,90)),"invalid timeout");
            Block(()=>dev.Apply(saved,Mutate(opt,10,66)),"invalid debounce");
            Block(()=>dev.Apply(saved,Mutate(dpi,1,1)),"wrong profile");
            Block(()=>dev.Apply(saved,Mutate(dpi,3,3)),"capacity mismatch");
            Block(()=>dev.Apply(saved,Mutate(dpi,59,0)),"opaque dpi bytes");
            Block(()=>dev.Apply(saved,Mutate(dpi,10,0,11,0)),"zero selected X");
            Block(()=>dev.Apply(saved,Mutate(dpi,26,17)),"invalid Y step");
            var bad=(byte[])dpi.Clone();bad[7]++;
            Block(()=>dev.Apply(saved,bad),"checksum");
            if(pid==0x4026)Block(()=>dev.Apply(saved,Mutate(opt,9,129)),"wired 8K");
            else {fake.Offline=true;Block(()=>dev.Apply(saved,opt),"asleep");fake.Offline=false;}
            fake.Model=1851;Block(()=>dev.Apply(saved,opt),"shared PID another model");
            fake.Model=2349;var other=dev.Read();Block(()=>dev.Apply(other,opt),"read-only variant");
            fake.Model=1755;fake.K[14]=6;Block(()=>dev.Apply(saved,opt),"external change");
            fake.K[14]=0;Test(fake.Writes==0,"all rejected before send");
            var a=dev.Apply(saved,opt);
            Test(a.opt[12]==20&&a.opt[60]==79&&a.opt[45]==1,"performance and unknown fields");
            a=dev.Apply(a,dpi);
            Test(a.dpi[26]==146&&a.dpi[10]==96&&a.dpi[43]==250&&a.dpi[59]==11,"Y and RGB independently");
            a=dev.Apply(a,key);
            Test(a.keys[17]==224&&a.keys[18]==104&&a.keys[13]==226&&a.keys[59]==123,"remap and reserved slots");
            a=dev.Apply(a,Mutate(saved.opt,0,0x53));
            a=dev.Apply(a,Mutate(saved.dpi,0,0x54));
            a=dev.Apply(a,Key(4,1,0,243,0));
            Test(AjazzDevice.Equal(saved,a)&&fake.Writes==6,"192 bytes restored");
            fake.Ignore=true;Block(()=>dev.Apply(a,key),"readback differs");
        }
    }
}
}
