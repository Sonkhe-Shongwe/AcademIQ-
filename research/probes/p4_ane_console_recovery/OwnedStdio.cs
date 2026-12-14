// Source-only GUI-subsystem candidate. Never allocates/attaches a console.
using System;
using System.IO;
using System.Text;
using System.Runtime.InteropServices;
internal static class OwnedStdio {
 [DllImport("kernel32.dll",SetLastError=true)] static extern IntPtr GetStdHandle(int kind);
 [DllImport("kernel32.dll",SetLastError=true)] static extern uint GetFileType(IntPtr handle);
 static void Pipe(int kind){
  IntPtr h=GetStdHandle(kind);
  if(h==IntPtr.Zero||h==new IntPtr(-1)||GetFileType(h)!=3)throw new InvalidOperationException("PRESENTER_PIPE");
 }
 internal static void Bind(){
  Pipe(-10);Pipe(-11);Pipe(-12);
  Stream input=Console.OpenStandardInput(),output=Console.OpenStandardOutput(),error=Console.OpenStandardError();
  if(input==Stream.Null||output==Stream.Null||error==Stream.Null||!input.CanRead||!output.CanWrite||!error.CanWrite)throw new InvalidOperationException("PRESENTER_PIPE");
  Console.SetIn(new StreamReader(input,Encoding.ASCII,false,1024));
  Console.SetOut(new StreamWriter(output,Encoding.ASCII,1024){AutoFlush=true});
  Console.SetError(new StreamWriter(error,Encoding.ASCII,1024){AutoFlush=true});
 }
}
