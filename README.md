# AI投资人

一个部署到 EdgeOne Makers 的副业验证 Agent。

## 功能

- OpenAI Agents SDK 驱动的投资判断 Agent
- 内置 Tavily 联网搜索，自动查竞品、市场、价格和替代方案
- 支持多轮对话，浏览器本地保存会话历史
- Q 版、移动端自适应的聊天界面

## 本地开发

```bash
npm install
npm run dev
```

## 环境变量

- `AI_GATEWAY_API_KEY` 或 `AL_GATEWAY_API_KEY`
- `AI_GATEWAY_BASE_URL` 或 `AL_GATEWAY_BASE_URL`
- `OPENAI_API_KEY` 与 `OPENAI_BASE_URL` 也可直接使用
- `TAVILY_API_KEY`，没有时会回退到 Tavily keyless 访问
- `OPENAI_MODEL`，默认 `openai/gpt-5.5`

你可以直接参考 [.env.example](/Users/athena.xu/Documents/edgeone/.env.example) 填控制台环境变量。

## 运行策略

- 正常情况下，Agent 会先调用 OpenAI Agents SDK 再输出投资判断
- 如果网关或模型绑定不可用，会自动回退到基于联网检索的保守判断，避免页面直接报错

## 部署

项目根目录已包含 `edgeone.json`，可直接作为 EdgeOne Makers 项目导入或部署。
