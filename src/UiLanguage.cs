namespace BenchTerm {
// One UI language per process. This is not a shell or device locale; never transform a terminal byte stream.
internal static class UiLang {
 internal static volatile bool English;
 internal static string T(string zh,string en){return English?en:zh;}
 internal static string Set(string value){English=value=="en";return English?"en":"zh-CN";}
}
}
