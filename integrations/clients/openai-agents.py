from agents import Agent, Runner
from agents.mcp import MCPServerStdio

async with MCPServerStdio(params={"command": "node", "args": ["<DI_HOME>/dist/mcp.js"]}) as di:
    agent = Agent(name="Designer", instructions="Use DESIGN INTELLIGENCE tools for all design work.", mcp_servers=[di])
    result = await Runner.run(agent, "Design a brand identity and landing page for Pulse, an AI bookkeeping assistant.")
    print(result.final_output)
