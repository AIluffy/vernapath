export interface ReleaseChecklistItem {
  id: string;
  title: string;
  description: string;
}

export const RELEASE_CHECKLIST: ReleaseChecklistItem[] = [
  {
    id: "native-detection",
    title: "原生多语言站点可识别语言菜单",
    description: "确认规则 detector 或 recipe 能识别原生语言菜单。",
  },
  {
    id: "native-switch-verify",
    title: "原生切换成功可验证",
    description: "确认切换后 URL、lang 或文本信号至少一项通过验证。",
  },
  {
    id: "native-fallback",
    title: "原生失败会 fallback",
    description: "确认原生失败后会进入可解释的 translation fallback。",
  },
  {
    id: "provider-explainable",
    title: "fallback provider 可解释",
    description: "确认 provider selection reason 在调试摘要中可见。",
  },
  {
    id: "surface-consistency",
    title: "popup/options/sidepanel 状态一致",
    description: "确认三个入口消费同一套 runtime summary。",
  },
  {
    id: "provider-lifecycle",
    title: "provider 状态机闭环正常",
    description: "确认 mock / ollama / wasm-nmt / webllm 的状态转换可见。",
  },
  {
    id: "cache-reset",
    title: "cache 可命中且可重置",
    description: "确认 capability / recipe / translation cache 命中后可通过 reset 清空。",
  },
  {
    id: "recipe-lifecycle",
    title: "recipe cache 可生成、命中、失效",
    description: "确认 heuristic / llm / verified recipe 的生命周期可验证。",
  },
  {
    id: "mode-switch",
    title: "Lite Mode / Safe Mode 可切换",
    description: "确认用户可手动切到 Lite 或 Safe，且失败时可自动降级。",
  },
  {
    id: "permission-recovery",
    title: "权限异常时可恢复",
    description: "确认权限不足时有明确摘要，并可 retry 或退回 lite/safe。",
  },
  {
    id: "diagnostics-visible",
    title: "调试面板可查看日志与指标",
    description: "确认 sidepanel 可查看 logs、metrics、cache summary。",
  },
  {
    id: "build-ready",
    title: "构建产物可正常打包",
    description: "确认 check、build、zip 流程可运行。",
  },
];
