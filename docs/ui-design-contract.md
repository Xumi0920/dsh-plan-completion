# 计划补全插件的设计规范入口

完整通用设计规范统一维护在私密仓库 [dsh-plugin-design-system](https://github.com/Xumi0920/dsh-plugin-design-system)。本文件只保留读取入口与固定基线，不复制通用规范。

## 固定设计基线

- 规范版本：**1.0.0**
- 固定 commit：`80ec9bc5be06d1616cfc9efaeb27c0deb289f0b5`
- [读取该版本的 README](https://github.com/Xumi0920/dsh-plugin-design-system/blob/80ec9bc5be06d1616cfc9efaeb27c0deb289f0b5/README.md)
- [Agent 执行入口](https://github.com/Xumi0920/dsh-plugin-design-system/blob/80ec9bc5be06d1616cfc9efaeb27c0deb289f0b5/AGENTS.md)
- [按任务选择章节的 MANIFEST](https://github.com/Xumi0920/dsh-plugin-design-system/blob/80ec9bc5be06d1616cfc9efaeb27c0deb289f0b5/MANIFEST.json)
- 宿主参考版本：DSH 0.2.1-rc.5；实现时核对当前宿主原生控件与主题。

## 私密仓库访问

通过现有授权的 GitHub 连接器或 Git 凭据读取固定版本。遇到 401/403/404 时报告访问问题；不要把令牌发到聊天，也不要复制完整私密规范到本仓库。

## 可执行约束

Tab/填入草稿语义、会话隔离、验收来源、组件所有权、同源接口与发布约束由 `test/` 和 `npm run check:docs` 覆盖；行为以 [README](../README.md) 与代码为准。视觉与真实 DSH 验收仍需人工判断并记录差异。
