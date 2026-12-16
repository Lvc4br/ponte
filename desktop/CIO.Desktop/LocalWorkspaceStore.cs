using System.Globalization;
using System.IO;
using System.Text.Json;
using Microsoft.Data.Sqlite;

namespace EGT.CIO;

internal sealed class LocalWorkspaceStore
{
    static LocalWorkspaceStore()
    {
        SQLitePCL.raw.SetProvider(new SQLitePCL.SQLite3Provider_winsqlite3());
        SQLitePCL.raw.FreezeProvider();
    }

    private readonly string _databasePath;
    private readonly string _preferencesPath;
    private readonly object _sync = new();

    public LocalWorkspaceStore(string? dataDirectory = null)
    {
        dataDirectory ??= Path.Combine(AppContext.BaseDirectory, "data");
        Directory.CreateDirectory(dataDirectory);
        _databasePath = Path.Combine(dataDirectory, "registros.sqlite3");
        _preferencesPath = Path.Combine(dataDirectory, "preferences.json");
        Initialize();
    }

    public static void RunSelfTest()
    {
        var temporaryRoot = Path.Combine(Path.GetTempPath(), "CIO-0.4.0-SQLite-Test-" + Guid.NewGuid().ToString("N"));
        try
        {
            var store = new LocalWorkspaceStore(temporaryRoot);
            using var sample = JsonDocument.Parse("""
                [{
                  "id":"self-test-table",
                  "name":"Teste de persistência",
                  "collection":"Estruturas de concreto",
                  "description":"Teste automatizado isolado",
                  "rows":[
                    {"obra":"TESTE-001","comprimento_m":12.5,"volume_m3":8.2},
                    {"obra":"TESTE-002","comprimento_m":9.0,"volume_m3":4.1}
                  ]
                }]
                """);
            var saved = JsonSerializer.SerializeToElement(store.SaveWorkspace(sample.RootElement));
            if (!saved.GetProperty("ok").GetBoolean())
                throw new InvalidOperationException("Não foi possível gravar o teste no SQLite.");

            var loaded = JsonSerializer.SerializeToElement(store.LoadWorkspace());
            var tables = loaded.GetProperty("tables");
            if (tables.GetArrayLength() != 1 || tables[0].GetProperty("rows").GetArrayLength() != 2)
                throw new InvalidOperationException("A leitura do SQLite não retornou os dois registros esperados.");

            using var empty = JsonDocument.Parse("[]");
            var cleared = JsonSerializer.SerializeToElement(store.SaveWorkspace(empty.RootElement));
            if (!cleared.GetProperty("ok").GetBoolean())
                throw new InvalidOperationException("Não foi possível limpar os dados temporários do teste.");

            var legacyRoot = temporaryRoot + "-legacy";
            Directory.CreateDirectory(legacyRoot);
            using (var legacyDb = new SqliteConnection(new SqliteConnectionStringBuilder
            {
                DataSource = Path.Combine(legacyRoot, "registros.sqlite3"),
                Mode = SqliteOpenMode.ReadWriteCreate
            }.ToString()))
            {
                legacyDb.Open();
                using var seed = legacyDb.CreateCommand();
                seed.CommandText = """
                    CREATE TABLE records (
                        id INTEGER PRIMARY KEY AUTOINCREMENT,
                        payload TEXT NOT NULL,
                        source_file TEXT,
                        source_sheet TEXT
                    );
                    CREATE TABLE imported_excel_files (
                        sha256 TEXT PRIMARY KEY,
                        file_name TEXT NOT NULL,
                        imported_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                        record_count INTEGER NOT NULL
                    );
                    INSERT INTO records(payload, source_file, source_sheet)
                    VALUES
                        ('{"obra":"LEGADO-001","comprimento_m":15.5}', 'obras.xlsx', 'Planilha1'),
                        ('{"obra":"LEGADO-002","comprimento_m":21.0}', 'obras.xlsx', 'Planilha1');
                    INSERT INTO imported_excel_files(sha256, file_name, record_count)
                    VALUES ('sha256-teste', 'obras.xlsx', 2);
                    """;
                seed.ExecuteNonQuery();
            }

            var migratedStore = new LocalWorkspaceStore(legacyRoot);
            var migrated = JsonSerializer.SerializeToElement(migratedStore.LoadWorkspace());
            var migratedTables = migrated.GetProperty("tables");
            if (migratedTables.GetArrayLength() != 1 ||
                migratedTables[0].GetProperty("rows").GetArrayLength() != 2 ||
                migratedTables[0].GetProperty("rows")[0].GetProperty("obra").GetString() != "LEGADO-001")
                throw new InvalidOperationException("A migração não preservou os registros da base anterior.");

            using (var verifyLegacy = new SqliteConnection(new SqliteConnectionStringBuilder
            {
                DataSource = Path.Combine(legacyRoot, "registros.sqlite3"),
                Mode = SqliteOpenMode.ReadOnly
            }.ToString()))
            {
                verifyLegacy.Open();
                using var verify = verifyLegacy.CreateCommand();
                verify.CommandText = "SELECT (SELECT COUNT(*) FROM records), (SELECT COUNT(*) FROM imported_excel_files);";
                using var reader = verify.ExecuteReader();
                if (!reader.Read() || reader.GetInt64(0) != 2 || reader.GetInt64(1) != 1)
                    throw new InvalidOperationException("A migração alterou ou removeu dados da base anterior.");
            }
        }
        finally
        {
            // Microsoft.Data.Sqlite pools native connections; release them before
            // deleting the temporary database directory on Windows.
            SqliteConnection.ClearAllPools();
            if (Directory.Exists(temporaryRoot))
                Directory.Delete(temporaryRoot, true);
            if (Directory.Exists(temporaryRoot + "-legacy"))
                Directory.Delete(temporaryRoot + "-legacy", true);
        }
    }

