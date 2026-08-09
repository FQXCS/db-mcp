import mysql from "mysql2/promise";
import {
  DatabaseClient,
  QueryResult,
  ExecuteResult,
  TableInfo,
  TableMeta,
  ColumnInfo,
  ConnectionConfig,
} from "../types.js";

export class MySQLClient implements DatabaseClient {
  private pool: mysql.Pool;

  constructor(config: ConnectionConfig) {
    this.pool = mysql.createPool({
      host: config.host,
      port: config.port,
      user: config.username,
      password: config.password,
      database: config.database,
      connectionLimit: config.pool?.max ?? 10,
      waitForConnections: true,
    });

    // 防止连接池空闲连接异常导致进程崩溃
    this.pool.pool.on("error", (err: Error) => {
      console.error("MySQL 连接池异常:", err.message);
    });
  }

  async query(sql: string): Promise<QueryResult> {
    const [rows, fields] = await this.pool.query(sql);
    const columns = fields.map((f: any) => f.name);
    const dataRows = Array.isArray(rows) ? rows : [];
    return {
      columns,
      rows: dataRows as Record<string, unknown>[],
      totalRows: dataRows.length,
    };
  }

  async execute(sql: string): Promise<ExecuteResult> {
    const [result] = await this.pool.execute(sql);
    const res = result as mysql.ResultSetHeader;
    return {
      affectedRows: res.affectedRows,
      success: true,
      message: `执行成功，影响行数: ${res.affectedRows}`,
    };
  }

  async listTables(): Promise<TableInfo[]> {
    const sql = `
      SELECT
        TABLE_SCHEMA AS \`schema\`,
        TABLE_NAME AS \`tableName\`,
        TABLE_COMMENT AS \`comment\`
      FROM information_schema.TABLES
      WHERE TABLE_SCHEMA = DATABASE()
        AND TABLE_TYPE = 'BASE TABLE'
      ORDER BY TABLE_NAME
    `;
    const [rows] = await this.pool.query(sql);
    return (rows as any[]).map((row: any) => ({
      tableName: row.tableName,
      schema: row.schema,
      comment: row.comment || null,
    }));
  }

  async describeTable(tableName: string): Promise<TableMeta> {
    const sql = `
      SELECT
        DATABASE() AS \`schema\`,
        c.COLUMN_NAME AS \`columnName\`,
        c.DATA_TYPE AS \`dataType\`,
        (c.IS_NULLABLE = 'YES') AS \`nullable\`,
        c.COLUMN_DEFAULT AS \`defaultValue\`,
        c.COLUMN_COMMENT AS \`comment\`,
        (c.COLUMN_KEY = 'PRI') AS \`primaryKey\`
      FROM information_schema.COLUMNS c
      WHERE c.TABLE_SCHEMA = DATABASE()
        AND c.TABLE_NAME = ?
      ORDER BY c.ORDINAL_POSITION
    `;
    const [rows] = await this.pool.execute(sql, [tableName]);
    const dataRows = rows as any[];
    const columns: ColumnInfo[] = dataRows.map((row: any) => ({
      columnName: row.columnName,
      dataType: row.dataType,
      nullable: Boolean(row.nullable),
      defaultValue: row.defaultValue ?? null,
      comment: row.comment || null,
      primaryKey: Boolean(row.primaryKey),
    }));
    const schema = dataRows.length > 0 ? dataRows[0].schema : "mysql";
    return { tableName, schema, columns };
  }

  async end(): Promise<void> {
    await this.pool.end();
  }
}
