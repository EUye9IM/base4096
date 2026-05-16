# Base4096

使用《通用规范汉字表》中文字符对二进制数据进行编码，2 个汉字 = 3 字节。

## 原理

Base4096 将每 3 个字节（24 bits）拆分为 2 个 12-bit 值，每个值映射到字符表中的一个汉字。字符集取自《通用规范汉字表》前 4096 个汉字。

与 Base64 类似，不足 3 字节时使用 `=` 填充。

| 原始数据 | 编码结果 |
|---------|---------|
| 3 bytes | 2 个汉字 |
| 2 bytes | 2 个汉字 + `=` |
| 1 byte  | 1 个汉字 + `==` |

## 本地开发

```bash
pnpm install
pnpm dev        # 启动开发服务器
pnpm build      # 构建到 docs/
```

## 在线使用

访问 [GitHub Pages](https://eu9im.github.io/base4096/)

## License

MIT
