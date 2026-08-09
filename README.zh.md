<div align="center">
<strong>
    <h1>db-mcp</h1>
    瀚高（HighGo）+ MySQL 数据库 MCP 服务器<br><br>
    查询 · 执行 · DDL · 表列表 · 表结构<br>
    权限可控 · 基于 stdio · 单文件构建
</strong>
<br>
<br>

[![GitHub](https://img.shields.io/badge/GitHub-Repository-black?style=flat-square&logo=github)](https://github.com/FQXCS/db-mcp)
[![Stars](https://img.shields.io/github/stars/FQXCS/db-mcp?style=flat-square)](https://github.com/FQXCS/db-mcp/stargazers)
[![License](https://img.shields.io/badge/license-MIT-blue.svg?style=flat-square)](LICENSE)
[![English](https://img.shields.io/badge/English-README-blue?style=flat-square)](README.md)

</div>

**db-mcp** 是一个 [Model Context Protocol (MCP)](https://modelcontextprotocol.io) 服务器，将**瀚高（HighGo）**和 **MySQL** 数据库的操作封装为 MCP 工具。OpenCode、Claude Code 等 AI 客户端可以通过基于 stdio、带权限控制的接口对数据库进行查询、修改和结构检查。

## 特性

- **两种数据库类型**：瀚高（兼容 PostgreSQL）与 MySQL，通过配置切换
- **五个 MCP 工具**：查询、执行、DDL、列出表、查看表结构
- **细粒度权限**：按操作白名单控制（`SELECT` / `INSERT` / `UPDATE` / `DELETE` / `DDL`）
- **灵活的配置方式**：环境变量或 JSON 配置文件（环境变量优先），配置文件支持 `${ENV_VAR}` 占位符
- **连接池**：每个连接可配置池大小
- **单文件构建**：`build:prod` 将全部代码打包为自包含的 `dist/index.js`，运行时无需 `node_modules`

## 环境要求

- Node.js >= 18

## 快速开始

```bash
npm install
npm run build:prod
```

`npm run build:prod` 先执行 `tsc`，再用 `esbuild` 打包为单个文件：

```
dist/
└── index.js    # 自包含，直接 node 运行即可
```

> 注意：`npm run build`（仅 tsc）也会编译到 `dist/`，但该产物运行时仍需 `node_modules/`；如需可移植的单文件，请使用 `build:prod`。

运行服务器（它通过 stdio 与 MCP 客户端通信，通常由客户端拉起，不适合直接交互运行）：

```bash
node dist/index.js
```

## 配置

支持两种配置方式，**环境变量优先于配置文件**。

### 方式一：环境变量

| 变量 | 必填 | 默认值 | 说明 |
|---|---|---|---|
| `DB_HOST` | 是 | — | 数据库主机地址 |
| `DB_DATABASE` | 是 | — | 数据库名 |
| `DB_USERNAME` | 是 | — | 用户名 |
| `DB_PASSWORD` | 是 | — | 密码 |
| `DB_TYPE` | 否 | `highgo` | `highgo` 或 `mysql` |
| `DB_PORT` | 否 | `5866` / `3306` | 省略时按类型自动选择 |
| `DB_PERMISSIONS` | 否 | 全部 | 逗号分隔，如 `SELECT,INSERT,DDL` |
| `DB_POOL_MAX` | 否 | `10` | 连接池最大连接数 |

```bash
DB_HOST=127.0.0.1 DB_PORT=5866 DB_DATABASE=mydb DB_USERNAME=admin DB_PASSWORD=xxx node dist/index.js
```

### 方式二：配置文件

服务器默认加载当前工作目录下的 `./db-mcp-config.mysql.example.json`。请从 [`config/`](config/) 目录复制一份示例配置，并通过 `DB_MCP_CONFIG` 环境变量指定路径：

```bash
# 例如 Windows
set DB_MCP_CONFIG=D:\path\to\db-mcp\config\db-mcp-config.highgo.example.json
node dist/index.js
```

也可以将配置命名为 `db-mcp-config.mysql.example.json` 放到工作目录（即默认路径）下。

示例配置：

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

配置文件字段：`name`、`type`（`highgo` | `mysql`）、`host`、`port`、`database`、`username`、`password`、`pool.max`、`permissions`。字段值支持 `${ENV_VAR}` 语法引用环境变量，例如 `"password": "${DB_PASSWORD}"`。

> ⚠️ 配置文件含数据库凭据，请勿提交真实值到 git。`config/` 下自带的示例只含占位符。

## 接入 MCP 客户端

### OpenCode

在 `opencode.json`（项目根目录）或全局配置文件的 `mcp` 字段中配置：

**环境变量方式：**

```json
{
  "$schema": "https://opencode.ai/config.json",
  "mcp": {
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
  }
}
```

**配置文件方式：**

```json
{
  "$schema": "https://opencode.ai/config.json",
  "mcp": {
    "db-mcp": {
      "type": "local",
      "command": ["node", "/path/to/db-mcp/dist/index.js"],
      "enabled": true,
      "environment": {
        "DB_MCP_CONFIG": "/path/to/db-mcp/config/db-mcp-config.mysql.example.json"
      }
    }
  }
}
```

**或使用 CLI 交互式添加：**

```bash
opencode mcp add
```

OpenCode 会逐步引导你完成配置：

1. 运行 `opencode mcp add`，打开交互式提示。
2. 选择 **local** 作为服务器类型。
3. 给服务器命名，例如 `db-mcp`。
4. 输入命令：`node /path/to/db-mcp/dist/index.js`。
5. 按提示添加环境变量（`DB_TYPE`、`DB_HOST` 等，或 `DB_MCP_CONFIG`）。
6. 用 `opencode mcp list` 确认服务器已连接。

若服务器启动较慢，可将获取工具的超时时间调大：`"timeout": 10000`（默认 5000 毫秒）。

### Codex

MCP 服务器在 `~/.codex/config.toml` 的 `[mcp_servers]` 段下配置。使用 Codex CLI 添加服务器：

```bash
codex mcp add db-mcp --env DB_MCP_CONFIG=/path/to/db-mcp/config/db-mcp-config.mysql.example.json -- node /path/to/db-mcp/dist/index.js
```

或直接编辑 `~/.codex/config.toml`：

```toml
[mcp_servers.db-mcp]
command = "node"
args = ["/path/to/db-mcp/dist/index.js"]
enabled = true

[mcp_servers.db-mcp.env]
DB_MCP_CONFIG = "/path/to/db-mcp/config/db-mcp-config.mysql.example.json"
```

如需改用环境变量直连，在 `env` 表中列出即可（参见[方式一：环境变量](#方式一环境变量)）。

### Claude Code

使用 Claude Code CLI 添加服务器（默认保存到 `~/.claude/settings.json`；加 `--scope project` 则保存到项目根目录的 `.mcp.json`）：

```bash
claude mcp add -e DB_MCP_CONFIG=/path/to/db-mcp/config/db-mcp-config.mysql.example.json db-mcp -- node /path/to/db-mcp/dist/index.js
```

或直接编辑 `.mcp.json`（项目级）或 `~/.claude/settings.json`（用户级）：

```json
{
  "mcpServers": {
    "db-mcp": {
      "type": "stdio",
      "command": "node",
      "args": ["/path/to/db-mcp/dist/index.js"],
      "env": {
        "DB_MCP_CONFIG": "/path/to/db-mcp/config/db-mcp-config.mysql.example.json"
      }
    }
  }
}
```

## 工具列表

| 工具名 | 描述 | 风险等级 |
|---|---|---|
| `db_query` | 执行 SELECT 查询，返回列名和数据行 | 只读 |
| `db_execute` | 执行 INSERT / UPDATE / DELETE，返回影响行数 | 写入 |
| `db_ddl` | 执行 DDL 语句（建表 / 改表 / 删表 / 索引等） | 写入 |
| `db_list_tables` | 列出当前数据库所有表 | 只读 |
| `db_describe_table` | 查看表结构（列名、类型、主键等） | 只读 |

## 权限控制

每个连接都带有一个 `permissions` 白名单，缺少所需权限时请求会被拒绝并返回错误：

- `db_query` / `db_list_tables` / `db_describe_table` 需要 `SELECT` 权限
- `db_execute` 根据语句前缀检查，分别需要 `INSERT`、`UPDATE` 或 `DELETE` 权限
- `db_ddl` 需要 `DDL` 权限

可通过 `DB_PERMISSIONS`（逗号分隔）或配置文件中的 `permissions` 数组限制连接权限。例如 `SELECT,DDL` 允许查询和改表结构，但不允许 DML 写入。

## 项目结构

```
src/
├── index.ts                    # MCP 服务器入口：工具注册 + stdio 传输
├── config.ts                   # 配置加载、权限校验、SQL 校验
├── types.ts                    # 公共类型（ConnectionConfig、QueryResult 等）
└── clients/
    ├── highgo-client.ts        # 瀚高客户端实现
    └── mysql-client.ts         # MySQL 客户端实现
config/
├── db-mcp-config.highgo.example.json
└── db-mcp-config.mysql.example.json
highgodb/                       # 瀚高数据库驱动（基于 pg 改造），通过 file: 本地依赖安装
```

## 开发

```bash
npm install
npm run dev        # tsx 监听模式（src/index.ts）
npm run build      # 仅 tsc 编译
npm run build:prod # tsc + esbuild 单文件打包
```

## 安全说明

- 服务器会在授予的权限范围内执行任意 SQL，请尽量使用最小权限的数据库账号运行。
- MCP 传输基于 stdio，自身不做身份认证，请控制托管进程所在机器的访问权限。
- 只读工具已标注 `readOnlyHint` 供客户端区分，但真正的强制约束来自权限白名单。
- 不要把真实凭据提交到版本库（见配置章节）。

## 许可证

[MIT](LICENSE)
