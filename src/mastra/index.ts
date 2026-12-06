import { Mastra } from "@mastra/core/mastra";
import { askUserTool } from "@mastra/core/tools";
import { LibSQLStore } from "@mastra/libsql";
import { nexoAssit } from "./agents/nexo-assist";
import { createTicketTool } from "./tools/create-ticket-tool";
import { getEmployeeTicketsTool } from "./tools/get-employee-tickets-tool";
import { getHelperTool } from "./tools/get-helper-tool";

export const mastra = new Mastra({
  agents: { nexoAssit },
  tools: {
    getHelperTool,
    getEmployeeTicketsTool,
    createTicketTool,
    askUserTool,
  },
  storage: new LibSQLStore({
    id: "mastra-storage",
    url: "file:./mastra.db",
  }),
});