    private SqliteConnection Open()
    {
        var connection = new SqliteConnection(new SqliteConnectionStringBuilder
        {
            DataSource = _databasePath,
            Mode = SqliteOpenMode.ReadWriteCreate,
            Cache = SqliteCacheMode.Shared
        }.ToString());
        connection.Open();
        using var pragma = connection.CreateCommand();
        pragma.CommandText = "PRAGMA foreign_keys=ON; PRAGMA busy_timeout=30000;";
        pragma.ExecuteNonQuery();
        return connection;
    }

    private void Initialize()
    {
        lock (_sync)
        using (var db = Open())
        using (var cmd = db.CreateCommand())
        {
            cmd.CommandText = """
                PRAGMA journal_mode=WAL;
                CREATE TABLE IF NOT EXISTS ponte_schema_version (
                    component TEXT PRIMARY KEY, version INTEGER NOT NULL
                );
                CREATE TABLE IF NOT EXISTS workspace_projects (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    name TEXT NOT NULL,
                    description TEXT NOT NULL DEFAULT '',
                    metadata_json TEXT NOT NULL DEFAULT '{}',
                    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
                );
                CREATE TABLE IF NOT EXISTS workspace_tables (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    project_id INTEGER NOT NULL REFERENCES workspace_projects(id) ON DELETE CASCADE,
                    name TEXT NOT NULL,
                    description TEXT NOT NULL DEFAULT '',
                    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    UNIQUE(project_id, name)
                );
                CREATE TABLE IF NOT EXISTS workspace_columns (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    table_id INTEGER NOT NULL REFERENCES workspace_tables(id) ON DELETE CASCADE,
                    name TEXT NOT NULL,
                    data_type TEXT NOT NULL,
                    required INTEGER NOT NULL DEFAULT 0,
                    default_json TEXT,
                    formula TEXT,
                    position INTEGER NOT NULL DEFAULT 0,
                    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    UNIQUE(table_id, name)
                );
                CREATE TABLE IF NOT EXISTS workspace_records (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    table_id INTEGER NOT NULL REFERENCES workspace_tables(id) ON DELETE CASCADE,
                    values_json TEXT NOT NULL,
                    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
                );
                CREATE INDEX IF NOT EXISTS idx_workspace_records_table
                    ON workspace_records(table_id, id);
                CREATE TABLE IF NOT EXISTS workspace_record_classifications (
                    record_id INTEGER PRIMARY KEY REFERENCES workspace_records(id) ON DELETE CASCADE,
                    work_type TEXT NOT NULL,
                    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
                );
                """;
            cmd.ExecuteNonQuery();

            using var columns = db.CreateCommand();
            columns.CommandText = "PRAGMA table_info(workspace_columns);";
            using var reader = columns.ExecuteReader();
            var hasFormula = false;
            while (reader.Read())
                if (string.Equals(reader.GetString(1), "formula", StringComparison.OrdinalIgnoreCase))
                    hasFormula = true;
            reader.Close();
            if (!hasFormula)
            {
                using var alter = db.CreateCommand();
                alter.CommandText = "ALTER TABLE workspace_columns ADD COLUMN formula TEXT;";
                alter.ExecuteNonQuery();
            }
            MigrateLegacyRecords(db);

            using var version = db.CreateCommand();
            version.CommandText = """
                INSERT INTO ponte_schema_version(component, version) VALUES('workspace', 3)
                ON CONFLICT(component) DO UPDATE SET version=MAX(version, excluded.version);
                """;
            version.ExecuteNonQuery();
        }
    }

