# 规则配置说明

本 Skill 使用 `rules.json` 定义告警规则。

---

## 文件结构

```json
{
  "version": 1,
  "rules": [
    {
      "name": "gptproto-low-balance",
      "enabled": true,
      "from": ["notifications@email.gptproto.com"],
      "subjectIncludes": ["balance", "dropped"],
      "bodyIncludes": [
        "account balance has dropped",
        "recharge your account",
        "billing section"
      ],
      "threshold": 20,
      "currency": "USD",
      "search": {
        "maxResults": 10,
        "newerThanDays": 7
      }
    }
  ]
}
```

---

## 顶层字段说明

### `version`
配置版本号，当前固定为：

```json
1
```

### `rules`
规则数组，支持定义多条规则。

---

## 单条规则字段说明

### `name`
规则名称，建议唯一。

### `enabled`
是否启用当前规则。

### `from`
发件人邮箱列表。

命中逻辑：
- 只要发件人包含其中任意一个，就算命中

### `subjectIncludes`
主题关键词列表。

命中逻辑：
- 主题中包含任意一个关键词，即视为命中

### `bodyIncludes`
正文关键词列表。

命中逻辑：
- 正文中包含任意一个关键词，即视为命中

### `threshold`
金额阈值。

如果检测到的余额：

```text
balance < threshold
```

则判定为：

```text
alert = true
```

### `currency`
金额单位，仅用于展示。

### `search.maxResults`
最多拉取多少封候选邮件。

### `search.newerThanDays`
只搜索最近多少天内的邮件。

---

## 匹配逻辑

### 第 1 步：候选邮件搜索
先按：
- 发件人
- 主题关键词
- 最近天数

构造 Gmail 搜索 query。

### 第 2 步：规则匹配
对候选邮件继续判断：
- 发件人是否命中
- 主题是否命中
- 正文是否命中

### 第 3 步：金额提取
从：
- subject
- body

中提取金额。

当前第一版支持：
- `$15`
- `$ 15`
- `USD 15`
- `15 USD`

### 第 4 步：告警判断
如果满足：

```text
balance < threshold
```

则输出：

```json
"alert": true
```

---

## 推荐写法

对于 GPTProto 余额预警，推荐配置：

```json
{
  "name": "gptproto-low-balance",
  "enabled": true,
  "from": ["notifications@email.gptproto.com"],
  "subjectIncludes": ["balance", "dropped"],
  "bodyIncludes": [
    "account balance has dropped",
    "recharge your account",
    "billing section"
  ],
  "threshold": 20,
  "currency": "USD",
  "search": {
    "maxResults": 10,
    "newerThanDays": 7
  }
}
```

---

## 当前版本限制

第一版暂不支持：

- 正则表达式规则
- 自定义 AND / OR 复杂逻辑
- 多币种自动换算
- 附件解析
- HTML 高级结构匹配

如果后续需要，可以继续增强。