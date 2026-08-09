import * as fs from "fs";
import * as path from "path";
import { ConnectionConfig, SqlPermission, DatabaseType } from "./types.js";

/** 配置文件的存储路径，可通过环境变量 DB_MCP_CONFIG 覆盖 */
const CONFIG_FILE = path.resolve(
  process.env.DB_MCP_CONFIG || path.join(process.cwd(), "db-mcp-config.mysql.example.json")
);

/** 默认权限：允许所有操作 */
const ALL_PERMISSIONS: SqlPermission[] = ["SELECT", "INSERT", "UPDATE", "DELETE", "DDL"];

/** 从环境变量构建连接配置 */
function buildConfigFromEnv(): ConnectionConfig {
  const host = process.env.DB_HOST;
  if (!host) {
    throw new Error("环境变量 DB_HOST 未设置");
  }

  const database = process.env.DB_DATABASE;
  if (!database) {
    throw new Error("环境变量 DB_DATABASE 未设置");
  }

  const type: DatabaseType =
    process.env.DB_TYPE === "mysql" ? "mysql" : "highgo";

  const defaultPort = type === "mysql" ? 3306 : 5866;
  const port = process.env.DB_PORT ? parseInt(process.env.DB_PORT, 10) : defaultPort;

  const username = process.env.DB_USERNAME;
  if (!username) {
    throw new Error("环境变量 DB_USERNAME 未设置");
  }

  const password = process.env.DB_PASSWORD;
  if (!password) {
    throw new Error("环境变量 DB_PASSWORD 未设置");
  }

  const poolMax = process.env.DB_POOL_MAX ? parseInt(process.env.DB_POOL_MAX, 10) : 10;

  let permissions: SqlPermission[];
  if (process.env.DB_PERMISSIONS) {
    permissions = process.env.DB_PERMISSIONS.split(",").map((s) => s.trim()) as SqlPermission[];
  } else {
    permissions = [...ALL_PERMISSIONS];
  }

  return {
    name: "env",
    type,
    host,
    port,
    database,
    username,
    password,
    pool: { max: poolMax },
    permissions,
  };
}

/** 替换字符串中的 ${ENV_VAR} 占位符 */
function resolveEnvVars(raw: string): string {
  return raw.replace(/\$\{([^}]+)\}/g, (_, key: string) => process.env[key] ?? "");
}

/** 从配置文件加载连接配置 */
function loadConfigFromFile(): ConnectionConfig {
  let raw: string;
  try {
    raw = fs.readFileSync(CONFIG_FILE, "utf-8");
  } catch (e) {
    throw new Error(
      `配置文件加载失败: ${CONFIG_FILE}, 原因: ${(e as NodeJS.ErrnoException).message ?? String(e)}`
    );
  }
  const resolved = resolveEnvVars(raw);
  let config: ConnectionConfig;
  try {
    config = JSON.parse(resolved);
  } catch {
    throw new Error(`配置文件JSON格式错误: ${CONFIG_FILE}`);
  }
  if (!config.host || !config.database) {
    throw new Error("配置文件中缺少必填字段 host/database");
  }
  return config;
}

/** 加载配置：优先使用环境变量，其次使用配置文件 */
export function loadConfig(): ConnectionConfig {
  if (process.env.DB_HOST) {
    return buildConfigFromEnv();
  }
  return loadConfigFromFile();
}

/** 校验当前连接是否允许指定 SQL 操作 */
export function checkPermission(
  connection: ConnectionConfig,
  operation: SqlPermission
): void {
  if (!Array.isArray(connection.permissions) || !connection.permissions.includes(operation)) {
    throw new Error(`当前连接 "${connection.name}" 未授权 ${operation} 操作`);
  }
}

/** 基础 SQL 空值校验 */
export function validateSql(sql: string): void {
  if (!sql || sql.trim().length === 0) {
    throw new Error("SQL 语句不能为空");
  }
}
