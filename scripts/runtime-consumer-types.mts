import type {ResourceConfig} from "@openadminjs/core";
import {buildOrderBy, type UserContext} from "@openadminjs/nest";

declare const resource: ResourceConfig;
declare const user: UserContext;
const order: Record<string, "asc" | "desc"> | undefined = buildOrderBy(resource, "name:asc", user);
void order;
