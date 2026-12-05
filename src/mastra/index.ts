import { Mastra } from "@mastra/core/mastra";
import { askUserTool } from "@mastra/core/tools";
import { LibSQLStore } from "@mastra/libsql";
import { nexoAssit } from "./agents/nexo-assist";
import { getEmployeeTicketsTool } from "./tools/get-employee-tickets-tool";
import { getHelperTool } from "./tools/get-helper-tool";

export const mastra = new Mastra({
  agents: { nexoAssit },
  tools: { getHelperTool, getEmployeeTicketsTool, askUserTool },
  storage: new LibSQLStore({
    id: "mastra-storage",
    url: "file:./mastra.db",
  }),
});
