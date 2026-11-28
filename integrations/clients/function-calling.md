# Any model API with function calling (DeepSeek, GLM, Qwen, Kimi, Mistral, Groq, Ollama…)

Export the tool schemas and execute calls through DI:

```
di tools --format openai    > di-tools.openai.json     # OpenAI-compatible APIs
di tools --format anthropic > di-tools.anthropic.json  # Claude
di tools --format gemini    > di-tools.gemini.json     # Gemini
# Execute a tool call your model made:
di call di_design_project '{"brief":"…"}'        # or POST http://127.0.0.1:4173/api/tools/di_design_project
```
