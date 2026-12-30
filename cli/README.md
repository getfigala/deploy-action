# The bundled Figala CLI

`figala.mjs` is the unchanged file from the npm package [`figala@0.4.3`](https://www.npmjs.com/package/figala/v/0.4.3), so a
deploy downloads nothing at run time. Package integrity:

```
sha512-uZg0H2X8ewX2xzE4jhucWgWGT++WG9kDmynnyjx3su4O6nWQ1/3lWn+no2aIEjWBSQE095jzLbwX2Q8vvpzrvA==
```

Source: [getfigala/cli](https://github.com/getfigala/cli). Check it yourself:

```sh
npm pack figala@0.4.3 && tar xzf figala-0.4.3.tgz && cmp package/dist/figala.mjs cli/figala.mjs
```
