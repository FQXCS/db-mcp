#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { HighGoClient } from "./clients/highgo-client.js";
import { MySQLClient } from "./clients/mysql-client.js";
import { DatabaseClient, ConnectionConfig } from "./types.js";
import {
  loadConfig,
  checkPermission,
  validateSql,
} from "./config.js";

/** 提取错误消息 */
function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** 格式化成功响应 */
function formatSuccess(data: unknown) {
  return {
    content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }],
  };
}

/** 格式化错误响应 */
function formatError(prefix: string, error: unknown) {
  return {
    content: [{ type: "text" as const, text: `${prefix}: ${getErrorMessage(error)}` }],
  };
}

/** 根据连接配置创建对应的数据库客户端 */
function createClient(conn: ConnectionConfig): DatabaseClient {
  const type = conn.type.toLowerCase();

  if (type === "highgo") {
    return new HighGoClient(conn);
  }
  if (type === "mysql") {
    return new MySQLClient(conn);
  }
  throw new Error(`不支持的数据库类型: ${conn.type}`);
}

async function main() {
  const conn = loadConfig();

  const client = createClient(conn);

  const server = new McpServer({
    name: "db-mcp",
    version: "1.0.0",
  });

  // ---- db_query ----
  server.registerTool(
    "db_query",
    {
      title: "执行SELECT查询",
      description:
        "执行SELECT查询，返回JSON格式的查询结果（包含列名和数据行）",
      inputSchema: {
        sql: z
          .string()
          .min(1, "SQL 语句不能为空")
          .describe("SQL查询语句，仅支持SELECT，传入前请确保SQL已完整拼装好"),
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async ({ sql }) => {
      try {
        checkPermission(conn, "SELECT");
        validateSql(sql);
        const result = await client.query(sql);
        const output = {
          columns: result.columns,
          rows: result.rows,
          totalRows: result.totalRows,
        };
        return formatSuccess(output);
      } catch (error: unknown) {
        return formatError("查询失败", error);
      }
    }
  );

  // ---- db_execute ----
  server.registerTool(
    "db_execute",
    {
      title: "执行INSERT/UPDATE/DELETE",
      description: "执行INSERT/UPDATE/DELETE操作，返回影响行数",
      inputSchema: {
        sql: z
          .string()
          .min(1, "SQL 语句不能为空")
          .describe(
            "SQL语句（INSERT/UPDATE/DELETE），传入前请确保SQL已完整拼装好"
          ),
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: true,
        idempotentHint: false,
        openWorldHint: true,
      },
    },
    async ({ sql }) => {
      try {
        const upperSql = sql.trim().toUpperCase();
        if (upperSql.startsWith("INSERT")) {
          checkPermission(conn, "INSERT");
        } else if (upperSql.startsWith("UPDATE")) {
          checkPermission(conn, "UPDATE");
        } else if (upperSql.startsWith("DELETE")) {
          checkPermission(conn, "DELETE");
        } else {
          throw new Error("仅支持 INSERT/UPDATE/DELETE 语句");
        }
        validateSql(sql);
        const result = await client.execute(sql);
        return formatSuccess(result);
      } catch (error: unknown) {
        return formatError("执行失败", error);
      }
    }
  );

  // ---- db_ddl ----
  server.registerTool(
    "db_ddl",
    {
      title: "执行DDL语句",
      description: "执行DDL语句（建表、改表、删表、索引等）",
      inputSchema: {
        sql: z
          .string()
          .min(1, "SQL 语句不能为空")
          .describe("DDL SQL语句，传入前请确保SQL已完整拼装好"),
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: true,
        idempotentHint: false,
        openWorldHint: true,
      },
    },
    async ({ sql }) => {
      try {
        checkPermission(conn, "DDL");
        validateSql(sql);
        const result = await client.execute(sql);
        return formatSuccess(result);
      } catch (error: unknown) {
        return formatError("DDL执行失败", error);
      }
    }
  );

  // ---- db_list_tables ----
  server.registerTool(
    "db_list_tables",
    {
      title: "列出所有表",
      description: "列出当前数据库中的所有表",
      inputSchema: {},
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async () => {
      try {
        checkPermission(conn, "SELECT");
        const tables = await client.listTables();
        return formatSuccess(tables);
      } catch (error: unknown) {
        return formatError("获取表列表失败", error);
      }
    }
  );

  // ---- db_describe_table ----
  server.registerTool(
    "db_describe_table",
    {
      title: "查看表结构",
      description: "查看表结构（列名、类型、是否可空、主键等）",
      inputSchema: {
        tableName: z
          .string()
          .min(1, "表名不能为空")
          .describe("表名"),
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async ({ tableName }) => {
      try {
        checkPermission(conn, "SELECT");
        const meta = await client.describeTable(tableName);
        return formatSuccess(meta);
      } catch (error: unknown) {
        return formatError("获取表结构失败", error);
      }
    }
  );

  // 启动 stdio 传输
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((error) => {
  console.error("MCP 服务启动失败:", getErrorMessage(error));
  process.exit(1);
});
