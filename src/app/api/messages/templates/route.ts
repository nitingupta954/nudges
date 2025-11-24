import { authedRoute } from "@/server/http/route";
import { getTemplatesController } from "@/server/modules/messages/message.controller";

export const GET = authedRoute("READ", getTemplatesController);