    private static void MigrateLegacyRecords(SqliteConnection db)
    {
        using (var marker = db.CreateCommand())
        {
            marker.CommandText = "SELECT version FROM ponte_schema_version WHERE component='legacy_records_import';";
            var applied = marker.ExecuteScalar();
            if (applied is not null && applied is not DBNull && Convert.ToInt32(applied, CultureInfo.InvariantCulture) >= 1)
                return;
        }

        using (var exists = db.CreateCommand())
        {
            exists.CommandText = "SELECT 1 FROM sqlite_master WHERE type='table' AND name='records' LIMIT 1;";
            if (exists.ExecuteScalar() is null)
            {
                MarkLegacyMigration(db);
                return;
            }
        }

        var legacyColumns = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        using (var info = db.CreateCommand())
        {
            info.CommandText = "PRAGMA table_info(records);";
            using var reader = info.ExecuteReader();
            while (reader.Read()) legacyColumns.Add(reader.GetString(1));
        }
        if (!legacyColumns.Contains("payload"))
        {
            MarkLegacyMigration(db);
            return;
        }

        var selectSourceFile = legacyColumns.Contains("source_file") ? "source_file" : "NULL";
        var selectSourceSheet = legacyColumns.Contains("source_sheet") ? "source_sheet" : "NULL";
        var legacyRows = new List<(long Id, string Payload, string? SourceFile, string? SourceSheet)>();
        using (var read = db.CreateCommand())
        {
            read.CommandText = $"SELECT id, payload, {selectSourceFile}, {selectSourceSheet} FROM records ORDER BY id;";
            using var reader = read.ExecuteReader();
            while (reader.Read())
                legacyRows.Add((
                    reader.GetInt64(0),
                    reader.IsDBNull(1) ? "{}" : reader.GetString(1),
                    reader.IsDBNull(2) ? null : reader.GetString(2),
                    reader.IsDBNull(3) ? null : reader.GetString(3)));
        }

        if (legacyRows.Count == 0)
        {
            MarkLegacyMigration(db);
            return;
        }

        using var transaction = db.BeginTransaction();
        try
        {
            long projectId;
            using (var project = db.CreateCommand())
            {
                project.Transaction = transaction;
                project.CommandText = "SELECT id FROM workspace_projects WHERE name=$name LIMIT 1;";
                project.Parameters.AddWithValue("$name", "Infraestrutura");
                var found = project.ExecuteScalar();
                if (found is not null && found is not DBNull)
                    projectId = Convert.ToInt64(found, CultureInfo.InvariantCulture);
                else
                {
                    using var create = db.CreateCommand();
                    create.Transaction = transaction;
                    create.CommandText = "INSERT INTO workspace_projects(name, description) VALUES($name, $description); SELECT last_insert_rowid();";
                    create.Parameters.AddWithValue("$name", "Infraestrutura");
                    create.Parameters.AddWithValue("$description", "Registros preservados da base local da versão anterior do CIO.");
                    projectId = Convert.ToInt64(create.ExecuteScalar(), CultureInfo.InvariantCulture);
                }
            }

            long tableId;
            using (var table = db.CreateCommand())
            {
                table.Transaction = transaction;
                table.CommandText = "SELECT id FROM workspace_tables WHERE project_id=$project AND name=$name LIMIT 1;";
                table.Parameters.AddWithValue("$project", projectId);
                table.Parameters.AddWithValue("$name", "Dados migrados da versão anterior");
                var found = table.ExecuteScalar();
                if (found is not null && found is not DBNull)
                    tableId = Convert.ToInt64(found, CultureInfo.InvariantCulture);
                else
                {
                    using var create = db.CreateCommand();
                    create.Transaction = transaction;
                    create.CommandText = """
                        INSERT INTO workspace_tables(project_id, name, description)
                        VALUES($project, $name, $description);
                        SELECT last_insert_rowid();
                        """;
                    create.Parameters.AddWithValue("$project", projectId);
                    create.Parameters.AddWithValue("$name", "Dados migrados da versão anterior");
                    create.Parameters.AddWithValue("$description", "Registros importados automaticamente sem excluir a tabela records original.");
                    tableId = Convert.ToInt64(create.ExecuteScalar(), CultureInfo.InvariantCulture);
                }
            }

            foreach (var legacy in legacyRows)
            {
                var values = new Dictionary<string, JsonElement>(StringComparer.Ordinal);
                try
                {
                    using var document = JsonDocument.Parse(legacy.Payload);
                    if (document.RootElement.ValueKind == JsonValueKind.Object)
                    {
                        foreach (var property in document.RootElement.EnumerateObject())
                            values[property.Name] = property.Value.Clone();
                    }
                    else
                    {
                        values["conteudo_original"] = document.RootElement.Clone();
                    }
                }
                catch (JsonException)
                {
                    values["conteudo_original"] = JsonSerializer.SerializeToElement(legacy.Payload);
                }

                values["registro_legado_id"] = JsonSerializer.SerializeToElement(legacy.Id);
                if (!string.IsNullOrWhiteSpace(legacy.SourceFile) && !values.ContainsKey("arquivo_origem"))
                    values["arquivo_origem"] = JsonSerializer.SerializeToElement(legacy.SourceFile);
                if (!string.IsNullOrWhiteSpace(legacy.SourceSheet) && !values.ContainsKey("aba_origem"))
                    values["aba_origem"] = JsonSerializer.SerializeToElement(legacy.SourceSheet);

                foreach (var field in values.Keys)
                {
                    using var ensureColumn = db.CreateCommand();
                    ensureColumn.Transaction = transaction;
                    ensureColumn.CommandText = """
                        INSERT OR IGNORE INTO workspace_columns(table_id, name, data_type, position)
                        VALUES($table, $name, $type,
                            (SELECT COALESCE(MAX(position)+1, 0) FROM workspace_columns WHERE table_id=$table));
                        """;
                    ensureColumn.Parameters.AddWithValue("$table", tableId);
                    ensureColumn.Parameters.AddWithValue("$name", field);
                    ensureColumn.Parameters.AddWithValue("$type", values[field].ValueKind switch
                    {
                        JsonValueKind.Number => "decimal",
                        JsonValueKind.True or JsonValueKind.False => "boolean",
                        JsonValueKind.Object or JsonValueKind.Array => "json",
                        _ => "text"
                    });
                    ensureColumn.ExecuteNonQuery();
                }

                using var insert = db.CreateCommand();
                insert.Transaction = transaction;
                insert.CommandText = "INSERT INTO workspace_records(table_id, values_json) VALUES($table, $values);";
                insert.Parameters.AddWithValue("$table", tableId);
                insert.Parameters.AddWithValue("$values", JsonSerializer.Serialize(values));
                insert.ExecuteNonQuery();
            }

            using (var marker = db.CreateCommand())
            {
                marker.Transaction = transaction;
                marker.CommandText = """
                    INSERT INTO ponte_schema_version(component, version) VALUES('legacy_records_import', 1)
                    ON CONFLICT(component) DO UPDATE SET version=MAX(version, excluded.version);
                    """;
                marker.ExecuteNonQuery();
            }
            transaction.Commit();
        }
        catch
        {
            transaction.Rollback();
            throw;
        }
    }

