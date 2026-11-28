# ChatGPT (developer mode connector)

ChatGPT needs a remote HTTPS MCP URL:

```
1. Set a long random token:   DI_API_TOKEN=<random-40-chars>
2. Start DI:                    npm run serve        (listens on 127.0.0.1:4173)
3. Expose it over HTTPS with a tunnel you trust, e.g.  cloudflared tunnel --url http://127.0.0.1:4173
4. ChatGPT → Settings → Apps & Connectors → Advanced → Developer mode → Create connector
   URL: https://<your-tunnel-host>/t/<token>/mcp      Authentication: none (the token is in the URL)
```

Anyone with that URL can use your DI server while the tunnel runs: keep the token secret and stop the tunnel when done. Private knowledge is never exposed over HTTP.
