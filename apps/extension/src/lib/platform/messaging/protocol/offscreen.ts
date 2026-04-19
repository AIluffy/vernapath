import type {
  AiGenerateInput,
  AiGenerateResult,
  StoredWebLlmRuntimeState,
} from "~/lib/domains/ai/types";
import type {
  ExecutionDispatchResult,
  ExecutionProviderId,
  ExecutionProviderTask,
} from "~/lib/support/execution-providers/types";
import type {
  TranslationProviderContext,
  TranslationProviderStatus,
} from "~/lib/domains/translation/providers/base";

export type OffscreenTaskPayload =
  | {
      task: "execution.provider-task";
      providerId: ExecutionProviderId;
      providerTask: ExecutionProviderTask;
      providerContext?: Partial<TranslationProviderContext>;
    }
  | {
      task: "webllm.get-state";
      model?: string;
    }
  | {
      task: "webllm.initialize" | "webllm.warmup" | "webllm.retry";
      model: string;
    }
  | {
      task: "webllm.unload";
      model?: string;
    }
  | {
      task: "webllm.generate";
      model: string;
      input: AiGenerateInput;
    }
  | {
      task: "execution.translate";
      providerId: ExecutionProviderId;
      sourceLanguage?: string;
      targetLanguage: string;
      text: string;
      providerContext?: Partial<TranslationProviderContext>;
    }
  | {
      task: "execution.translate-batch";
      providerId: ExecutionProviderId;
      sourceLanguage?: string;
      targetLanguage: string;
      texts: string[];
      providerContext?: Partial<TranslationProviderContext>;
    };

export interface OffscreenTaskMessage {
  type: "offscreen.task";
  payload: OffscreenTaskPayload;
}

export interface OffscreenTaskLocalMessage {
  type: "offscreen.task.local";
  payload: OffscreenTaskPayload;
}

export type OffscreenTaskResult =
  | {
      task: "execution.provider-task";
      providerId: ExecutionProviderId;
      status: TranslationProviderStatus;
    }
  | {
      task:
        | "webllm.get-state"
        | "webllm.initialize"
        | "webllm.warmup"
        | "webllm.retry"
        | "webllm.unload";
      state: StoredWebLlmRuntimeState;
    }
  | {
      task: "webllm.generate";
      state: StoredWebLlmRuntimeState;
      result: AiGenerateResult;
    }
  | {
      task: "execution.translate" | "execution.translate-batch";
      providerId: ExecutionProviderId;
      result: ExecutionDispatchResult;
    };

export interface OffscreenTaskResponse {
  ok: true;
  type: "offscreen.task" | "offscreen.task.local";
  data: OffscreenTaskResult;
}

export type OffscreenMessage = OffscreenTaskMessage | OffscreenTaskLocalMessage;