    private static void MarkLegacyMigration(SqliteConnection db)
    {
        using var marker = db.CreateCommand();
        marker.CommandText = """
            INSERT INTO ponte_schema_version(component, version) VALUES('legacy_records_import', 1)
            ON CONFLICT(component) DO UPDATE SET version=MAX(version, excluded.version);
            """;
        marker.ExecuteNonQuery();
    }

    public object LoadWorkspace()
    {
        lock (_sync)
        using (var db = Open())
        {
            var tables = new List<Dictionary<string, object?>>();
            using var projectsCommand = db.CreateCommand();
            projectsCommand.CommandText = "SELECT id, name FROM workspace_projects ORDER BY name COLLATE NOCASE, id;";
            using var projectsReader = projectsCommand.ExecuteReader();
            var projects = new List<(long Id, string Name)>();
            while (projectsReader.Read())
                projects.Add((projectsReader.GetInt64(0), projectsReader.GetString(1)));
            projectsReader.Close();

            foreach (var project in projects)
            {
                using var tableCommand = db.CreateCommand();
                tableCommand.CommandText = """
                    SELECT id, name, description, updated_at
                    FROM workspace_tables WHERE project_id=$project
                    ORDER BY name COLLATE NOCASE, id;
                    """;
                tableCommand.Parameters.AddWithValue("$project", project.Id);
                using var tableReader = tableCommand.ExecuteReader();
                var projectTables = new List<(long Id, string Name, string Description, string Updated)>();
                while (tableReader.Read())
                    projectTables.Add((
                        tableReader.GetInt64(0),
                        tableReader.GetString(1),
                        tableReader.GetString(2),
                        tableReader.IsDBNull(3) ? "" : tableReader.GetString(3)));
                tableReader.Close();

                foreach (var table in projectTables)
                {
                    var rows = new List<Dictionary<string, object?>>();
                    var workTypes = new Dictionary<long, string>();
                    using (var typeCommand = db.CreateCommand())
                    {
                        typeCommand.CommandText = """
                            SELECT c.record_id, c.work_type
                            FROM workspace_record_classifications c
                            JOIN workspace_records r ON r.id=c.record_id
                            WHERE r.table_id=$table;
                            """;
                        typeCommand.Parameters.AddWithValue("$table", table.Id);
                        using var typeReader = typeCommand.ExecuteReader();
                        while (typeReader.Read())
                            workTypes[typeReader.GetInt64(0)] = typeReader.GetString(1);
                    }

                    using (var recordsCommand = db.CreateCommand())
                    {
                        recordsCommand.CommandText = "SELECT id, values_json FROM workspace_records WHERE table_id=$table ORDER BY id;";
                        recordsCommand.Parameters.AddWithValue("$table", table.Id);
                        using var recordsReader = recordsCommand.ExecuteReader();
                        while (recordsReader.Read())
                        {
                            var id = recordsReader.GetInt64(0);
                            var values = JsonSerializer.Deserialize<Dictionary<string, JsonElement>>(recordsReader.GetString(1))
                                         ?? new Dictionary<string, JsonElement>();
                            var row = values.ToDictionary(pair => pair.Key, pair => (object?)pair.Value);
                            row["__record_id"] = id.ToString(CultureInfo.InvariantCulture);
                            if (workTypes.TryGetValue(id, out var workType) &&
                                (!row.TryGetValue("tipo_obra", out var current) ||
                                 current is not JsonElement element ||
                                 element.ValueKind == JsonValueKind.Null ||
                                 (element.ValueKind == JsonValueKind.String && string.IsNullOrWhiteSpace(element.GetString()))))
                                row["tipo_obra"] = workType;
                            rows.Add(row);
                        }
                    }

                    var columns = new List<Dictionary<string, object?>>();
                    using (var columnsCommand = db.CreateCommand())
                    {
                        columnsCommand.CommandText = """
                            SELECT id, table_id, name, data_type, required, default_json, formula, position
                            FROM workspace_columns WHERE table_id=$table ORDER BY position, id;
                            """;
                        columnsCommand.Parameters.AddWithValue("$table", table.Id);
                        using var columnsReader = columnsCommand.ExecuteReader();
                        while (columnsReader.Read())
                        {
                            object? defaultValue = null;
                            if (!columnsReader.IsDBNull(5))
                            {
                                try { defaultValue = JsonDocument.Parse(columnsReader.GetString(5)).RootElement.Clone(); }
                                catch (JsonException) { }
                            }
                            columns.Add(new Dictionary<string, object?>
                            {
                                ["id"] = columnsReader.GetInt64(0),
                                ["table_id"] = columnsReader.GetInt64(1),
                                ["name"] = columnsReader.GetString(2),
                                ["data_type"] = columnsReader.GetString(3),
                                ["required"] = columnsReader.GetInt64(4) != 0,
                                ["default"] = defaultValue,
                                ["formula"] = columnsReader.IsDBNull(6) ? null : columnsReader.GetString(6),
                                ["position"] = columnsReader.GetInt64(7)
                            });
                        }
                    }

                    var updated = table.Updated;
                    if (DateTime.TryParse(updated, CultureInfo.InvariantCulture, DateTimeStyles.AssumeLocal, out var parsed))
                        updated = parsed.ToString("dd/MM/yyyy", CultureInfo.GetCultureInfo("pt-BR"));

                    tables.Add(new Dictionary<string, object?>
                    {
                        ["id"] = table.Id.ToString(CultureInfo.InvariantCulture),
                        ["name"] = table.Name,
                        ["collection"] = project.Name,
                        ["description"] = table.Description,
                        ["rows"] = rows,
                        ["updated"] = updated,
                        ["source"] = "LOCAL",
                        ["status"] = "Validada",
                        ["columns"] = columns
                    });
                }
            }
            return new { ok = true, tables };
        }
    }

