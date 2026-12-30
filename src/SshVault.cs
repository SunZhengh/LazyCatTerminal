using System;using System.IO;using System.Text;using System.Security.Cryptography;
namespace BenchTerm {
internal sealed class SecretChoice {internal string Value;internal bool Remember;internal SecretChoice(string value,bool remember){Value=value;Remember=remember;}}
// Use Windows DPAPI, CurrentUser scope. No secret is serialized into a connection, diagnostic bridge or profile.
internal sealed class SshVault {
 static readonly object gate=new object();readonly string dir;internal SshVault(string store){dir=Path.Combine(store,"ssh-credentials");}
 static byte[] Binding(Connection c){if(c==null||c.kind!="ssh")throw new ArgumentException(UiLang.T("请选择 SSH 连接。","Select an SSH connection."));c.ValidateSsh();string key=c.sshAuth=="key"?Path.GetFullPath(c.sshKey).ToUpperInvariant():"";string id=string.Join("\0",new[]{"BenchTerm/SSH/1",c.sshHost.ToLowerInvariant(),c.sshPort.ToString(System.Globalization.CultureInfo.InvariantCulture),c.sshUser,c.sshAuth,key});using(var h=SHA256.Create())return h.ComputeHash(Encoding.UTF8.GetBytes(id));}
 string FileName(byte[] b){return Path.Combine(dir,BitConverter.ToString(b).Replace("-","")+".bin");}
 internal string Read(Connection c,out string ticket){lock(gate){var b=Binding(c);var path=FileName(b);ticket=null;if(!File.Exists(path))return null;byte[] cipher=File.ReadAllBytes(path),plain=null;try{plain=ProtectedData.Unprotect(cipher,b,DataProtectionScope.CurrentUser);ticket=Convert.ToBase64String(cipher);return Encoding.UTF8.GetString(plain);}finally{if(plain!=null)Array.Clear(plain,0,plain.Length);}}}
 internal void Save(Connection c,string secret){if(secret==null)throw new ArgumentNullException("secret");lock(gate){var b=Binding(c);string path=FileName(b);Directory.CreateDirectory(dir);byte[] plain=Encoding.UTF8.GetBytes(secret);string tmp=path+Guid.NewGuid().ToString("N")+".tmp";try{byte[] cipher=ProtectedData.Protect(plain,b,DataProtectionScope.CurrentUser);File.WriteAllBytes(tmp,cipher);if(File.Exists(path))File.Replace(tmp,path,null);else File.Move(tmp,path);}finally{Array.Clear(plain,0,plain.Length);if(File.Exists(tmp))File.Delete(tmp);}}}
 internal bool Forget(Connection c,string expected=null){lock(gate){string path=FileName(Binding(c));if(!File.Exists(path))return false;if(expected!=null&&!string.Equals(expected,Convert.ToBase64String(File.ReadAllBytes(path)),StringComparison.Ordinal))return false;File.Delete(path);return true;}}
}
}
