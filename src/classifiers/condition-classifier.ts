import { AdCondition } from "../generated/prisma/client.js";

export function classifyCondition(condition?: string): AdCondition {
  switch (condition) {
    case "new":
      return AdCondition.NEW;
    case "used":
      return AdCondition.USED;
    default:
      return AdCondition.UNKNOWN;
  }
}
