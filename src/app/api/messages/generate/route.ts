import { authedRoute } from "@/server/http/route";
import { generateMessageController } from "@/server/modules/messages/message.controller";

export const POST = authedRoute("AI", generateMessageController);
