# db-mcp

瀚高 + MySQL 数据库 MCP 服务器，提供数据库查询、执行、DDL、表列表、表结构等工具。

## 快速开始

```bash
npm install
npm run build
```

构建后 `dist/index.js` 为单文件打包产物，**无需 `node_modules/`**，可复制到任意目录独立运行：

```
dist/
└── index.js    # 自包含，直接 node 运行即可
```

## 配置

支持两种配置方式，环境变量优先于配置文件。

### 方式一：环境变量

| 变量 | 必填 | 默认值 | 说明 |
|---|---|---|---|
| `DB_HOST` | 是 | — | 数据库主机地址 |
| `DB_DATABASE` | 是 | — | 数据库名 |
| `DB_USERNAME` | 是 | — | 用户名 |
| `DB_PASSWORD` | 是 | — | 密码 |
| `DB_TYPE` | 否 | `highgo` | `highgo` 或 `mysql` |
| `DB_PORT` | 否 | 5866/3306 | 按类型自动选默认端口 |
| `DB_PERMISSIONS` | 否 | 全部 | 逗号分隔，如 `SELECT,INSERT,DDL` |
| `DB_POOL_MAX` | 否 | 10 | 连接池最大连接数 |

```bash
DB_HOST=127.0.0.1 DB_PORT=5866 DB_DATABASE=mydb DB_USERNAME=admin DB_PASSWORD=xxx node dist/index.js
```

### 方式二：配置文件

在项目根目录创建 `db-mcp-config.json`：

```json
{
  "name": "highgo-dev",
  "type": "highgo",
  "host": "127.0.0.1",
  "port": 5866,
  "database": "your_database",
  "username": "your_username",
  "password": "your_password",
  "pool": { "max": 10 },
  "permissions": ["SELECT", "INSERT", "UPDATE", "DELETE", "DDL"]
}
```

> ⚠️ 配置文件含数据库凭据，请勿提交真实值到 git。
> 可直接复制 `db-mcp-config.highgo.example.json`/`db-mcp-config.mysql.example.json` 为 `db-mcp-config.json` 后填写。

可通过 `DB_MCP_CONFIG` 环境变量指定配置文件路径。

## 接入 OpenCode

在 `opencode.json` 的 `mcp` 字段中配置：

**环境变量方式：**

```json
"db-mcp": {
  "type": "local",
  "command": ["node", "/path/to/db-mcp/dist/index.js"],
  "enabled": true,
  "environment": {
    "DB_TYPE": "highgo",
    "DB_HOST": "127.0.0.1",
    "DB_PORT": "5866",
    "DB_DATABASE": "your_database",
    "DB_USERNAME": "your_username",
    "DB_PASSWORD": "your_password",
    "DB_PERMISSIONS": "SELECT,INSERT,UPDATE,DELETE,DDL"
  }
}
```

**配置文件方式：**

```json
"db-mcp": {
  "type": "local",
  "command": ["node", "/path/to/db-mcp/dist/index.js"],
  "enabled": true,
  "environment": {
    "DB_MCP_CONFIG": "/path/to/db-mcp/db-mcp-config.mysql.example.json"
  }
}
```

## 工具列表

| 工具名 | 描述 | 风险等级 |
|---|---|---|
| `db_query` | 执行 SELECT 查询，返回列名和数据行 | 只读 |
| `db_execute` | 执行 INSERT/UPDATE/DELETE，返回影响行数 | 写入 |
| `db_ddl` | 执行 DDL 语句（建表/改表/索引等） | 写入 |
| `db_list_tables` | 列出当前数据库所有表 | 只读 |
| `db_describe_table` | 查看表结构（列名、类型、主键等） | 只读 |
