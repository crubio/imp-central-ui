# imp central ui

A simpler web interface for Electric Imp's impCentral, built on the existing [impCentral API](https://apidoc.electricimp.com/). Sign in with your impCentral account to:

- Browse products and device groups
- Edit and deploy device/agent code, with syntax checking
- View deployment history
- Manage your device fleet
- Stream live device logs

## Development

```sh
npm install
npm run dev     # http://localhost:5173
npm run build
npm run lint
```

In dev, Vite proxies `/api` to `https://api.electricimp.com`.
See [MISTAKES.md](MISTAKES.md) for places where the API behaves differently from its documentation.
