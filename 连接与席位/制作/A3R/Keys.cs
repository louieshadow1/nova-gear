using System;
using System.Linq;
using System.Collections.Generic;
using System.IO;

namespace A3R {
internal sealed class Key {
    internal readonly int Slot,Code;
    internal int Modifier;
    internal readonly string Name;
    internal readonly double Width,Gap;
    public bool Editable {get{return Slot!=96;}}
    internal Key(int slot,int code,string name,double width=1,double gap=0){Slot=slot;Code=code;Name=name;Width=width;Gap=gap;}
    public override string ToString(){return Name;}
}
internal static class KeysA3 {
    static Key K(int i,int c,string n,double w=1,double gap=0){return new Key(i,c,n,w,gap);}
    static Key[] Letter(int slot,string chars){return chars.Select((c,j)=>K(slot+j,c-'A'+4,c.ToString())).ToArray();}
    internal static readonly Key[][] Rows={
        new[]{K(1,41,"Esc")}.Concat(Enumerable.Range(1,12).Select(i=>K(i+1,57+i,"F"+i,1,(i%4==1 || i==1)?.25:0))).Concat(new[]{K(119,76,"Del",1,.25)}).ToArray(),
        new[]{K(19,53,"\u0060")}.Concat(Enumerable.Range(1,10).Select(i=>K(19+i,29+i,(i%10).ToString()))).Concat(new[]{K(30,45,"–"),K(31,46,"="),K(103,42,"Backspace",2),K(117,74,"Home",1,.3)}).ToArray(),
        new[]{K(37,43,"Tab",1.5)}.Concat(Letter(38,"QWERTYUIOP")).Concat(new[]{K(48,47,"["),K(49,48,"]"),K(67,49,"\\",1.5),K(118,75,"PgUp",1,.3)}).ToArray(),
        new[]{K(55,57,"Caps",1.75)}.Concat(Letter(56,"ASDFGHJKL")).Concat(new[]{K(65,51,";"),K(66,52,"'"),K(85,40,"Enter",2.25),K(121,78,"PgDn",1,.3)}).ToArray(),
        new[]{K(73,0xa1,"L Shift",2.25)}.Concat(Letter(74,"ZXCVBNM")).Concat(new[]{K(81,54,","),K(82,55,"."),K(83,56,"/"),K(84,0xa5,"R Shift",1.75),K(101,82,"↑",1,.3)}).ToArray(),
        new[]{K(91,0xa0,"L Ctrl",1.25),K(92,0xa3,"Win",1.25),K(93,0xa2,"L Alt",1.25),K(94,44,"Space",6.25),K(95,0xa6,"R Alt"),K(96,0xaf,"Fn"),K(98,0xa4,"R Ctrl"),K(99,80,"←",1,.3),K(100,81,"↓"),K(102,79,"→")}
    };
    internal static readonly Key[] All=Rows.SelectMany(r=>r).ToArray();
    internal static readonly Key[] Targets=All.Where(k=>k.Editable).Concat(new[]{
        K(-1,77,"End"),K(-1,73,"Insert"),K(-1,70,"PrtSc"),K(-1,71,"Scroll"),K(-1,72,"Pause")
    }).Concat("CVXZYASF".Select(c=>new Key(-1,c-'A'+4,"Ctrl + "+c){Modifier=1})).ToArray();
    internal static readonly Key F12=All.Single(k=>k.Name=="F12"),F11=All.Single(k=>k.Name=="F11");
    internal static Key Lookup(byte[] map,Key source){
        int p=source.Slot*4;
        if(BitConverter.ToUInt32(map,p)==0)return source;
        if(map[p]!=2||map[p+3]!=0)return null;
        return Targets.FirstOrDefault(k=>k.Code>=0xa0?
            (map[p+1]==(1<<(k.Code-0xa0)) && map[p+2]==0):(map[p+1]==k.Modifier && map[p+2]==k.Code));
    }
    internal static void Set(byte[] map,Key source,Key target){
        if(map.Length!=576 || !All.Contains(source)||!source.Editable||!Targets.Contains(target) ||Lookup(map,source)==null)
            throw new InvalidDataException("仅支持可识别的普通按键和修饰键。");
        int p=source.Slot*4;
        Array.Clear(map,p,4);
        if(source.Code==target.Code&&target.Modifier==0)return;
        map[p]=2;
        if(target.Code>=0xa0) map[p+1]=(byte)(1<<(target.Code-0xa0));
        else {map[p+1]=(byte)target.Modifier;map[p+2]=(byte)target.Code;}
    }
    internal static int Validate(byte[] before,byte[] after) {
        if(before==null||after==null||before.Length!=576||after.Length!=576)throw new InvalidDataException("键位数据长度错误。");
        if(before.SequenceEqual(after))return 0;
        // A complete page is transmitted at once. Do not forward opaque data as a page header.
        for(int page=0;page<576;page+=64) {
            if((before[page]!=0 && before[page]!=2)||(after[page]!=0 && after[page]!=2))
                throw new InvalidDataException("键位页包含未知指令，已停止写入。");
        }
        int changes=0;
        for(int p=0;p<576;p+=4) {
            if(BitConverter.ToUInt32(before,p)==BitConverter.ToUInt32(after,p))continue;
            var k=All.FirstOrDefault(key=>key.Slot==p/4);
            if(k==null||!k.Editable||Lookup(before,k)==null||Lookup(after,k)==null)throw new InvalidDataException("检测到受保护的键位或未知映射，已取消。");
            changes++;
        }
        return changes;
    }
}
}
