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
npm start       # serve dist/ like production (http://localhost:3000)
```

`/api` is proxied to `https://api.electricimp.com`: by Vite in dev, by `server.mjs` in production. The proxy has to strip the `Origin` header because the API rejects any request that carries one, so the app can't call the API directly from the browser.
See [MISTAKES.md](MISTAKES.md) for places where the API behaves differently from its documentation.
