using System;
using System.IO;
using System.IO.Compression;
using System.Diagnostics;
using System.Reflection;
using System.Windows.Forms;
class Setup {
 [STAThread] static int Main(string[] args){
   try {
    bool check=args.Length==1 && args[0]=="--check";
    string root=check ? Path.Combine(Path.GetTempPath(),"Hotel-"+Guid.NewGuid()) :
      Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Programs","AgentsHotel",Guid.NewGuid().ToString("N"));
    if(!check && MessageBox.Show("Instalar Agents Hotel para este usuário e criar um atalho na Área de Trabalho?","Agents Hotel",MessageBoxButtons.OKCancel)!=DialogResult.OK)return 0;
    Directory.CreateDirectory(root);
    using(var stream=Assembly.GetExecutingAssembly().GetManifestResourceStream("hotel.zip"))
    using(var zip=new ZipArchive(stream,ZipArchiveMode.Read))zip.ExtractToDirectory(root);
    if(check) {
      var test=new ProcessStartInfo(Path.Combine(root,"runtime","python.exe"),"-c \"import tkinter,hotel.desktop;print('Hotel OK')\"");
      test.UseShellExecute=false;test.WorkingDirectory=root;test.CreateNoWindow=true;
      using(var proc=Process.Start(test)){proc.WaitForExit(); if(proc.ExitCode!=0)return 2;}
      var verify=new ProcessStartInfo(Path.Combine(root,"hotel","bin","bun.exe"),"build hotel/server.ts --target=bun --outdir=check");
      verify.UseShellExecute=false;verify.WorkingDirectory=root;verify.CreateNoWindow=true;
      using(var proc=Process.Start(verify)){proc.WaitForExit(); if(proc.ExitCode!=0)return 3;}
      Directory.Delete(root,true);return 0;
    }
    dynamic shell=Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell"));
    dynamic link=shell.CreateShortcut(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory),"Agents Hotel Desktop.lnk"));
    link.TargetPath=Path.Combine(root,"runtime","pythonw.exe");
    link.Arguments="\""+Path.Combine(root,"Agents Hotel.pyw")+"\"";
    link.WorkingDirectory=root;
    link.Save();
    MessageBox.Show("Instalação concluída. Abra Agents Hotel Desktop. Para propostas, instale Git.","Agents Hotel");
    return 0;
   }catch(Exception e){if(args.Length==0)MessageBox.Show(e.Message);return 1;}
 }
}
