using System;using System.Collections.Generic;using System.Globalization;using System.Text;
namespace BenchTerm {
// Reconstruct the current editable logical line, not the user's keystrokes. No screen scraping or TX logging.
// Completed rows become immutable journal entries. Older rows and alternate-screen TUIs are not a screen recording.
internal sealed class ShellTranscript {
 const int Limit=65536; readonly List<string> cells=new List<string>();readonly StringBuilder args=new StringBuilder();readonly Action<string,DateTime> emit;
 int col,saveCol,esc,width=100,height=30,origin;bool alt,touched;DateTime first;char high;
 internal ShellTranscript(Action<string,DateTime> emitLine){emit=emitLine;}
 internal void Resize(int w,int h){if(w>1&&w<=1000)width=w;if(h>0&&h<=500)height=h;origin=Math.Min(origin,height-1);}
 void ResetLine(){cells.Clear();col=saveCol=0;touched=false;high='\0';}
 internal void Finish(){if(high!='\0'){high='\0';Put("\uFFFD",1,first==default(DateTime)?DateTime.Now:first);}if(touched)Commit(first);ResetLine();esc=0;alt=false;args.Clear();}
 void Commit(DateTime now){var b=new StringBuilder(cells.Count);foreach(string c in cells)if(c!=null)b.Append(c);emit(b.ToString().TrimEnd(' '),touched?first:now);origin=Math.Min(height-1,origin+1+(Math.Max(0,cells.Count-1)/width));ResetLine();}
 void Touch(DateTime t){if(!touched){touched=true;first=t;}}
 void Expand(int n){while(cells.Count<n)cells.Add(" ");}
 void ClearCell(int i){if(i<0||i>=cells.Count)return;if(cells[i]==null&&i>0)cells[i-1]=" ";else if(i+1<cells.Count&&cells[i+1]==null)cells[i+1]=" ";cells[i]=" ";}
 void Put(string value,int span,DateTime now){Touch(now);if(span==0){int i=Math.Min(col,cells.Count)-1;while(i>=0&&cells[i]==null)i--;if(i>=0)cells[i]+=value;return;}if(col+span>Limit){Commit(now);Touch(now);}Expand(col+span);ClearCell(col);if(span==2)ClearCell(col+1);cells[col]=value;if(span==2)cells[col+1]=null;col+=span;}
 static int CellWidth(int cp,string s){var cat=CharUnicodeInfo.GetUnicodeCategory(s,0);if(cat==UnicodeCategory.NonSpacingMark||cat==UnicodeCategory.EnclosingMark||cat==UnicodeCategory.Format)return 0;return cp>=0x1100&&(cp<=0x115f||cp==0x2329||cp==0x232a||(cp>=0x2e80&&cp<=0xa4cf&&cp!=0x303f)||(cp>=0xac00&&cp<=0xd7a3)||(cp>=0xf900&&cp<=0xfaff)||(cp>=0xfe10&&cp<=0xfe19)||(cp>=0xfe30&&cp<=0xfe6f)||(cp>=0xff00&&cp<=0xff60)||(cp>=0xffe0&&cp<=0xffe6)||(cp>=0x1f300&&cp<=0x1faff)||(cp>=0x20000&&cp<=0x3fffd))?2:1;}
 int Segment(){return Math.Min(Math.Max(0,cells.Count-1)/width,col/width)*width;}
 void Clip(){col=Math.Max(0,Math.Min(Limit-1,col));}
 void Blank(int from,int to){for(int i=Math.Max(0,from);i<Math.Min(to,cells.Count);i++)ClearCell(i);}
 static int Arg(string[] a,int idx,int fallback){int n;if(idx>=a.Length||!int.TryParse(a[idx],out n)||n<0)return fallback;return Math.Min(Limit,n);}
 void Csi(char final){string raw=args.ToString();bool priv=raw.StartsWith("?");string[] a=raw.TrimStart('?').Split(';');int n=Math.Max(1,Arg(a,0,1)),baseCol=Segment(),v=Arg(a,0,0);if(priv){if((final=='h'||final=='l')&&(Array.IndexOf(a,"1049")>=0||Array.IndexOf(a,"1047")>=0||Array.IndexOf(a,"47")>=0))alt=final=='h';return;}if(alt)return;
 switch(final){case 'C':case 'a':col+=n;break;case 'D':col=Math.Max(baseCol,col-n);break;case 'G':case '`':col=baseCol+Math.Min(n,width)-1;break;
 case 'H':case 'f':{int last=Math.Max(0,cells.Count-1)/width;int rel=Math.Max(0,Math.Min(last,n-1-origin));origin=Math.Max(0,Math.Min(height-1,n-1-rel));col=rel*width+Math.Min(width,Math.Max(1,Arg(a,1,1)))-1;break;}
 case 'A':col=Math.Max(0,baseCol-n*width)+(col%width);break;case 'B':col=Math.Min(Math.Max(0,cells.Count-1)/width,baseCol/width+n)*width+col%width;break;
 case 'K':if(v==0)Blank(col,baseCol+width);else if(v==1)Blank(baseCol,col+1);else if(v==2)Blank(baseCol,baseCol+width);break;case 'J':if(v==0)Blank(col,cells.Count);else if(v==2||v==3){ResetLine();origin=0;}break;
 case 'P':if(col<cells.Count)cells.RemoveRange(col,Math.Min(n,cells.Count-col));break;case 'X':Blank(col,col+n);break;case '@':if(col<cells.Count)cells.InsertRange(col,System.Linq.Enumerable.Repeat(" ",Math.Min(n,Math.Max(0,Limit-cells.Count))));break;
 case 's':saveCol=col;break;case 'u':col=saveCol;break;}Clip();}
 internal void Feed(string text,DateTime t){foreach(char c in text){if(esc!=0){switch(esc){case 1:if(c=='['){esc=2;args.Clear();}else if(c==']'||c=='P'||c=='_'||c=='^'||c=='X')esc=3;else if(c>=' '&&c<='/')esc=5;else{if(c=='7')saveCol=col;if(c=='8')col=saveCol;esc=0;}break;case 2:if(c>=0x40&&c<=0x7e){Csi(c);esc=0;}else if(c=='\x1b')esc=1;else if(args.Length<128)args.Append(c);break;case 3:if(c=='\a')esc=0;else if(c=='\x1b')esc=4;break;case 4:esc=c=='\\'?0:3;break;case 5:if(c>='/')esc=0;break;}continue;}if(c=='\x1b'){esc=1;continue;}if(alt)continue;if(high!='\0'){char lead=high;high='\0';if(char.IsLowSurrogate(c)){string pair=new string(new[]{lead,c});Put(pair,CellWidth(char.ConvertToUtf32(lead,c),pair),t);continue;}Put("\uFFFD",1,t);}if(char.IsHighSurrogate(c)){Touch(t);high=c;continue;}switch(c){case '\r':col=Segment();break;case '\n':Commit(t);break;case '\b':col=Math.Max(0,col-1);break;case '\t':col=Math.Min(Limit-1,(col/8+1)*8);break;default:if(c>=' '&&c!='\x7f'){string v=c.ToString();Put(v,CellWidth(c,v),t);}break;}}}
}
}
