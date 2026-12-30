using System;
using System.Drawing;
using System.Windows.Forms;

namespace BenchTerm {
internal partial class MainWindow {
    Icon defaultAppIcon;
    Icon grumpyCatAppIcon;

    void InitializeAppIcon(){
        try { defaultAppIcon = Icon.ExtractAssociatedIcon(Application.ExecutablePath); }
        catch (ArgumentException) {}
        Icon = defaultAppIcon;
        Disposed += (sender, args) => {
            if (defaultAppIcon != null) defaultAppIcon.Dispose();
            if (grumpyCatAppIcon != null) grumpyCatAppIcon.Dispose();
        };
    }

    Icon GetAppIcon(string name){
        if (name != "grumpy-cat") return defaultAppIcon;
        if (grumpyCatAppIcon == null) grumpyCatAppIcon = new Icon(typeof(MainWindow), "grumpy-cat.ico");
        return grumpyCatAppIcon;
    }
}
}
