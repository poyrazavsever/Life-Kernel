"""One isolated Antigravity SDK turn. The room supplies its own replay and MCP permissions."""
import asyncio
import base64
import json
import os
import sys
import tempfile

from google.antigravity import Agent, BuiltinTools, CapabilitiesConfig, LocalAgentConfig, types


def config_for(turn, folder):
    return LocalAgentConfig(
        system_instructions=types.CustomSystemInstructions(text=turn["system"]),
        model=turn.get("model"),
        app_data_dir=folder,
        save_dir=folder,
        skills_paths=[],
        capabilities=CapabilitiesConfig(enabled_tools=[BuiltinTools.FINISH] + ([BuiltinTools.SEARCH_WEB] if turn.get("web") else []), enable_subagents=False),
        mcp_servers=[types.McpStreamableHttpServer(
            name="life-mentor", url=turn["url"], force_all_tools_eager=True,
            headers={"Authorization": "Bearer " + os.environ.pop("LIFE_MENTOR_RUN_TOKEN")},
        )],
    )


async def main():
    turn = json.load(sys.stdin)
    with tempfile.TemporaryDirectory() as folder:
        async with Agent(config_for(turn, folder)) as agent:
            files = [types.from_bytes(base64.b64decode(file["data"]), file["type"], file["name"]) for file in turn.get("files", [])]
            response = await agent.chat([*files, turn["prompt"]] if files else turn["prompt"])
            async for chunk in response.chunks:
                if isinstance(chunk, types.ToolCall):
                    print(json.dumps({"type": "tool", "name": str(chunk.name).split("__")[-1]}), flush=True)
            print(json.dumps({"type": "answer", "text": await response.text()}))


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except Exception as exc:
        # SDK exceptions can contain headers, note content or the entire request.
        status = 401 if "API_KEY_INVALID" in str(exc) else getattr(exc, "code", None)
        print(json.dumps({"type": "error", "status": status if status in (401, 403, 429) else 500}))
        sys.exit(1)
