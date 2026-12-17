import type { ResourceConfig } from "@openadminjs/core";
import ticketMessages from "./resources/ticket-messages.resource";
import supportAgents from "./resources/support-agents.resource";
import tickets from "./resources/tickets.resource";

export const supportExampleResources = [tickets, ticketMessages, supportAgents] satisfies ResourceConfig[];
