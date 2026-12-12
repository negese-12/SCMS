# React + Vite

## Production API configuration

The Render frontend is a static site and must be built with `VITE_API_URL` set to the
backend service's base URL (for example, `https://your-backend.onrender.com`, without
an `/api` suffix). Set it in the frontend service's environment settings and trigger
a new deploy so Vite includes the value in the generated assets. Local development
uses the Vite proxy configured in `vite.config.js`.

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

## Amharic UI translations

Exact cafeteria terminology is maintained in `src/amharicDictionary.ts`. For new UI
phrases that are not in the dictionary or local word list, an optional translation
service can be configured at build time with `VITE_AMHARIC_TRANSLATION_ENDPOINT`.
The endpoint must accept a LibreTranslate-compatible JSON body (`q`, `source`,
`target`, `format`) and return a `translatedText` or `translation` string. Keep this
unset to avoid sending interface text to an external service. Successful fallback
translations are cached in the browser's local storage for offline reuse.

Only static interface copy should be passed to `t()` or `translateToAmharic()`;
user-entered and database-provided values should remain untranslated.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and Oxlint's TypeScript related rules in your project.