    public object SaveWorkspace(JsonElement input)
    {
        if (input.ValueKind != JsonValueKind.Array)
            return new { ok = false, error = "Formato inválido para a lista de tabelas." };

        lock (_sync)
        using (var db = Open())
        using (var transaction = db.BeginTransaction())
        {
            try
            {
                var projects = new Dictionary<string, long>(StringComparer.OrdinalIgnoreCase);
                using (var command = db.CreateCommand())
                {
                    command.Transaction = transaction;
                    command.CommandText = "SELECT id, name FROM workspace_projects;";
                    using var reader = command.ExecuteReader();
                    while (reader.Read()) projects[reader.GetString(1)] = reader.GetInt64(0);
                }

                var retainedTables = new HashSet<long>();
                var idMap = new Dictionary<string, string>();
                var recordIds = new Dictionary<string, List<string>>();

                foreach (var item in input.EnumerateArray())
                {
                    if (item.ValueKind != JsonValueKind.Object) continue;
                    var rawId = GetString(item, "id");
                    var name = GetString(item, "name").Trim();
                    var collection = GetString(item, "collection", "Estruturas de concreto");
                    var description = GetString(item, "description");
                    if (string.IsNullOrWhiteSpace(rawId) || string.IsNullOrWhiteSpace(name)) continue;

                    if (!projects.TryGetValue(collection, out var projectId))
                    {
                        using var createProject = db.CreateCommand();
                        createProject.Transaction = transaction;
                        createProject.CommandText = "INSERT INTO workspace_projects(name, description) VALUES($name, ''); SELECT last_insert_rowid();";
                        createProject.Parameters.AddWithValue("$name", collection);
                        projectId = Convert.ToInt64(createProject.ExecuteScalar(), CultureInfo.InvariantCulture);
                        projects[collection] = projectId;
                    }

                    long tableId = 0;
                    if (long.TryParse(rawId, NumberStyles.Integer, CultureInfo.InvariantCulture, out var requestedId))
                    {
                        using var exists = db.CreateCommand();
                        exists.Transaction = transaction;
                        exists.CommandText = "SELECT id FROM workspace_tables WHERE id=$id;";
                        exists.Parameters.AddWithValue("$id", requestedId);
                        var found = exists.ExecuteScalar();
                        if (found is not null && found is not DBNull) tableId = Convert.ToInt64(found, CultureInfo.InvariantCulture);
                    }
                    if (tableId == 0)
                    {
                        using var createTable = db.CreateCommand();
                        createTable.Transaction = transaction;
                        createTable.CommandText = """
                            INSERT INTO workspace_tables(project_id, name, description)
                            VALUES($project, $name, $description);
                            SELECT last_insert_rowid();
                            """;
                        createTable.Parameters.AddWithValue("$project", projectId);
                        createTable.Parameters.AddWithValue("$name", name);
                        createTable.Parameters.AddWithValue("$description", description);
                        tableId = Convert.ToInt64(createTable.ExecuteScalar(), CultureInfo.InvariantCulture);
                    }
                    else
                    {
                        using var updateTable = db.CreateCommand();
                        updateTable.Transaction = transaction;
                        updateTable.CommandText = """
                            UPDATE workspace_tables SET project_id=$project, name=$name,
                            description=$description, updated_at=CURRENT_TIMESTAMP WHERE id=$id;
                            """;
                        updateTable.Parameters.AddWithValue("$project", projectId);
                        updateTable.Parameters.AddWithValue("$name", name);
                        updateTable.Parameters.AddWithValue("$description", description);
                        updateTable.Parameters.AddWithValue("$id", tableId);
                        updateTable.ExecuteNonQuery();
                    }

                    retainedTables.Add(tableId);
                    idMap[rawId] = tableId.ToString(CultureInfo.InvariantCulture);
                    var rows = item.TryGetProperty("rows", out var rowsElement) && rowsElement.ValueKind == JsonValueKind.Array
                        ? rowsElement.EnumerateArray().ToList()
                        : new List<JsonElement>();

                    var columnDefinitions = new Dictionary<string, string>(StringComparer.Ordinal);
                    if (item.TryGetProperty("columns", out var columnsElement) && columnsElement.ValueKind == JsonValueKind.Array)
                    {
                        foreach (var column in columnsElement.EnumerateArray())
                        {
                            var columnName = GetString(column, "name").Trim();
                            if (string.IsNullOrWhiteSpace(columnName)) continue;
                            var dataType = GetString(column, "data_type", "text");
                            if (dataType is not ("text" or "integer" or "decimal" or "boolean")) dataType = "text";
                            columnDefinitions[columnName] = dataType;
                        }
                    }

                    var fieldNames = rows.Where(row => row.ValueKind == JsonValueKind.Object)
                        .SelectMany(row => row.EnumerateObject())
                        .Select(property => property.Name)
                        .Where(field => field is not "__record_id" and not "__work_type" and not "__record_updated")
                        .Concat(columnDefinitions.Keys)
                        .Distinct(StringComparer.Ordinal)
                        .ToList();

                    // Remover do SQLite colunas que foram excluídas na grade.
                    // Mantém os metadados das colunas que continuam presentes.
                    var existingColumnNames = new List<string>();
                    using (var readColumns = db.CreateCommand())
                    {
                        readColumns.Transaction = transaction;
                        readColumns.CommandText = "SELECT name FROM workspace_columns WHERE table_id=$table;";
                        readColumns.Parameters.AddWithValue("$table", tableId);
                        using var reader = readColumns.ExecuteReader();
                        while (reader.Read()) existingColumnNames.Add(reader.GetString(0));
                    }
                    foreach (var existingName in existingColumnNames.Where(name => !fieldNames.Contains(name, StringComparer.Ordinal)))
                    {
                        using var removeColumn = db.CreateCommand();
                        removeColumn.Transaction = transaction;
                        removeColumn.CommandText = "DELETE FROM workspace_columns WHERE table_id=$table AND name=$name;";
                        removeColumn.Parameters.AddWithValue("$table", tableId);
                        removeColumn.Parameters.AddWithValue("$name", existingName);
                        removeColumn.ExecuteNonQuery();
                    }

                    foreach (var field in fieldNames)
                    {
                        using var ensureColumn = db.CreateCommand();
                        ensureColumn.Transaction = transaction;
                        ensureColumn.CommandText = """
                            INSERT OR IGNORE INTO workspace_columns(table_id, name, data_type, position)
                            VALUES($table, $name, $type,
                                (SELECT COALESCE(MAX(position)+1, 0) FROM workspace_columns WHERE table_id=$table));
                            """;
                        ensureColumn.Parameters.AddWithValue("$table", tableId);
                        ensureColumn.Parameters.AddWithValue("$name", field);
                        ensureColumn.Parameters.AddWithValue("$type", columnDefinitions.TryGetValue(field, out var declaredType) ? declaredType : InferType(rows, field));
                        ensureColumn.ExecuteNonQuery();
                    }

                    var savedIds = new List<string>();
                    var retainedRecords = new HashSet<long>();
                    foreach (var row in rows)
                    {
                        if (row.ValueKind != JsonValueKind.Object) continue;
                        var values = new Dictionary<string, JsonElement>();
                        foreach (var property in row.EnumerateObject())
                            if (property.Name is not "__record_id" and not "__work_type" and not "__record_updated")
                                values[property.Name] = property.Value;
                        var json = JsonSerializer.Serialize(values);
                        var recordRaw = GetString(row, "__record_id");
                        long recordId = 0;
                        if (long.TryParse(recordRaw, NumberStyles.Integer, CultureInfo.InvariantCulture, out var existingId))
                        {
                            using var recordExists = db.CreateCommand();
                            recordExists.Transaction = transaction;
                            recordExists.CommandText = "SELECT id FROM workspace_records WHERE id=$id AND table_id=$table;";
                            recordExists.Parameters.AddWithValue("$id", existingId);
                            recordExists.Parameters.AddWithValue("$table", tableId);
                            var found = recordExists.ExecuteScalar();
                            if (found is not null && found is not DBNull) recordId = Convert.ToInt64(found, CultureInfo.InvariantCulture);
                        }

                        if (recordId > 0)
                        {
                            using var updateRecord = db.CreateCommand();
                            updateRecord.Transaction = transaction;
                            updateRecord.CommandText = "UPDATE workspace_records SET values_json=$json, updated_at=CURRENT_TIMESTAMP WHERE id=$id;";
                            updateRecord.Parameters.AddWithValue("$json", json);
                            updateRecord.Parameters.AddWithValue("$id", recordId);
                            updateRecord.ExecuteNonQuery();
                        }
                        else
                        {
                            using var insertRecord = db.CreateCommand();
                            insertRecord.Transaction = transaction;
                            insertRecord.CommandText = "INSERT INTO workspace_records(table_id, values_json) VALUES($table, $json); SELECT last_insert_rowid();";
                            insertRecord.Parameters.AddWithValue("$table", tableId);
                            insertRecord.Parameters.AddWithValue("$json", json);
                            recordId = Convert.ToInt64(insertRecord.ExecuteScalar(), CultureInfo.InvariantCulture);
                        }
                        retainedRecords.Add(recordId);
                        savedIds.Add(recordId.ToString(CultureInfo.InvariantCulture));

                        var workType = GetString(row, "__work_type");
                        if (string.IsNullOrWhiteSpace(workType)) workType = GetString(row, "tipo_obra");
                        if (!string.IsNullOrWhiteSpace(workType))
                        {
                            using var classification = db.CreateCommand();
                            classification.Transaction = transaction;
                            classification.CommandText = """
                                INSERT INTO workspace_record_classifications(record_id, work_type)
                                VALUES($id, $type)
                                ON CONFLICT(record_id) DO UPDATE SET work_type=excluded.work_type, updated_at=CURRENT_TIMESTAMP;
                                """;
                            classification.Parameters.AddWithValue("$id", recordId);
                            classification.Parameters.AddWithValue("$type", workType);
                            classification.ExecuteNonQuery();
                        }
                    }

                    using (var existingRecords = db.CreateCommand())
                    {
                        existingRecords.Transaction = transaction;
                        existingRecords.CommandText = "SELECT id FROM workspace_records WHERE table_id=$table;";
                        existingRecords.Parameters.AddWithValue("$table", tableId);
                        using var reader = existingRecords.ExecuteReader();
                        var removeIds = new List<long>();
                        while (reader.Read())
                        {
                            var id = reader.GetInt64(0);
                            if (!retainedRecords.Contains(id)) removeIds.Add(id);
                        }
                        reader.Close();
                        foreach (var id in removeIds)
                        {
                            using var deleteRecord = db.CreateCommand();
                            deleteRecord.Transaction = transaction;
                            deleteRecord.CommandText = "DELETE FROM workspace_records WHERE id=$id;";
                            deleteRecord.Parameters.AddWithValue("$id", id);
                            deleteRecord.ExecuteNonQuery();
                        }
                    }
                    recordIds[rawId] = savedIds;
                }

                using (var existingTables = db.CreateCommand())
                {
                    existingTables.Transaction = transaction;
                    existingTables.CommandText = "SELECT id FROM workspace_tables;";
                    using var reader = existingTables.ExecuteReader();
                    var removeIds = new List<long>();
                    while (reader.Read())
                    {
                        var id = reader.GetInt64(0);
                        if (!retainedTables.Contains(id)) removeIds.Add(id);
                    }
                    reader.Close();
                    foreach (var id in removeIds)
                    {
                        using var deleteTable = db.CreateCommand();
                        deleteTable.Transaction = transaction;
                        deleteTable.CommandText = "DELETE FROM workspace_tables WHERE id=$id;";
                        deleteTable.Parameters.AddWithValue("$id", id);
                        deleteTable.ExecuteNonQuery();
                    }
                }

                transaction.Commit();
                return new { ok = true, id_map = idMap, record_ids = recordIds };
            }
            catch (Exception exception)
            {
                transaction.Rollback();
                return new { ok = false, error = exception.Message };
            }
        }
    }

