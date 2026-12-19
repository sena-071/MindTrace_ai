import "server-only";
import { algebra } from "../curated.ts";
import { bankSchema } from "./bank.ts";

export const sample = bankSchema.parse(algebra);
