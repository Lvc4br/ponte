using System.IO;
using System.Windows;

namespace EGT.CIO;

public partial class App : Application
{
    protected override void OnStartup(StartupEventArgs e)
    {
        if (Environment.GetCommandLineArgs().Contains("--database-self-test", StringComparer.OrdinalIgnoreCase))
        {
            try
            {
                LocalWorkspaceStore.RunSelfTest();
                Shutdown(0);
            }
            catch (Exception exception)
            {
                Environment.ExitCode = 1;
                System.Diagnostics.Trace.WriteLine(exception);
                try { File.WriteAllText(Path.Combine(Path.GetTempPath(), "CIO-0.4.0-SQLite-self-test-error.log"), exception.ToString()); } catch { }
                Shutdown(1);
            }
            return;
        }

        base.OnStartup(e);
        DispatcherUnhandledException += (_, args) =>
        {
            MessageBox.Show(
                $"O CIO encontrou um erro inesperado.\n\n{args.Exception.Message}",
                "CIO 0.4.0",
                MessageBoxButton.OK,
                MessageBoxImage.Error);
            args.Handled = true;
        };
    }
}
