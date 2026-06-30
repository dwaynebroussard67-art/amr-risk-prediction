import { NextResponse } from "next/server";
import { db } from "@/db";
import { mortalityForecasts } from "@/db/schema";
import { eq, and } from "drizzle-orm";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const region = searchParams.get("region") || "Global";
  const scenario = searchParams.get("scenario") || "baseline";

  const data = await db
    .select()
    .from(mortalityForecasts)
    .where(
      and(
        eq(mortalityForecasts.region, region),
        eq(mortalityForecasts.scenario, scenario)
      )
    )
    .orderBy(mortalityForecasts.year);

  return NextResponse.json(data);
}
