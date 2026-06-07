import { defineExtensionMessaging, type SendMessageOptions } from "@webext-core/messaging";
import type {
  ExtensionMessage,
  ExtensionResponse,
  MessageErrorResponse,
} from "~/lib/platform/messaging/protocol";

export type ExtensionMessageType = ExtensionMessage["type"];
export type ExtensionMessageFor<TType extends ExtensionMessageType> = Extract<
  ExtensionMessage,
  { type: TType }
>;
export type ExtensionMessageData<TType extends ExtensionMessageType> =
  "payload" extends keyof ExtensionMessageFor<TType>
    ? ExtensionMessageFor<TType>["payload"]
    : undefined;
type ResponseMatchingMessageType<
  TType extends ExtensionMessageType,
  TResponse = ExtensionResponse,
> = TResponse extends { type: infer TResponseType }
  ? TType extends TResponseType
    ? TResponse
    : never
  : never;
export type ExtensionMessageResponse<TType extends ExtensionMessageType> =
  | ResponseMatchingMessageType<TType>
  | (MessageErrorResponse & { type: TType });

type ExtensionProtocolMap = {
  [TType in ExtensionMessageType]: (
    data: ExtensionMessageData<TType>,
  ) => ExtensionMessageResponse<TType>;
};

export type ExtensionSendTarget = number | SendMessageOptions;

const extensionMessaging = defineExtensionMessaging<ExtensionProtocolMap>();

export const { onMessage } = extensionMessaging;

export function createExtensionMessage<TType extends ExtensionMessageType>(
  type: TType,
  data: ExtensionMessageData<TType>,
): ExtensionMessageFor<TType> {
  if (data === undefined) {
    return { type } as ExtensionMessageFor<TType>;
  }

  return {
    type,
    payload: data,
  } as unknown as ExtensionMessageFor<TType>;
}

function getExtensionMessageData<TType extends ExtensionMessageType>(
  message: ExtensionMessageFor<TType>,
): ExtensionMessageData<TType> {
  return ("payload" in message ? message.payload : undefined) as ExtensionMessageData<TType>;
}

export async function sendExtensionProtocolMessage<TType extends ExtensionMessageType>(
  message: ExtensionMessageFor<TType>,
  target?: ExtensionSendTarget,
): Promise<ExtensionMessageResponse<TType>> {
  const data = getExtensionMessageData(message);

  if (target === undefined) {
    return extensionMessaging.sendMessage(message.type, data as never) as Promise<
      ExtensionMessageResponse<TType>
    >;
  }

  return extensionMessaging.sendMessage(message.type, data as never, target) as Promise<
    ExtensionMessageResponse<TType>
  >;
}
