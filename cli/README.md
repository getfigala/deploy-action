# The bundled Figala CLI

`figala.mjs` is the unchanged file from the npm package [`figala@0.4.4`](https://www.npmjs.com/package/figala/v/0.4.4), so a
deploy downloads nothing at run time. Package integrity:

```
sha512-eqONLUiMj6qHe1xQkyutwD6gl74xYz7CCPLw80xzmP+EDVVlX8DQxj0om1yapzfmJuHX/NO+3idC16aIbW/iUg==
```

Source: [getfigala/cli](https://github.com/getfigala/cli). Check it yourself:

```sh
npm pack figala@0.4.4 && tar xzf figala-0.4.4.tgz && cmp package/dist/figala.mjs cli/figala.mjs
```
