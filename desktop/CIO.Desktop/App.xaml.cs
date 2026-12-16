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
                MessageBox.Show(exception.ToString(), "CIO SQLite self-test", MessageBoxButton.OK, MessageBoxImage.Error);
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
