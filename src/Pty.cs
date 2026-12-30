using System;
using System.ComponentModel;
using System.Runtime.InteropServices;
using System.IO;
using System.Text;
using System.Threading;
using Microsoft.Win32.SafeHandles;
namespace BenchTerm {
// Windows pseudoconsole: keep the reader draining while ClosePseudoConsole runs.
internal sealed class Pty : IDisposable {
 const int StartfUseStdHandles=0x00000100;
 [StructLayout(LayoutKind.Sequential)] struct Coord { public short X,Y; public Coord(int x,int y){X=(short)x;Y=(short)y;} }
 [StructLayout(LayoutKind.Sequential,CharSet=CharSet.Unicode)] struct Startup { public int cb; public IntPtr reserved,desktop,title; public int x,y,xs,ys,xc,yc,fill,flags; public short show,res2; public IntPtr reserved2,input,output,error; }
 [StructLayout(LayoutKind.Sequential)] struct StartupEx {public Startup s; public IntPtr attrs;}
 [StructLayout(LayoutKind.Sequential)] struct Proc {public IntPtr process,thread; public int pid,tid;}
 [DllImport("kernel32",SetLastError=true)] static extern bool CreatePipe(out SafeFileHandle r,out SafeFileHandle w,IntPtr attr,int n);
 [DllImport("kernel32")] static extern int CreatePseudoConsole(Coord size,SafeFileHandle input,SafeFileHandle output,uint flags,out IntPtr pc);
 [DllImport("kernel32")] static extern int ResizePseudoConsole(IntPtr pc,Coord size);
 [DllImport("kernel32")] static extern void ClosePseudoConsole(IntPtr pc);
 [DllImport("kernel32",SetLastError=true)] static extern bool InitializeProcThreadAttributeList(IntPtr list,int n,int flags,ref IntPtr size);
 [DllImport("kernel32",SetLastError=true)] static extern bool UpdateProcThreadAttribute(IntPtr list,uint flags,IntPtr attr,IntPtr value,IntPtr size,IntPtr old,IntPtr ret);
 [DllImport("kernel32")] static extern void DeleteProcThreadAttributeList(IntPtr list);
 [DllImport("kernel32",CharSet=CharSet.Unicode,SetLastError=true)] static extern bool CreateProcess(string app,StringBuilder cmd,IntPtr pa,IntPtr ta,bool inherit,uint flags,IntPtr env,string dir,ref StartupEx si,out Proc pi);
 [DllImport("kernel32")] static extern bool CloseHandle(IntPtr h);
 [DllImport("kernel32")] static extern uint WaitForSingleObject(IntPtr h,uint t);
 [DllImport("kernel32")] static extern bool TerminateProcess(IntPtr h,uint exit);
 readonly object gate=new object(); IntPtr pc,proc; public Stream Input,Output;
 static void Check(bool ok,[System.Runtime.CompilerServices.CallerLineNumber]int line=0){if(!ok){var e=new Win32Exception(Marshal.GetLastWin32Error());throw new IOException("Win32 "+e.NativeErrorCode+" @"+line+": "+e.Message,e);}}
 public Pty(string exe,string arguments,string directory,int cols,int rows,bool useConsoleHandles){ SafeFileHandle ri=null,wi=null,ro=null,wo=null; IntPtr a=IntPtr.Zero; bool init=false;
 try {Check(CreatePipe(out ri,out wi,IntPtr.Zero,0));Check(CreatePipe(out ro,out wo,IntPtr.Zero,0));
 Marshal.ThrowExceptionForHR(CreatePseudoConsole(new Coord(cols,rows),ri,wo,0,out pc)); ri.Dispose();wo.Dispose();
 IntPtr size=IntPtr.Zero;InitializeProcThreadAttributeList(IntPtr.Zero,1,0,ref size);a=Marshal.AllocHGlobal(size);Check(InitializeProcThreadAttributeList(a,1,0,ref size));init=true;
 Check(UpdateProcThreadAttribute(a,0,(IntPtr)0x00020016,pc,(IntPtr)IntPtr.Size,IntPtr.Zero,IntPtr.Zero));
 StartupEx si=new StartupEx();si.s.cb=Marshal.SizeOf(typeof(StartupEx));si.attrs=a;Proc pi;
 // An explicit zero handle set lets ConPTY supply its own standard streams for wsl.exe.
 if(useConsoleHandles)si.s.flags=StartfUseStdHandles;
 Check(CreateProcess(exe,new StringBuilder("\""+exe+"\" "+arguments),IntPtr.Zero,IntPtr.Zero,false,0x00080000,IntPtr.Zero,directory,ref si,out pi));
 proc=pi.process;CloseHandle(pi.thread);Input=new FileStream(wi,FileAccess.Write);Output=new FileStream(ro,FileAccess.Read);wi=null;ro=null;
 IntPtr h=proc;ThreadPool.QueueUserWorkItem(delegate{WaitForSingleObject(h,0xffffffff); lock(gate){CloseHandle(h);proc=IntPtr.Zero;}CloseConsole();});
 }catch(Exception ex){var trace=new System.Diagnostics.StackTrace(ex);Dispose();throw new IOException("ConPTY: "+ex.Message+" ("+string.Join(" → ",Array.ConvertAll(trace.GetFrames()??new System.Diagnostics.StackFrame[0],f=>f.GetMethod().Name))+")",ex);}finally{if(init)DeleteProcThreadAttributeList(a);if(a!=IntPtr.Zero)Marshal.FreeHGlobal(a);foreach(var f in new[]{ri,wo,wi,ro})if(f!=null)f.Dispose();}}
 public void Resize(int w,int h){lock(gate){if(pc!=IntPtr.Zero)ResizePseudoConsole(pc,new Coord(w,h));}}
 void CloseConsole(){IntPtr h;lock(gate){h=pc;pc=IntPtr.Zero;}if(h!=IntPtr.Zero)ClosePseudoConsole(h);}
 public void Dispose(){lock(gate){if(proc!=IntPtr.Zero)TerminateProcess(proc,1);}if(Input!=null)try{Input.Close();}catch{} CloseConsole();}
}
}
