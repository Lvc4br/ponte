using System.Windows;

namespace EGT.CIO;

public partial class App : Application
{
    protected override void OnStartup(StartupEventArgs e)
    {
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
