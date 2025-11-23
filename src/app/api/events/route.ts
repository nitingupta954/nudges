import { authedRoute } from "@/server/http/route";
import { createEventController, deleteOldEventsController, getEventsController } from "@/server/modules/events/event.controller";

export const GET = authedRoute("READ", getEventsController);
export const POST = authedRoute("TRACK", createEventController);
export const DELETE = authedRoute("WRITE", deleteOldEventsController, { roles: ["ADMIN"] });
