/** 查询结果 */
export interface QueryResult {
  columns: string[];
  rows: Record<string, unknown>[];
  totalRows: number;
}

/** DML/DDL 执行结果 */
export interface ExecuteResult {
  affectedRows: number;
  success: boolean;
  message: string;
}

/** 表信息 */
export interface TableInfo {
  tableName: string;
  schema: string;
  comment: string | null;
}

/** 列信息 */
export interface ColumnInfo {
  columnName: string;
  dataType: string;
  nullable: boolean;
  defaultValue: string | null;
  comment: string | null;
  primaryKey: boolean;
}

/** 表元数据 */
export interface TableMeta {
  tableName: string;
  schema: string;
  columns: ColumnInfo[];
}

/** 数据库类型 */
export type DatabaseType = "highgo" | "mysql";

/** SQL 操作权限 */
export type SqlPermission = "SELECT" | "INSERT" | "UPDATE" | "DELETE" | "DDL";

/** 连接池配置 */
export interface PoolConfig {
  max?: number;
  idleTimeoutMillis?: number;
}

/** 单个连接配置 */
export interface ConnectionConfig {
  name: string;
  type: DatabaseType;
  host: string;
  port: number;
  database: string;
  username: string;
  password: string;
  pool?: PoolConfig;
  permissions: SqlPermission[];
}

/** 数据源总配置 */
export interface DatasourceConfig {
  active: string;
  connections: ConnectionConfig[];
}

/** 数据库客户端统一接口 */
export interface DatabaseClient {
  query(sql: string): Promise<QueryResult>;
  execute(sql: string): Promise<ExecuteResult>;
  listTables(): Promise<TableInfo[]>;
  describeTable(tableName: string): Promise<TableMeta>;
  end(): Promise<void>;
}