    public object LoadPreferences()
    {
        lock (_sync)
        {
            if (!File.Exists(_preferencesPath))
                return new { theme = "light", density = "comfortable", sidebar = "expanded", contrast = false };
            try
            {
                using var document = JsonDocument.Parse(File.ReadAllText(_preferencesPath));
                return document.RootElement.Clone();
            }
            catch (JsonException)
            {
                return new { theme = "light", density = "comfortable", sidebar = "expanded", contrast = false };
            }
        }
    }

    public object SavePreferences(JsonElement preferences)
    {
        lock (_sync)
        {
            try
            {
                var temp = _preferencesPath + ".tmp";
                File.WriteAllText(temp, JsonSerializer.Serialize(preferences));
                File.Move(temp, _preferencesPath, true);
                return new { ok = true };
            }
            catch (Exception exception)
            {
                return new { ok = false, error = exception.Message };
            }
        }
    }

    private static string GetString(JsonElement element, string property, string fallback = "")
    {
        if (!element.TryGetProperty(property, out var value) || value.ValueKind is JsonValueKind.Null or JsonValueKind.Undefined)
            return fallback;
        return value.ValueKind == JsonValueKind.String ? value.GetString() ?? fallback : value.ToString();
    }

    private static string InferType(List<JsonElement> rows, string field)
    {
        foreach (var row in rows)
        {
            if (!row.TryGetProperty(field, out var value) || value.ValueKind is JsonValueKind.Null or JsonValueKind.Undefined) continue;
            return value.ValueKind switch
            {
                JsonValueKind.Number => value.TryGetInt64(out _) ? "integer" : "decimal",
                JsonValueKind.True or JsonValueKind.False => "boolean",
                JsonValueKind.Object or JsonValueKind.Array => "json",
                _ => "text"
            };
        }
        return "text";
    }
}
