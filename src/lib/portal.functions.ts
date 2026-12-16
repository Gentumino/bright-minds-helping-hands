import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { fetchProblem, fetchProblems } from "./portal.server";

export const listProblems = createServerFn({ method: "GET" })
  .inputValidator((d) =>
    z
      .object({
        subject: z.string().max(40).optional(),
        q: z.string().max(100).optional(),
        page: z.number().int().min(1).max(10000),
      })
      .parse(d),
  )
  .handler(async ({ data }) => fetchProblems(data));

export const getProblem = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ id: z.uuid() }).parse(d))
  .handler(async ({ data }) => fetchProblem(data.id));
