export interface ReleaseChecklistItem {
  id: string;
  title: string;
  description: string;
}

export const RELEASE_CHECKLIST: ReleaseChecklistItem[] = [
  {
    id: "native-first-wins",
    title: "原生切换优先于翻译 fallback",
    description:
      "确认存在可信原生语言切换时，扩展直接走 native path，而不是先试 WebLLM 或其他 fallback provider。",
  },
  {
    id: "native-switch-verifiable",
    title: "原生切换结果可验证",
    description: "确认切换后至少有 URL、lang 属性或文本信号中的一项能证明切换成功。",
  },
  {
    id: "unsupported-webllm-truth",
    title: "Unsupported 环境不会假装 WebLLM ready",
    description:
      "确认缺少 WebGPU 或浏览器能力时，WebLLM 显示 unsupported / unavailable，而不是占位 ready。",
  },
  {
    id: "webllm-init-progress",
    title: "WebLLM 初始化过程可见且可达 ready",
    description:
      "确认初始化会显示真实 progress，并从 download-required / initializing 进入 ready 或 error。",
  },
  {
    id: "webllm-warmup-truth",
    title: "WebLLM 预热显示真实 warming-up 状态",
    description: "确认 warmup 时进入 warming-up，完成后回到 ready，而不是通过假 ready 快捷恢复。",
  },
  {
    id: "webllm-recovery-state",
    title: "WebLLM 失败或 host 丢失后会回到可恢复的非 ready 状态",
    description:
      "确认初始化失败、unload、retry 或 host 丢失后不会保持 stale ready，并且用户可以重新初始化恢复。",
  },
  {
    id: "host-rebuild-truth",
    title: "Host rebuild 不会直接恢复成 ready",
    description:
      "确认 offscreen/background 重建后，只有真实 host check 成功才会回到 ready，不能只靠存储快照恢复。",
  },
  {
    id: "cache-host-diagnostics",
    title: "Cache 与 host 状态在摘要中可解释",
    description:
      "确认摘要能说明当前是 cold start、cache reuse 还是 host rebuild，并显示最近一次 host check。",
  },
  {
    id: "structured-detection-safe",
    title: "结构化检测仍是产品任务而不是 chat 流",
    description:
      "确认 LLM detection 继续走正常扩展流程，弱或损坏输出会安全回退，不出现 chat UI 或原始解析错误。",
  },
  {
    id: "translation-routing-policy",
    title: "翻译路由遵守 mode 与 policy",
    description: "确认 lite 模式不会误选 WebLLM，enhanced 模式下的选择理由清晰且可解释。",
  },
  {
    id: "translation-fast-fallback-trace",
    title: "Primary failure 与 fast fallback trace 可追踪",
    description:
      "确认初选 provider 失败后会降级到下一个有效 provider，并保留 primary failure 与 fallback 接管原因。",
  },
  {
    id: "diagnostics-visible",
    title: "诊断面可查看 provider、runtime、cache、browser 能力",
    description:
      "确认 options / sidepanel 能看到 provider selection reason、WebLLM host/runtime note、cache summary、browser/GPU 约束信息。",
  },
  {
    id: "surface-consistency",
    title: "popup / options / sidepanel 消费同一套 runtime summary",
    description:
      "确认三个入口的 provider 状态和关键摘要字段一致，不存在一个入口 ready、另一个入口 degraded 的假象。",
  },
  {
    id: "build-ready",
    title: "构建产物可正常打包并保留已知非阻塞告警",
    description:
      "确认 `vp run extension#check` 与 `vp run extension#build` 通过，并记录 WebLLM `url` externalization 与大 chunk 告警为非阻塞风险。",
  },
];
