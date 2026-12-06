"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { fail, success, redirectTarget } from "@/lib/flash";
import { trainModels, type ModelKind } from "@/lib/ml/registry";

function str(fd: FormData, key: string, fallback = "") {
  const v = fd.get(key);
  return typeof v === "string" ? v.trim() : fallback;
}

function refresh() {
  revalidatePath("/models");
  revalidatePath("/predictions");
  revalidatePath("/waste");
  revalidatePath("/dashboard");
}

/** Retrain one or both regression models and activate the best performer. */
export async function trainModelsAction(fd: FormData) {
  await requireRole(["ADMIN"]);
  const path = redirectTarget(fd, "/models");
  const kind = str(fd, "kind", "BOTH");
  const kinds: ModelKind[] = kind === "BOTH" ? ["DEMAND", "WASTE"] : [kind as ModelKind];

  let summaries;
  try {
    summaries = await trainModels(kinds);
  } catch {
    fail(path, "Model training could not be completed. Review the server logs and try again.");
  }
  const best = summaries.filter((s) => s.isActive);
  if (!best.length) fail(path, "Not enough completed meals to train the models yet.");
  const details = best.map((s) => `${s.kind}: ${s.algorithm}, RMSE ${s.metrics.rmse} (${s.trainN} training and ${s.testN} evaluation meals)`).join(" · ");
  refresh();
  success(path, `Model training complete. ${details}`);
}

/** Historical predictions must not be replaced with a model trained on later data. */
export async function backfillPredictionsAction(fd: FormData) {
  await requireRole(["ADMIN"]);
  fail(redirectTarget(fd, "/models"), "Historical forecasts are preserved to keep accuracy reporting meaningful.");
}
