from langchain_mcp_adapters.client import MultiServerMCPClient
client = MultiServerMCPClient({"design-intelligence": {"command": "node", "args": ["<DI_HOME>/dist/mcp.js"], "transport": "stdio"}})
tools = await client.get_tools()
