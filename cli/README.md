# The bundled Figala CLI

`figala.mjs` is the unchanged file from the npm package [`figala@0.4.5`](https://www.npmjs.com/package/figala/v/0.4.5), so a
deploy downloads nothing at run time. Package integrity:

```
sha512-QP3znCkBPjAp46Dk4Bj22ZvRi5H1rz+IFYU5keYTOX1ezxeP9UNQNbkeLqLEHii6H2odELwUdsDcl0QppEgc6g==
```

Source: [getfigala/cli](https://github.com/getfigala/cli). Check it yourself:

```sh
npm pack figala@0.4.5 && tar xzf figala-0.4.5.tgz && cmp package/dist/figala.mjs cli/figala.mjs
```
