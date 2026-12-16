using System.IO;
using System.Text.Json;
using System.Windows;
using Microsoft.Web.WebView2.Core;
using Microsoft.Win32;

namespace EGT.CIO;

public partial class MainWindow : Window
{
    private readonly LocalWorkspaceStore _store = new();
    private bool _smokeTest;

    public MainWindow()
    {
        InitializeComponent();
        _smokeTest = Environment.GetCommandLineArgs().Contains("--smoke-test", StringComparer.OrdinalIgnoreCase);
        Loaded += OnLoaded;
    }

    private async void OnLoaded(object sender, RoutedEventArgs e)
    {
        try
        {
            var dataRoot = Path.Combine(AppContext.BaseDirectory, "data");
            var profile = Path.Combine(dataRoot, "webview2");
            Directory.CreateDirectory(profile);
            var environment = await CoreWebView2Environment.CreateAsync(null, profile);
            await Browser.EnsureCoreWebView2Async(environment);
            Browser.CoreWebView2.WebMessageReceived += OnWebMessageReceived;
            Browser.CoreWebView2.NavigationCompleted += (_, args) =>
            {
                if (_smokeTest && args.IsSuccess) Dispatcher.BeginInvoke(new Action(Close));
            };

            var webRoot = Path.Combine(AppContext.BaseDirectory, "wwwroot");
            var index = Path.Combine(webRoot, "index.html");
            if (!File.Exists(index))
                throw new FileNotFoundException("A interface React não foi compilada. Execute o build da versão 0.4.0.", index);

            Browser.CoreWebView2.SetVirtualHostNameToFolderMapping(
                "cio.local", webRoot, CoreWebView2HostResourceAccessKind.DenyCors);
            await Browser.CoreWebView2.AddScriptToExecuteOnDocumentCreatedAsync(BridgeBootstrap);
            Browser.Source = new Uri("https://cio.local/index.html?cioDesktop=1");
        }
        catch (Exception exception)
        {
            var message = exception.Message.Contains("WebView2", StringComparison.OrdinalIgnoreCase)
                ? "O Microsoft Edge WebView2 Runtime não foi encontrado. Instale o runtime oficial do Microsoft Edge WebView2 e abra o CIO novamente.\n\n"
                : "Não foi possível iniciar o CIO 0.4.0.\n\n";
            MessageBox.Show(message + exception.Message, "CIO 0.4.0", MessageBoxButton.OK, MessageBoxImage.Error);
            Close();
        }
    }

    private void OnWebMessageReceived(object? sender, CoreWebView2WebMessageReceivedEventArgs e)
    {
        string id = "";
        object result;
        try
        {
            using var request = JsonDocument.Parse(e.WebMessageAsJson);
            var root = request.RootElement;
            id = root.TryGetProperty("id", out var idElement) ? idElement.GetString() ?? "" : "";
            var method = root.TryGetProperty("method", out var methodElement) ? methodElement.GetString() : "";
            var payload = root.TryGetProperty("payload", out var payloadElement) ? payloadElement : default;
            result = method switch
            {
                "loadWorkspace" => _store.LoadWorkspace(),
                "saveWorkspace" => _store.SaveWorkspace(payload),
                "saveSpreadsheet" => SaveSpreadsheet(payload),
                "loadPreferences" => _store.LoadPreferences(),
                "savePreferences" => _store.SavePreferences(payload),
                _ => new { ok = false, error = "Operação local não reconhecida." }
            };
        }
        catch (Exception exception)
        {
            result = new { ok = false, error = exception.Message };
        }

        Browser.CoreWebView2.PostWebMessageAsJson(JsonSerializer.Serialize(new { id, result }));
    }

    private object SaveSpreadsheet(JsonElement payload)
    {
        try
        {
            var requestedName = payload.TryGetProperty("fileName", out var nameElement)
                ? nameElement.GetString() ?? "Planilha.xlsx"
                : "Planilha.xlsx";
            var safeName = string.Concat(Path.GetFileNameWithoutExtension(requestedName)
                .Select(character => Path.GetInvalidFileNameChars().Contains(character) ? '_' : character));
            var fileName = (string.IsNullOrWhiteSpace(safeName) ? "Planilha" : safeName) + ".xlsx";
            var path = payload.TryGetProperty("path", out var pathElement)
                ? pathElement.GetString()
                : null;
            if (string.IsNullOrWhiteSpace(path))
            {
                var dialog = new SaveFileDialog
                {
                    Title = "Salvar planilha do CIO",
                    InitialDirectory = Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory),
                    FileName = fileName,
                    DefaultExt = ".xlsx",
                    AddExtension = true,
                    Filter = "Pasta de trabalho do Excel (*.xlsx)|*.xlsx",
                    OverwritePrompt = true
                };
                if (dialog.ShowDialog(this) != true)
                    return new { ok = false, cancelled = true };
                path = dialog.FileName;
            }

            if (!string.Equals(Path.GetExtension(path), ".xlsx", StringComparison.OrdinalIgnoreCase))
                path += ".xlsx";
            if (!payload.TryGetProperty("base64", out var dataElement))
                return new { ok = false, error = "O conteúdo da planilha não foi recebido." };

            var bytes = Convert.FromBase64String(dataElement.GetString() ?? "");
            var directory = Path.GetDirectoryName(path);
            if (!string.IsNullOrEmpty(directory))
                Directory.CreateDirectory(directory);
            var temporaryPath = path + ".tmp";
            File.WriteAllBytes(temporaryPath, bytes);
            File.Move(temporaryPath, path, true);
            return new { ok = true, path };
        }
        catch (Exception exception)
        {
            return new { ok = false, error = exception.Message };
        }
    }

    private const string BridgeBootstrap = """
        (() => {
          const pending = new Map();
          let sequence = 0;
          window.chrome.webview.addEventListener("message", event => {
            const message = event.data;
            const task = pending.get(message.id);
            if (!task) return;
            pending.delete(message.id);
            task.resolve(message.result);
          });
          const call = (method, payload = null) => new Promise((resolve, reject) => {
            const id = String(++sequence) + "-" + Date.now().toString(36);
            pending.set(id, { resolve, reject });
            window.chrome.webview.postMessage({ id, method, payload });
          });
          window.pywebview = { api: {
            loadWorkspace: () => call("loadWorkspace"),
            saveWorkspace: tables => call("saveWorkspace", tables),
            saveSpreadsheet: (fileName, base64, path) => call("saveSpreadsheet", { fileName, base64, path }),
            loadPreferences: () => call("loadPreferences"),
            savePreferences: preferences => call("savePreferences", preferences)
          }};
          window.dispatchEvent(new Event("pywebviewready"));
        })();
        """;
}
