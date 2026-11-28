# DI's own agent with any provider

Let DI drive itself with the model of your choice:

```
DI_LLM_PROVIDER=deepseek DEEPSEEK_API_KEY=… di agent "Design a poster and social set for a jazz night"
# providers: anthropic, openai, google, deepseek, zai, zhipu, qwen, moonshot, minimax, mistral, xai, groq,
# openrouter, together, fireworks, ollama, lmstudio, vllm, … or custom (any OpenAI/Anthropic-compatible URL)
```
