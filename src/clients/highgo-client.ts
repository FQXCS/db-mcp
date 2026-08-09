import pg from "highgodb";
import type { Pool } from "pg";

const { Pool: PoolClass, types } = pg;
import {
  DatabaseClient,
  QueryResult,
  ExecuteResult,
  TableInfo,
  TableMeta,
  ColumnInfo,
  ConnectionConfig,
} from "../types.js";

export class HighGoClient implements DatabaseClient {
  private pool: Pool;

  constructor(config: ConnectionConfig) {
    this.pool = new PoolClass({
      host: config.host,
      port: config.port,
      user: config.username,
      password: config.password,
      database: config.database,
      max: config.pool?.max ?? 10,
      idleTimeoutMillis: config.pool?.idleTimeoutMillis ?? 30000,
    });

    // 防止连接池空闲连接异常导致进程崩溃
    this.pool.on("error", (err: Error) => {
      console.error("HighGo 连接池异常:", err.message);
    });

    // 设置 INT8/BIGINT 解析为 number，避免超出范围时返回 string
    types.setTypeParser(20, (val: string) => parseInt(val, 10));
    // 设置 NUMERIC 解析为 number
    types.setTypeParser(1700, (val: string) => parseFloat(val));
  }

  async query(sql: string): Promise<QueryResult> {
    const result = await this.pool.query(sql);
    const columns = result.fields.map((f: { name: string }) => f.name);
    return {
      columns,
      rows: result.rows,
      totalRows: result.rowCount ?? 0,
    };
  }

  async execute(sql: string): Promise<ExecuteResult> {
    const result = await this.pool.query(sql);
    const affected = result.rowCount ?? 0;
    return {
      affectedRows: affected,
      success: true,
      message: `执行成功，影响行数: ${affected}`,
    };
  }

  async listTables(): Promise<TableInfo[]> {
    const sql = `
      SELECT
        table_schema AS "schema",
        table_name AS "tableName",
        obj_description((table_schema || '.' || table_name)::regclass, 'pg_class') AS "comment"
      FROM information_schema.tables
      WHERE table_schema = current_schema()
        AND table_type = 'BASE TABLE'
      ORDER BY table_name
    `;
    const { rows } = await this.pool.query(sql);
    return rows.map((row: any) => ({
      tableName: row.tableName,
      schema: row.schema,
      comment: row.comment ?? null,
    }));
  }

  async describeTable(tableName: string): Promise<TableMeta> {
    const sql = `
      SELECT
        current_schema() AS "schema",
        c.column_name AS "columnName",
        c.data_type AS "dataType",
        (c.is_nullable = 'YES') AS "nullable",
        c.column_default AS "defaultValue",
        pgd.description AS "comment",
        CASE WHEN pk.column_name IS NOT NULL THEN true ELSE false END AS "primaryKey"
      FROM information_schema.columns c
      LEFT JOIN pg_catalog.pg_description pgd
        ON pgd.objsubid = c.ordinal_position
        AND pgd.objoid = (c.table_schema || '.' || c.table_name)::regclass
      LEFT JOIN (
        SELECT ku.column_name
        FROM information_schema.table_constraints tc
        JOIN information_schema.key_column_usage ku
          ON tc.constraint_name = ku.constraint_name
        WHERE tc.constraint_type = 'PRIMARY KEY'
          AND tc.table_schema = current_schema()
          AND tc.table_name = $1
      ) pk ON c.column_name = pk.column_name
      WHERE c.table_schema = current_schema()
        AND c.table_name = $1
      ORDER BY c.ordinal_position
    `;
    const { rows } = await this.pool.query(sql, [tableName]);
    const columns: ColumnInfo[] = rows.map((row: any) => ({
      columnName: row.columnName,
      dataType: row.dataType,
      nullable: row.nullable,
      defaultValue: row.defaultValue ?? null,
      comment: row.comment ?? null,
      primaryKey: row.primaryKey,
    }));
    const schema = rows.length > 0 ? rows[0].schema : "public";
    return { tableName, schema, columns };
  }

  async end(): Promise<void> {
    await this.pool.end();
  }
}
