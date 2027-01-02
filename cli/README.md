# The bundled Figala CLI

`figala.mjs` is the unchanged file from the npm package [`figala@0.4.6`](https://www.npmjs.com/package/figala/v/0.4.6), so a
deploy downloads nothing at run time. Package integrity:

```
sha512-De7dS+qS9vlm65b569c5PL5Uij9O6pPRbIq6QrDb1ZacWCrIs+yz/AulK3rm/YvHoEagboTS1SUBsLCk2ZsRrQ==
```

Source: [getfigala/cli](https://github.com/getfigala/cli). Check it yourself:

```sh
npm pack figala@0.4.6 && tar xzf figala-0.4.6.tgz && cmp package/dist/figala.mjs cli/figala.mjs
```
