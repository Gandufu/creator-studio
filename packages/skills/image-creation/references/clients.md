# 接入 Creator Studio

把安装包解压到工作区的 `.agents/skills/`，保留 `image-creation/SKILL.md` 目录层级。项目内使用 HTTP 接入即可。Studio 的「MCP 与设置」可复制与当前部署匹配的配置。Owner 签发的令牌仅通过客户端环境变量 `CREATOR_STUDIO_TOKEN` 传入。Studio 负责托管模型密钥，Skill 不接收密钥。

## Codex · HTTP

将以下段落加入项目的 `.codex/config.toml` 或用户级配置。远程部署将本机地址改成部署的 HTTPS 地址，并为脚本设置同源的 `CREATOR_STUDIO_URL`，不含 `/mcp`。

```toml
[mcp_servers.creator_studio]
url = "http://127.0.0.1:4390/mcp"
bearer_token_env_var = "CREATOR_STUDIO_TOKEN"
```

## Codex · 本机 Stdio

以下配置替代 HTTP 段落。将 `/path/to/creator-studio` 换成真实仓库目录。进程使用 Studio 的运行配置，文件交换仍由同一个 Studio HTTP 服务提供。

```toml
[mcp_servers.creator_studio]
command = "uv"
args = ["--directory", "/path/to/creator-studio/apps/api", "run", "--frozen", "python", "-m", "app.cli", "mcp-stdio"]
env_vars = ["CREATOR_STUDIO_TOKEN"]
```

## 首次调用

先调用 `image_capabilities`。确认当前用户、目标工作区对应的授权、可用模型及云盘状态。只读令牌能查素材。Harness 试拍需要 read、local_exec 和 ingest 权限。用 Studio 模型提交付费提案还需 propose 权限。

> 用人像 001、穿搭 002 和动作 004，在窗边拍一张雪景照。由当前客户端出图，留在 AI创作台等我审片。

先按[选材规则](materials.md)解析，再按[客户端出图](harness.md)领取任务。客户端无生图能力时保留草稿。组图见[三组六张](series.md)。
